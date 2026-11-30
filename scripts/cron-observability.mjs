// ADR-0146 — GlitchTip error capture + heartbeats for the cron daemons.
//
// Every DR3 cron container runs one plain-JS daemon from `scripts/` (no Next, no
// tsx). Before this module their failures existed only as `docker logs` lines:
// a per-fire HTTP 500, a Prisma error or a fatal exit reached nobody. This module
// is the one place that reports them, so each daemon adds one import and one call
// per failure path instead of its own SDK wiring.
//
// WHY NOT @sentry/node: the runner image carries only the Next standalone bundle,
// and these daemons deliberately stay dependency-free so a broken package cannot
// stop the payroll/AP crons. GlitchTip speaks the Sentry envelope protocol, so a
// single `fetch` is enough.
//
// SCRUBBING: every event goes through the app's own `scrubEvent` (ADR-0022
// Amendment 1), compiled to `dist/observability/sentry.js` at image build
// (tsconfig.observability.json). If that module cannot be loaded the reporter
// FAILS CLOSED: it sends the job, the failure kind and the error TYPE only, never
// the message. The event is built from an allowlist anyway: no request, no user,
// no extra, no contexts, no breadcrumbs, no frame vars.
//
// FAIL-OPEN for the daemon: GLITCHTIP_DSN unset → every export is a no-op and no
// process hook is installed (tests and dev never touch the network). A report
// never throws and never delays a fire by more than FLUSH_TIMEOUT_MS.
//
// CHECK-INS: GlitchTip 7.0.0 accepts a Sentry `check_in` envelope item with 200
// and DISCARDS it (`IgnoredItemType` in apps/event_ingest/schema.py, verified on
// the live server 2026-11-30). Liveness therefore uses GlitchTip's own Heartbeat
// uptime monitors: `reportCronSuccess()` POSTs the monitor's heartbeat endpoint
// when GLITCHTIP_HEARTBEATS names one for this job (see ADR-0146 for which jobs).

import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

const FLUSH_TIMEOUT_MS = 3_000;
/** One event per (job, kind) per window, so a 10-minute poll failing all night is one event per half hour. */
const RATE_WINDOW_MS = 30 * 60 * 1000;

const DSN = process.env['GLITCHTIP_DSN'] ?? '';
const parsed = /^(https?):\/\/([^@/]+)@([^/]+)\/(\d+)$/.exec(DSN.trim());

/** The job name: CRON_JOB env, else the script basename without `-cron`/`.mjs`. */
export function cronJobName(argv1 = process.argv[1] ?? '', env = process.env) {
  if (env['CRON_JOB']) return env['CRON_JOB'];
  return (
    basename(argv1)
      .replace(/\.m?js$/, '')
      .replace(/-cron$/, '') || 'unknown'
  );
}

function readRelease() {
  try {
    const info = JSON.parse(readFileSync(resolve(process.cwd(), '.build-info.json'), 'utf8'));
    if (typeof info.sha === 'string' && info.sha && info.sha !== 'unknown') return info.sha;
  } catch {
    // no build-info (dev) — fall through
  }
  return process.env['GIT_SHA'] ?? 'dev';
}

/** Parse `job=uuid,job=uuid` into a Map. Malformed entries are ignored. */
export function parseHeartbeats(raw = '') {
  const out = new Map();
  for (const part of raw.split(',')) {
    const m = /^\s*([a-z0-9-]+)\s*=\s*([0-9a-f-]{36})\s*$/i.exec(part);
    if (m) out.set(m[1], m[2]);
  }
  return out;
}

/** Stack frames from err.stack: function + file + line only (no source, no vars). */
export function framesFromStack(stack = '') {
  const frames = [];
  for (const line of String(stack).split('\n').slice(1, 40)) {
    const m = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/.exec(line);
    if (!m) continue;
    frames.push({
      function: m[1] ?? '<anonymous>',
      filename: m[2],
      lineno: Number(m[3]),
      colno: Number(m[4]),
      in_app: !m[2].includes('node_modules') && !m[2].startsWith('node:'),
    });
  }
  return frames.reverse(); // Sentry wants oldest frame first
}

/**
 * Build the event from an allowlist. `scrub` is the app's scrubEvent, or null to
 * fail closed (message dropped).
 */
export function buildCronEvent(err, kind, ctx, scrub) {
  const type = (err && typeof err === 'object' && err.name) || 'Error';
  const fullValue =
    err && typeof err === 'object' && 'message' in err ? String(err.message) : String(err);
  // The thin daemons throw `HTTP <status>[ (redirect → x)]: <response body>`. The body
  // is an internal route's reply and may name staff or vendors, which scrubText cannot
  // recognise, so only the status survives. Everything else is cut to its first line.
  const http = /^HTTP \d{3}/.exec(fullValue);
  const rawValue = http
    ? `${http[0]} [response body withheld]`
    : /Invalid `prisma\./.test(fullValue)
      ? fullValue // scrubText's cutDbPayload keeps the call site + summary line only
      : (fullValue.split('\n').find((l) => l.trim()) ?? '').slice(0, 500);
  const event = {
    event_id: randomUUID().replace(/-/g, ''),
    timestamp: new Date().toISOString(),
    platform: 'node',
    level: kind === 'fire-failed' ? 'warning' : 'error',
    logger: 'dr3-cron',
    server_name: 'dr3-vision-cron',
    release: ctx.release,
    environment: ctx.environment,
    tags: {
      component: 'cron',
      job: ctx.job,
      kind,
      ...(ctx.dropped ? { dropped_by_limit: String(ctx.dropped) } : {}),
    },
    fingerprint: ['dr3-cron', ctx.job, kind],
    exception: {
      values: [
        {
          type: String(type),
          value: scrub ? rawValue : '[message withheld: scrubber unavailable]',
          stacktrace: { frames: framesFromStack(err?.stack) },
        },
      ],
    },
  };
  if (!scrub) return event;
  return scrub(event);
}

let scrubPromise = null;
function loadScrub() {
  scrubPromise ??= import(resolve(process.cwd(), 'dist/observability/sentry.js'))
    .then((m) => (typeof m.scrubEvent === 'function' ? m.scrubEvent : null))
    .catch(() => null);
  return scrubPromise;
}

const ctx = {
  job: cronJobName(),
  release: parsed ? readRelease() : 'dev',
  environment: process.env['NODE_ENV'] ?? 'development',
};
const heartbeats = parseHeartbeats(process.env['GLITCHTIP_HEARTBEATS'] ?? '');
const lastSent = new Map();
const dropped = new Map();

async function postWithTimeout(url, init) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), FLUSH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: ac.signal });
    await res.arrayBuffer().catch(() => undefined);
    return res.status;
  } finally {
    clearTimeout(t);
  }
}

/**
 * Report a cron failure. kind: 'fire-failed' (a per-fire error the daemon
 * survives), 'fatal' (main() rejected; the process is about to exit non-zero),
 * 'uncaught'. Never throws. Resolves when sent, dropped or timed out.
 */
export async function reportCronFailure(err, kind = 'fire-failed') {
  if (!parsed) return false;
  try {
    const key = `${kind}`;
    const now = Date.now();
    if (kind === 'fire-failed' && now - (lastSent.get(key) ?? 0) < RATE_WINDOW_MS) {
      dropped.set(key, (dropped.get(key) ?? 0) + 1);
      return false;
    }
    lastSent.set(key, now);
    const scrub = await loadScrub();
    const event = buildCronEvent(err, kind, { ...ctx, dropped: dropped.get(key) ?? 0 }, scrub);
    dropped.set(key, 0);
    if (!event) return false;
    const [, proto, key_, host, project] = parsed;
    const body =
      JSON.stringify({ event_id: event.event_id, sent_at: new Date().toISOString() }) +
      '\n' +
      JSON.stringify({ type: 'event' }) +
      '\n' +
      JSON.stringify(event) +
      '\n';
    const status = await postWithTimeout(`${proto}://${host}/api/${project}/envelope/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-sentry-envelope',
        'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${key_}, sentry_client=dr3-cron/1`,
      },
      body,
    });
    return status >= 200 && status < 300;
  } catch {
    return false;
  }
}

/** Heartbeat after a successful fire, for jobs listed in GLITCHTIP_HEARTBEATS. Never throws. */
export async function reportCronSuccess() {
  const id = heartbeats.get(ctx.job);
  if (!parsed || !id) return false;
  try {
    const [, proto, , host] = parsed;
    const org = process.env['GLITCHTIP_ORG'] ?? 'barnardhq';
    const status = await postWithTimeout(
      `${proto}://${host}/api/0/organizations/${org}/heartbeat_check/${id}/`,
      { method: 'POST' },
    );
    return status >= 200 && status < 300;
  } catch {
    return false;
  }
}

// Crash capture. Installed only when a DSN is configured AND this module is
// loaded by a daemon entrypoint (never under vitest). Behaviour is unchanged
// apart from the report: print like Node does, then exit 1.
if (parsed && process.argv[1] && !process.env['VITEST']) {
  process.on('uncaughtException', (err) => {
    console.error(err);
    reportCronFailure(err, 'uncaught').finally(() => process.exit(1));
  });
}

export const __test = { ctx };
