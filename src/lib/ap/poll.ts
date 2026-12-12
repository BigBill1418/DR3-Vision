// ADR-0046 D3/D5/C6 — the AP poll orchestrator.
//
// One tick: select transport (mock/live, self-reported) → delta-list the source
// folder → per message ingest to a single terminal state → move to Processed
// (hygiene; the internet_message_id UNIQUE key is the true idempotency guard) →
// persist the delta token → ALWAYS write an ap_poll_runs ledger row (incl. throw
// paths) → deadman check. A green run that read nothing while mail exists is
// impossible by construction (delta contract + ledger counts).

import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '@/lib/prisma';
import { publishNtfy } from '@/lib/ntfy';
import {
  AuthFailedError,
  PROCESSED_FOLDER,
  SOURCE_FOLDER,
  loadDeltaToken,
  readGraphMailConfig,
  saveDeltaToken,
  selectTransport,
  type MailMessage,
  type MailTransport,
} from '@/lib/msgraph-mail';
import { alreadySeen, ingestMessage, quarantineMessage, type IngestOutcome } from './ingest';
import { apNewRequestEmails } from './approvers';
import { resolveSenderPolicy } from './senders';
import {
  alertDeadman,
  alertQuarantine,
  notifyNewRequestBatch,
  type NewRequestItem,
} from './notify';

const DEADMAN_MINUTES = 45;

/**
 * ADR-0147 D1 — consecutive failed polls (this one included) before an `error`
 * run pages. The poll runs every 10 min, so a single upstream Graph 5xx/timeout
 * is retried for free; 2026-12-11 19:01 PST one HTTP 502 on `messages/delta`
 * paged `high` and the next poll was green (ADR-0037 Q3). Three in a row is
 * ~20 min of real outage, still well inside the 45 min deadman. `auth_failed`
 * stays a leading-edge page: a rejected credential does not heal by retrying.
 */
export const AP_POLL_ERROR_PAGE_AFTER = 3;

/**
 * ADR-0147 D1 — grade a failed run from the prior ledger rows, MOST RECENT FIRST,
 * excluding the run being graded (its ledger row is written after this decision).
 */
export function decideApPollFailurePage(
  status: Exclude<ApPollStatus, 'ok'>,
  prior: readonly { status: string }[],
): { page: boolean; streak: number } {
  let streak = 1;
  for (const run of prior) {
    if (run.status === 'ok') break;
    streak += 1;
  }
  if (status === 'auth_failed') return { page: true, streak };
  return { page: streak >= AP_POLL_ERROR_PAGE_AFTER, streak };
}

/**
 * ADR-0136 Amendment 2 — at most this many intake auto-rejections per poll. Each one
 * stamps the original, writes R2 and sends a decision mail (seconds each); a batch of
 * ~28 in one poll could outrun the cron's 300 s fetch deadline, and the cron would
 * then fire a second, overlapping poll. Past the cap the loop stops BEFORE the next
 * message: the rest stay unmoved in the source folder and the delta token is not
 * saved, so the next poll (10 min) re-lists and handles them exactly as this one would.
 */
export const AUTO_REJECT_CAP_PER_POLL = 10;

export type ApPollStatus = 'ok' | 'auth_failed' | 'error';
export type PollLogger = (level: 'info' | 'warn' | 'error', message: string) => void;
const noopLog: PollLogger = () => undefined;

export interface RunApPollContext {
  prisma?: PrismaClient;
  /** Injected transport (tests). Production selects mock/live by env. */
  transport?: MailTransport;
  now?: () => Date;
  log?: PollLogger;
  sourceFolder?: string;
  processedFolder?: string;
  deadmanMinutes?: number;
  runId?: string;
  /** Override {@link AUTO_REJECT_CAP_PER_POLL} (tests). */
  autoRejectCap?: number;
}

export interface ApPollResult {
  status: ApPollStatus;
  transportMode: 'mock' | 'graph';
  messagesListed: number;
  requestsCreated: number;
  followupsCreated: number;
  quarantined: number;
  /** ADR-0136 Amendment 2 — created and rejected at intake as already-approved
   * duplicates (also counted in requestsCreated: a request row exists). Log only;
   * the ap_poll_runs ledger has no column for it. */
  autoRejected: number;
  /** Messages left unprocessed for the next poll because the auto-reject cap was hit. */
  deferredToNextPoll: number;
  moved: number;
  duplicates: number;
  resynced: boolean;
  error: string | null;
  runId: string;
}

export async function runApPoll(ctx: RunApPollContext = {}): Promise<ApPollResult> {
  const prisma = ctx.prisma ?? defaultPrisma;
  const log = ctx.log ?? noopLog;
  const nowFn = ctx.now ?? ((): Date => new Date());
  const runId = ctx.runId ?? randomUUID();
  const transport = ctx.transport ?? selectTransport(log);
  const mode = transport.mode;
  const mailbox = readGraphMailConfig()?.mailbox ?? '(mock)';
  const sourceFolder = ctx.sourceFolder ?? SOURCE_FOLDER;
  const processedFolder = ctx.processedFolder ?? PROCESSED_FOLDER;
  const deadmanMinutes = ctx.deadmanMinutes ?? DEADMAN_MINUTES;
  const started = nowFn();
  const tag = `run=${runId} mode=${mode} mailbox=${mailbox}`;

  let status: ApPollStatus = 'ok';
  let error: string | null = null;
  let messagesListed = 0;
  let requestsCreated = 0;
  let followupsCreated = 0;
  let quarantined = 0;
  let autoRejected = 0;
  let deferredToNextPoll = 0;
  const autoRejectCap = ctx.autoRejectCap ?? AUTO_REJECT_CAP_PER_POLL;
  let duplicates = 0;
  let moved = 0;
  let resynced = false;
  let pendingNew: NewRequestItem[] = [];
  let pendingEmails: readonly string[] = [];

  // Deadman runs regardless of this tick's outcome (catches a wedged daemon).
  await checkApDeadman(prisma, deadmanMinutes, nowFn()).catch(() => undefined);

  try {
    const [policy, approverEmails] = await Promise.all([
      resolveSenderPolicy(prisma),
      apNewRequestEmails(prisma),
    ]);
    const token = await loadDeltaToken(mailbox, sourceFolder, prisma);
    const delta = await transport.listDelta(sourceFolder, token);
    messagesListed = delta.messages.length;
    resynced = delta.resynced;
    if (resynced) log('info', `[ap-poll] ${tag} full resync (no/expired delta token)`);

    // ONE new-request email per poll, not one per invoice: a forwarded batch of 25
    // invoices used to mail every approver 25 times. Buffer the created requests and
    // flush after the loop (see flush below, which runs even if the loop throws).
    pendingNew = [];
    pendingEmails = approverEmails;
    const ingestCtx = {
      prisma,
      transport,
      policy,
      approverEmails,
      log,
      notifier: {
        quarantine: alertQuarantine,
        newRequest: async (a: NewRequestItem & { approverEmails: readonly string[] }) => {
          const { approverEmails: _unused, ...item } = a;
          void _unused;
          pendingNew.push(item);
        },
      },
    };
    for (const [index, msg] of delta.messages.entries()) {
      if (autoRejected >= autoRejectCap) {
        deferredToNextPoll = delta.messages.length - index;
        break;
      }
      let outcome: IngestOutcome;
      try {
        // The delta $select carries bodyPreview only (no `body`); hydrate the FULL
        // HTML+text body via getMessage BEFORE ingest so body_html_sanitized is the
        // real message, not the ~255-char preview. Skip already-seen messages so a
        // re-listed duplicate costs a cheap DB check, not a Graph round-trip. A
        // getMessage failure is a per-message failure — it falls through to the
        // quarantine handler below (C3: visible, never a silent drop).
        const full = await hydrateForIngest(msg);
        outcome = await ingestMessage(ingestCtx, full);
      } catch (e) {
        // An auth failure is a RUN-fatal session error, not a per-message poison —
        // rethrow it so the run fails closed as `auth_failed` and pages, rather than
        // mass-quarantining every good invoice in the folder + masking the outage.
        if (e instanceof AuthFailedError) throw e;
        // Poison message: any OTHER unexpected throw (a malformed message from
        // getMessage, a DB/parse error) must NOT abort the loop before the token
        // save, or the next poll re-fails on the same message forever. Quarantine it
        // (reason 'ingest_error') so the token can advance. If quarantining ITSELF
        // fails, rethrow — the token stays unsaved and the message re-lists next
        // poll rather than being silently lost.
        log(
          'error',
          `[ap-poll] ${tag} ingest threw for ${msg.id} (${describe(e)}) — quarantining as ingest_error`,
        );
        outcome = await quarantineMessage(ingestCtx, msg, 'ingest_error');
      }
      if (outcome.kind === 'created') requestsCreated += 1;
      else if (outcome.kind === 'auto_rejected') {
        requestsCreated += 1;
        autoRejected += 1;
      } else if (outcome.kind === 'followup') followupsCreated += 1;
      else if (outcome.kind === 'quarantined') quarantined += 1;
      else duplicates += 1;

      // Move to Processed (C9-D6): hygiene so a re-poll can't re-list. A move
      // failure is non-fatal — the UNIQUE key already prevents double-ingest.
      try {
        await transport.moveMessage(msg.id, processedFolder);
        moved += 1;
      } catch (e) {
        log(
          'warn',
          `[ap-poll] ${tag} move ${msg.id} → ${processedFolder} failed (non-fatal): ${describe(e)}`,
        );
      }
    }

    // Persist the new delta token only after a fully successful pass. A pass cut
    // short by the auto-reject cap is not complete: keep the old token so the
    // unprocessed messages re-list next poll (processed ones were moved, and the
    // internet_message_id UNIQUE key makes any re-listed one a cheap duplicate).
    if (deferredToNextPoll === 0) {
      await saveDeltaToken(mailbox, sourceFolder, delta.deltaToken, prisma);
    } else {
      log(
        'info',
        `[ap-poll] ${tag} auto-reject cap ${autoRejectCap} reached — ${deferredToNextPoll} message(s) left for the next poll`,
      );
    }
    log(
      'info',
      `[ap-poll] ${tag} ok — listed=${messagesListed} created=${requestsCreated} followups=${followupsCreated} quarantined=${quarantined} autoRejected=${autoRejected} deferred=${deferredToNextPoll} dup=${duplicates} moved=${moved}`,
    );
  } catch (err) {
    if (err instanceof AuthFailedError) {
      status = 'auth_failed';
      error = err.message;
    } else {
      status = 'error';
      error = describe(err);
    }
    log('error', `[ap-poll] ${tag} FAILED (${status}) — ${error}`);
    await gradeAndPage(status, error).catch((e) =>
      log('warn', `[ap-poll] ${tag} failure grading/page failed (non-fatal): ${describe(e)}`),
    );
  }

  // Flush the buffered new-request notice(s) whatever the run's outcome: requests
  // created before a later failure are already committed and must still be announced.
  if (pendingNew.length > 0) {
    await notifyNewRequestBatch({ items: pendingNew, approverEmails: pendingEmails }).catch((e) =>
      log('warn', `[ap-poll] ${tag} new-request notice failed (non-fatal): ${describe(e)}`),
    );
  }

  await finalizeLedger();
  return {
    status,
    transportMode: mode,
    messagesListed,
    requestsCreated,
    followupsCreated,
    quarantined,
    autoRejected,
    deferredToNextPoll,
    duplicates,
    moved,
    resynced,
    error,
    runId,
  };

  // ADR-0147 D1 — page on a sustained failure, not on one transient upstream error.
  async function gradeAndPage(failed: Exclude<ApPollStatus, 'ok'>, message: string): Promise<void> {
    const prior = await prisma.apPollRun.findMany({
      orderBy: { started_at: 'desc' },
      take: AP_POLL_ERROR_PAGE_AFTER - 1,
      select: { status: true },
    });
    const verdict = decideApPollFailurePage(failed, prior);
    if (!verdict.page) {
      log(
        'warn',
        `[ap-poll] ${tag} failed run ${verdict.streak} of ${AP_POLL_ERROR_PAGE_AFTER} in a row - NOT paging yet, the next poll retries (ADR-0037 Q3)`,
      );
      return;
    }
    await pageRunFailure(failed, message, verdict.streak);
  }

  // Hydrate one delta-listed message to its full body, but ONLY when it is new —
  // an already-ingested duplicate skips the Graph round-trip (it will short-circuit
  // to a `duplicate` outcome in ingest on the cheap UNIQUE-key check).
  async function hydrateForIngest(msg: MailMessage): Promise<MailMessage> {
    if (msg.internetMessageId && (await alreadySeen(prisma, msg.internetMessageId))) return msg;
    return transport.getMessage(msg.id);
  }

  // Ledger row ALWAYS (C6). A ledger-write failure is logged with its error class,
  // never swallowed, and never fails the caller.
  async function finalizeLedger(): Promise<void> {
    try {
      await prisma.apPollRun.create({
        data: {
          started_at: started,
          finished_at: nowFn(),
          status,
          transport_mode: mode,
          mailbox: mode === 'graph' ? mailbox : null,
          folder: sourceFolder,
          messages_listed: messagesListed,
          requests_created: requestsCreated,
          followups_created: followupsCreated,
          quarantined,
          moved,
          error,
          run_id: runId,
        },
      });
    } catch (e) {
      log(
        'error',
        `[ap-poll] ${tag} LEDGER WRITE FAILED (${errorClass(e)}) status=${status} — ${describe(e)}`,
      );
    }
  }
}

async function pageRunFailure(
  status: Exclude<ApPollStatus, 'ok'>,
  message: string,
  streak: number,
): Promise<void> {
  await publishNtfy({
    topic: 'dr3-vision-system',
    title: status === 'auth_failed' ? 'AP poll auth failed' : 'AP poll failing',
    body: `${message}\n\nThe AP mailbox poll has failed ${streak} time(s) in a row (polls every 10 min). Check the ap-poll container + the poll ledger.`,
    priority: 'high',
    tags: ['error', 'ap', status, 'dr3-vision'],
    clickUrl: 'https://noc-mastercontrol.barnardhq.com/status/dr3-vision',
    fingerprint: `ap-poll-${status}`,
    cooldownMs: 30 * 60 * 1000,
  });
}

/**
 * Deadman: page when the last SUCCESSFUL poll is older than the threshold. Only
 * pages once a baseline `ok` run exists (a mailbox that has never succeeded is a
 * config/first-run state, surfaced by the run-failure page instead).
 */
export async function checkApDeadman(
  prisma: PrismaClient,
  thresholdMinutes: number,
  now: Date,
): Promise<void> {
  const lastOk = await prisma.apPollRun.findFirst({
    where: { status: 'ok' },
    orderBy: { started_at: 'desc' },
    select: { started_at: true },
  });
  if (!lastOk) return;
  const ageMs = now.getTime() - lastOk.started_at.getTime();
  if (ageMs < thresholdMinutes * 60 * 1000) return;
  const hours = Math.round(ageMs / 3.6e6);
  await alertDeadman(hours, thresholdMinutes);
}

function describe(err: unknown): string {
  if (err instanceof Error) return err.message;
  return typeof err === 'string' ? err : JSON.stringify(err);
}
function errorClass(err: unknown): string {
  if (err instanceof Error) return err.name || err.constructor.name;
  return typeof err;
}
