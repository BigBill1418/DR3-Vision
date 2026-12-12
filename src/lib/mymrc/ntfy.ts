// ADR-0038 — self-contained ntfy pager for the MyMRC worker.
//
// The mymrc modules compile standalone via tsconfig.mymrc.json (no `@/` alias),
// so this cannot import `src/lib/ntfy.ts`; it re-implements the ADR-0036
// transport (primary `ntfy.barnardhq.com` only — NO public ntfy.sh fallback
// since ADR-0145, `[DR3-Vision]` title, tier-3 Click) and the ADR-0037 per-fingerprint cooldown.
// Same pattern as upsert.ts duplicating `writeAudit` to stay self-contained.
//
// MyMRC sync failures are explicitly Bill-only SYSTEM events (charter Q16 /
// CLAUDE.md hard rule #5) → topic `dr3-vision-system`. A healthy run is silent.

// ADR-0019.5 — the ONE header sanitizer, at a relative path precisely so this
// alias-less bundle can share it instead of growing a fifth copy of the fix.
import { toHeaderSafe } from './header-safe';
// ADR-0130 — the ONE durable cooldown ledger, at a relative path for the same
// reason `header-safe` is: this bundle has no `@/` alias and cannot import above
// `src/lib/mymrc`. The app-facing name is `src/lib/ntfy-cooldown-store.ts`.
import { claimCooldown, releaseCooldown } from './cooldown-store';
// ADR-0133 — the ONE secret redactor, at a relative path for the same reason
// `header-safe` and `cooldown-store` are: this bundle has no `@/` alias and
// cannot import above `src/lib/mymrc`. The app-facing name is
// `src/lib/redact-secrets.ts`.
import { redactSecrets } from './redact-secrets';
import type { FeedName } from './types';

const PRIMARY_BASE = process.env['NTFY_BASE_URL']?.trim() || 'https://ntfy.barnardhq.com';
const TOPIC = process.env['NTFY_TOPIC_SYSTEM']?.trim() || 'dr3-vision-system';
// Tier-3 fallback click (ADR-0036): the NOC status page for this service.
const CLICK_URL = 'https://noc-mastercontrol.barnardhq.com/status/dr3-vision';
// Tier-2 click: the MyMRC ingestion admin surface (`src/app/admin/mrc-scrape`),
// where an operator sees credential + sync state. Preferred over tier-3 for
// alerts about the INGESTION itself rather than the service being down.
//
// THE HOST WAS WRONG AND DEAD FROM THE DAY IT WAS WRITTEN. This read
// `dr3-vision.barnardhq.com`, which has no DNS record at all — `getent hosts`
// returns nothing and `curl` reports `http=000`. DR3-Vision is published at
// `dr3-vision.svdp.us` (CLAUDE.md "Build context"), which every other publisher in
// the repo already used; this file was the only `barnardhq.com` app host in it.
// Measured 2026-09-11: 25 of the 41 messages in the retained ntfy window carried
// this dead link, including every one of the 24 stale-mirror pages of 2026-09-07.
//
// This is the confusable-hostname class `src/lib/ntfy.ts:19` warns about for
// `noc.barnardhq.com` vs `noc-mastercontrol.barnardhq.com` — recurring two files
// away from its own warning, which is why the replacement for that warning is
// `src/__tests__/ntfy-click-url-hosts.guard.test.ts` and not a better comment.
// `noc.barnardhq.com/status/dr3-vision` was tested in the same pass and 404s, so
// that warning is live too.
const INGESTION_CLICK_URL =
  process.env['MYMRC_ADMIN_SURFACE_URL']?.trim() || 'https://dr3-vision.svdp.us/admin/mrc-scrape';
const TIMEOUT_MS = 5_000;

/**
 * ADR-0133 — how much of a message may ride a page.
 *
 * A page is a POINTER; `mymrc_sync_runs.error` is the record. The 2026-09-16
 * body was 1,331 characters of Playwright transcript on a phone notification,
 * which is unreadable as a notification AND is the shape that hides a credential
 * in the tail. 600 characters after redaction carries the first line, the
 * request line and the run context — everything an operator reads before opening
 * the admin surface.
 */
const BODY_MAX_CHARS = 600;

export type AlertKind =
  | 'auth_failed'
  | 'contract_drift'
  | 'zero_anomaly'
  | 'deadman'
  | 'stale_mirror'
  // ADR-0089 D2 — a Delivered haul was detailed and carries NO date on any field;
  // the one residual where "ask MRC" is the right move.
  | 'dateless_hauls'
  // 2026-09-25 (OPEN-ITEMS 0.CA) — a MANUAL bridge backfill's floor gate found a
  // floor move its own writes do not explain. Not the sync: it had been published
  // as `error` ("MyMRC sync error") and read as a broken sync while every
  // scheduled run was green.
  | 'bridge_gate'
  | 'error';

export interface PageAlert {
  kind: AlertKind;
  site: string;
  feed?: FeedName;
  message: string;
  /** Explicit dedup fingerprint, e.g. `mymrc-auth-failed:woodland`. */
  fingerprint: string;
  /**
   * Cooldown window. Defaults to this kind's row in the ADR-0130 §6 grading
   * matrix; callers override only when the CONDITION changes the grade.
   */
  cooldownMs?: number;
  /**
   * Click override (ADR-0036 tier-1/2). Defaults to this kind's row in
   * CLICK_BY_KIND; a caller that knows the specific page (e.g. the site's
   * loads-inventory screen) passes it.
   */
  click?: string;
  /**
   * Priority override. Defaults to this kind's row in the ADR-0130 §6 matrix.
   *
   * The seam exists because two matrix rows are condition-dependent, not
   * kind-dependent: `stale_mirror` escalates to `high` at >= 5 business days
   * (D6), and `error` is promoted to `high` after 3 consecutive failures. The
   * caller is the only thing that knows the streak, so it is the only thing that
   * can escalate.
   */
  priority?: 'default' | 'high' | 'urgent';
}

export interface Pager {
  page(alert: PageAlert): Promise<void>;
}

const TITLE_BY_KIND: Record<AlertKind, string> = {
  auth_failed: 'MyMRC auth failed',
  contract_drift: 'MyMRC portal contract drift',
  zero_anomaly: 'MyMRC zero-row anomaly',
  deadman: 'MyMRC sync deadman (no success >26h)',
  stale_mirror: 'MyMRC mirror stopped advancing',
  dateless_hauls: 'MyMRC Delivered haul(s) with no delivery date',
  bridge_gate: 'Inventory bridge backfill: floor gate FAILED',
  error: 'MyMRC sync error',
};

/**
 * Tier-1 record URLs do not exist for these fleet-level alerts, so the choice is
 * tier-2 vs tier-3 (ADR-0036). An alert ABOUT THE INGESTION points at the
 * ingestion admin surface; everything else falls to the NOC status page.
 */
const CLICK_BY_KIND: Record<AlertKind, string> = {
  auth_failed: INGESTION_CLICK_URL,
  contract_drift: INGESTION_CLICK_URL,
  zero_anomaly: INGESTION_CLICK_URL,
  deadman: CLICK_URL,
  stale_mirror: INGESTION_CLICK_URL,
  dateless_hauls: INGESTION_CLICK_URL,
  bridge_gate: CLICK_URL,
  error: CLICK_URL,
};

const HOUR_MS = 60 * 60 * 1000;

/**
 * ADR-0130 §6 — the re-graded ADR-0037 matrix, per alert kind.
 *
 * Every one of these was `high` / 30 min before, which was a grade nobody had
 * re-examined since ADR-0038 and which the 2026-09-07 storm made unmissable. Note
 * that the OLD numbers were nominal only: published from a one-shot cron process,
 * the cooldown was never actually enforced. Making it enforceable (ADR-0130 D1) is
 * what makes re-grading meaningful rather than decorative.
 *
 * Nothing here is `urgent`. ADR-0037 reserves `urgent` for customer impact now or
 * imminent data loss at a target of <=2/week; every alert below is an internal
 * ingestion signal about a system that bills monthly.
 */
export const GRADE_BY_KIND: Readonly<
  Record<AlertKind, { priority: 'default' | 'high'; cooldownMs: number }>
> = {
  // Q1 yes — Bill re-enters the login at /admin/mrc-scrape. Blocks every feed.
  auth_failed: { priority: 'high', cooldownMs: 6 * HOUR_MS },
  // Q1 no (needs a code change) but it is the leading edge of total blindness.
  contract_drift: { priority: 'high', cooldownMs: 24 * HOUR_MS },
  // Q1 yes — verify the feed by hand. Q3 satisfied: fires against a prior non-zero run.
  zero_anomaly: { priority: 'high', cooldownMs: 12 * HOUR_MS },
  // Q3 satisfied by construction — 26 h of self-heal has already elapsed.
  deadman: { priority: 'high', cooldownMs: 12 * HOUR_MS },
  // Q2 no — internal reconciliation input, never customer-visible, so `default`
  // rather than `high`. Escalated to `high` by the caller at >= 5 business days (D6).
  stale_mirror: { priority: 'default', cooldownMs: 24 * HOUR_MS },
  // Q1 is "ask MRC", i.e. same-day. Residual is 0/7,314 so any fire is genuinely new.
  dateless_hauls: { priority: 'default', cooldownMs: 24 * HOUR_MS },
  // Q1 yes (the operator who ran the backfill is at the console; the page is the
  // durable record). Q2: an unexplained floor move means the on-hand figure the
  // COR is filed from may be wrong — `high`, not `urgent` (monthly billing).
  // Q3 n/a (one-shot, human-run). Fires only on an UNEXPLAINED move since 0.CA,
  // so it cannot fire on a legitimate post-anchor rewrite.
  bridge_gate: { priority: 'high', cooldownMs: 6 * HOUR_MS },
  // Q3 — one hourly retry is free. Caller promotes to `high` after 3 consecutive.
  error: { priority: 'default', cooldownMs: 6 * HOUR_MS },
};

// ADR-0130 — the cooldown ledger is DURABLE and shared with `src/lib/ntfy.ts`.
//
// This used to be `const cooldown = new Map<string, number>()`, with the note:
// "The worker is spawned per tick, so this dedups WITHIN a run […]; cross-tick
// dedup is enforced by the caller via the run-ledger transition check."
//
// That was true of the alerts the run-ledger covers and FALSE of the ones it does
// not. `stale_mirror` is measured from the mirror's own business dates, not from a
// run-status transition, so nothing upstream deduped it — and because
// `scripts/mymrc-scrape.mjs` is a fresh child process every hour, its 24 h cooldown
// was reset 24 times a day. Bill got two identical `high` pages every hour on the
// hour for four days.

async function postWithTimeout(
  url: string,
  body: string,
  headers: Record<string, string>,
): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    // ADR-0019.5 — sanitize at the single choke point both legs share. A raw
    // em dash in `X-Title` throws in undici BEFORE any socket opens, so the
    // primary and the fallback fail identically in the same millisecond and the
    // page is lost while the ntfy server is perfectly healthy. Every MyMRC
    // alert title carried one (`${kind} — ${site}`), so every MyMRC page was
    // being dropped. Authorization is left alone: a bearer is ASCII by
    // construction and mangling it would turn an encoding bug into an auth bug.
    const safeHeaders: Record<string, string> = {};
    for (const [k, v] of Object.entries(headers)) {
      safeHeaders[k] = k === 'Authorization' ? v : toHeaderSafe(v);
    }
    const resp = await fetch(url, {
      method: 'POST',
      body,
      headers: safeHeaders,
      signal: controller.signal,
    });
    if (!resp.ok) {
      await resp.text().catch(() => '');
      return false;
    }
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The production pager. Publishes to `dr3-vision-system` on the ADR-0036
 * primary only (ADR-0145: no public fallback for an SVdP system) and the ADR-0130 DURABLE cooldown claim. Never throws —
 * a paging failure must not fail the sync (`checkMirrorFreshness` explicitly
 * `.catch(() => undefined)`s this call, so a throw here would be swallowed and
 * indistinguishable from a delivery failure).
 */
export const ntfyPager: Pager = {
  async page(alert: PageAlert): Promise<void> {
    const token = process.env['NTFY_PUBLISHER_TOKEN']?.trim();
    if (!token) return; // fail-soft: unconfigured is an operator state, not an error
    // Claim the window atomically BEFORE sending; give it back below if the
    // primary does not land, so a transient ntfy outage cannot silence the alert for the
    // whole window (`checkMirrorFreshness` retries on the next hourly tick).
    const grade = GRADE_BY_KIND[alert.kind];
    const claim = await claimCooldown(alert.fingerprint, alert.cooldownMs ?? grade.cooldownMs);
    if (!claim.claimed) return;

    const feedSuffix = alert.feed ? ` [${alert.feed}]` : '';
    const title = `[DR3-Vision] ${TITLE_BY_KIND[alert.kind]} - ${alert.site}${feedSuffix}`.slice(
      0,
      250,
    );
    // ADR-0133 — REDACT, THEN CAP, and do both HERE even though every caller
    // already redacts at its own sink. A publisher that trusts its callers is
    // one forgetful caller away from putting a live session cookie on a phone
    // and into a public-facing push server's 7-day cache, which is exactly what
    // happened. `redactSecrets` is idempotent, so the double pass costs nothing.
    const body = `${capForPage(redactSecrets(alert.message))}\n\nfingerprint=${alert.fingerprint}`;
    // ADR-0130 §6 — per KIND, not a blanket `high`. Until this change every MyMRC
    // alert was `high`, which is the grade that made four days of hourly pages
    // land as four days of hourly URGENT-adjacent buzzes rather than a daily note.
    const priority = alert.priority ?? grade.priority;
    const tags = `mymrc,${alert.kind},dr3-vision`;
    const click = alert.click ?? CLICK_BY_KIND[alert.kind];

    const ok = await postWithTimeout(`${PRIMARY_BASE}/${TOPIC}`, body, {
      'X-Title': title,
      Priority: priority,
      Click: click,
      Tags: tags,
      Authorization: `Bearer ${token}`,
    });
    if (ok) return;
    // ADR-0145 (noc-master notify standard, amended 2026-11-22): SVdP data never goes to an
    // external service, so there is NO public ntfy.sh leg. Log and drop; the
    // released claim lets the next hourly tick retry.
    console.error(
      JSON.stringify({
        level: 50,
        op: 'mymrc-ntfy',
        msg: 'primary ntfy failed; public fallback disabled (SVdP, ADR-0145) - page dropped',
        fingerprint: alert.fingerprint,
      }),
    );
    await releaseCooldown(alert.fingerprint, claim.expiresAt);
  },
};

/** Canonical fingerprints (ADR-0038 D4). */
export const fingerprint = {
  authFailed: (site: string): string => `mymrc-auth-failed:${site}`,
  // ADR-0147 D2 — per SITE: every feed reads the same portal, so one drift is one page.
  contractDrift: (site: string): string => `mymrc-contract-drift:${site}`,
  zeroAnomaly: (site: string, feed: FeedName): string => `mymrc-zero-anomaly:${site}:${feed}`,
  deadman: (site: string, feed: FeedName): string => `mymrc-deadman:${site}:${feed}`,
  error: (site: string, feed: FeedName): string => `mymrc-error:${site}:${feed}`,
  /**
   * ADR-0133 — the SUSTAINED-failure escalation gets its own fingerprint.
   *
   * The `error` grade is now two pages, not one: `default` on the second
   * consecutive failure of a site+feed and `high` on the third. Publishing the
   * escalation under `mymrc-error:*` would hand it to that fingerprint's own
   * 6 h cooldown — claimed one hour earlier by the `default` page it escalates —
   * and the promotion would be suppressed by the thing it is escalating past.
   * An escalation is a NEW fact; it gets a new key.
   */
  errorSustained: (site: string, feed: FeedName): string => `mymrc-error-sustained:${site}:${feed}`,
};

/**
 * Trim a redacted message to what a notification can usefully carry, saying so
 * rather than cutting silently. The fingerprint line is appended AFTER this, so
 * the dedup key and the ledger handle always survive the cap.
 */
function capForPage(message: string): string {
  if (message.length <= BODY_MAX_CHARS) return message;
  return `${message.slice(0, BODY_MAX_CHARS)}\n[truncated - the full text is on the mymrc_sync_runs row]`;
}
