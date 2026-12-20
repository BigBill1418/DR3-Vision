// GlitchTip (Sentry-compatible) error reporting (ADR-0022 §2).
//
// GlitchTip implements the Sentry ingest API, so the official `@sentry/nextjs`
// SDK works against a GlitchTip DSN. This module centralizes the init options so
// the server, edge, and client config files all share one scrubbing policy.
//
// FAIL-OPEN (SPRINT-2-HANDOFF hard rule #6): if `GLITCHTIP_DSN` is unset, init is
// a clean no-op — the app runs normally with no error reporting. This matches the
// ntfy publisher and MyMRC scrape patterns.
//
// DIVISION OF LABOR with the existing ntfy publisher (src/lib/ntfy.ts):
//   - GlitchTip captures EVERY error (handled + unhandled), all roles, browseable
//     in the fleet UI. No tracing in GlitchTip — Tempo owns traces (ADR-0022 §1, Am. 4).
//   - ntfy fires only for system-level incidents, only to Bill, mobile-push.
// The two are complementary and gate independently.

import type { BrowserOptions, NodeOptions } from '@sentry/nextjs';

type BeforeSend = NonNullable<NodeOptions['beforeSend']>;
type BeforeBreadcrumb = NonNullable<NodeOptions['beforeBreadcrumb']>;
type BeforeSendTransaction = NonNullable<NodeOptions['beforeSendTransaction']>;
export type SentryTransactionEvent = Parameters<BeforeSendTransaction>[0];
export type SentryErrorEvent = Parameters<BeforeSend>[0];
export type SentryBreadcrumb = Parameters<BeforeBreadcrumb>[0];

// ─── Scrubbing policy (ADR-0022 Amendment 1) ────────────────────────────────
// ALLOWLISTS, not denylists: anything not named here is removed, so a field the
// SDK adds later (it already adds a capitalised `Referer`) cannot leak by default.

/** Request headers that survive. Compared case-insensitively. */
const KEEP_HEADERS = new Set(['user-agent']);
/** Event contexts that survive (no PII: browser/OS/device model). */
const KEEP_CONTEXTS = new Set(['browser', 'os', 'device']);
/** Breadcrumb `data` keys that survive; URL-bearing ones are scrubbed. */
const KEEP_CRUMB_DATA = new Set(['method', 'status_code', 'url', 'from', 'to']);
const URL_CRUMB_KEYS = new Set(['url', 'from', 'to']);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/**
 * CODE paths only (stack-frame `abs_path`/`filename`): drop query/fragment and
 * replace survey tokens and 32+ char base64url segments, but keep UUIDs and
 * chunk hashes so frames stay symbolicatable. Never use this for a URL that
 * describes a REQUEST — see `scrubUrl`.
 */
function scrubCodePath(path: string): string {
  return path
    .replace(/(\/(?:api\/)?survey\/)[^/?#]+/g, '$1[token]')
    .replace(/(^|\/)([A-Za-z0-9_-]{32,})(?=\/|$)/g, (m, lead: string, seg: string) =>
      UUID.test(seg) ? m : `${lead}[token]`,
    );
}

export function scrubCodeUrl(url: string): string {
  const bare = url.replace(/[?#].*$/, '');
  const origin = /^[a-z][a-z0-9+.-]*:\/\/[^/]*/i.exec(bare)?.[0] ?? '';
  return origin + scrubCodePath(bare.slice(origin.length));
}

export const REDACTED_SEGMENT = '[redacted]';

/**
 * ADR-0022 Amendment 2 — a REQUEST path segment is redacted whole when it
 * (raw or percent-decoded) contains an `@` (or `%40`), a digit run of 4+, a hex
 * run of 16+, or a base64/base64url run of 16+ that has a digit or mixed case.
 * Fail-closed: record ids, UUIDs and Graph mailbox addresses all go; plain
 * lowercase route words (`ap-approval-routing`, `mailFolders('inbox')`) stay.
 */
function segmentIsSensitive(seg: string): boolean {
  let decoded = seg;
  try {
    decoded = decodeURIComponent(seg);
  } catch {
    // Malformed escape: judge the raw text only.
  }
  for (const text of decoded === seg ? [seg] : [seg, decoded]) {
    if (text.includes('@') || /%40/i.test(text)) return true;
    if (/\p{Nd}{4,}/u.test(text)) return true;
    if (/[0-9a-f]{16,}/i.test(text)) return true;
    for (const run of text.match(/[A-Za-z0-9+/=_-]{16,}/g) ?? []) {
      if (/\d/.test(run) || (/[a-z]/.test(run) && /[A-Z]/.test(run))) return true;
    }
  }
  return false;
}

function scrubPath(path: string): string {
  return path
    .split('/')
    .map((seg) => (seg && segmentIsSensitive(seg) ? REDACTED_SEGMENT : seg))
    .join('/');
}

/**
 * Fail-closed scrub for any URL that describes a request (breadcrumb url/from/to,
 * `request.url`, URLs inside free text) and for the transaction name: drop the
 * query string and fragment, drop userinfo, redact sensitive path segments.
 * A Graph call such as `/v1.0/users/<mailbox>/mailFolders('inbox')/messages/delta`
 * keeps its shape and loses the mailbox (issue 12078, 2026-11-30).
 */
export function scrubUrl(url: string): string {
  const bare = url.replace(/[?#].*$/s, '');
  const origin = /^[a-z][a-z0-9+.-]*:\/\/[^/]*/i.exec(bare)?.[0] ?? '';
  const safeOrigin = origin.replace(/\/\/[^/]*@/, '//');
  return safeOrigin + scrubPath(bare.slice(origin.length));
}

/**
 * Length limits for free text. Order is load-bearing: cut the RAW text only at a
 * generous limit, and only at whitespace, THEN scrub, THEN cut the SCRUBBED text.
 * Cutting before scrubbing would split a secret below what its rule matches
 * (a 31-char token, 3 PIN digits, half an email) and send the fragment. For the
 * same reason the SDK's `maxValueLength` is NOT set: it would cut values before
 * beforeSend runs. Every regex here is linear (tested at both limits).
 */
export const MAX_SCRUB_TEXT = 8192;
export const RAW_SCRUB_LIMIT = 4 * MAX_SCRUB_TEXT;
const TRUNCATED = '…[truncated]';

/** Cut to at most `max` chars, dropping the last partial word; '' if no whitespace. */
function cutAtWord(text: string, max: number): string {
  let i = max;
  while (i > 0 && !/\s/.test(text[i]!)) i -= 1;
  return text.slice(0, i);
}

/**
 * Database driver messages echo row VALUES, which the text rules below cannot
 * recognise when they are names or free text (ADR-0146): Prisma's
 * "Invalid `prisma.x.create()` invocation" block prints the whole argument object,
 * and Postgres "DETAIL: Key (col)=(value)" / bound "parameters:" lists print the
 * values. Keep the Prisma call site and its final summary line (field names,
 * error kind), drop everything between; cut pg detail/parameter tails entirely.
 */
export function cutDbPayload(input: string): string {
  let text = input;
  const prisma = /Invalid `(prisma\.[A-Za-z0-9_$]+\.[A-Za-z0-9_$]+\(\))` invocation/.exec(text);
  if (prisma) {
    const lines = text.trimEnd().split('\n');
    const summary = lines[lines.length - 1]?.trim() ?? '';
    const head = text.slice(0, prisma.index);
    const safeSummary = /[{}"']|→|^\s*\d+\s/.test(summary) ? '' : summary;
    text = `${head}Invalid \`${prisma[1]}\` invocation [arguments withheld]${safeSummary ? `: ${safeSummary}` : ''}`;
  }
  const tail = /\b(DETAIL:|Key \(|Failing row contains|parameters?:|params:)/i.exec(text);
  if (tail) text = `${text.slice(0, tail.index).trimEnd()} [db detail withheld]`;
  return text;
}

export function scrubText(rawInput: string): string {
  const input = cutDbPayload(rawInput);
  if (input.length <= RAW_SCRUB_LIMIT) return scrubCapped(scrubBody(input), false);
  return scrubCapped(scrubBody(cutAtWord(input, RAW_SCRUB_LIMIT)), true);
}

function scrubCapped(scrubbed: string, truncated: boolean): string {
  if (scrubbed.length <= MAX_SCRUB_TEXT) return truncated ? scrubbed + TRUNCATED : scrubbed;
  return cutAtWord(scrubbed, MAX_SCRUB_TEXT) + TRUNCATED;
}

/**
 * Best-effort text scrub for free text we cannot drop (exception values, the
 * event message, tag values). ORDER IS LOAD-BEARING: tokens first (URLs, then
 * any bare 32+ char base64url word), then emails, then digit runs — masking
 * digits first would cut a token below 32 chars and leak the rest of it.
 * Digit runs are 4–6 digits in ANY script (\p{Nd}; a PIN is 4), bounded only by
 * non-digits (letters do not protect them); UUIDs are set aside so their hex
 * groups stay readable. Haul numbers (H-145388) are masked like any digit run.
 * Names in free text are NOT caught — code must not put them in thrown messages.
 */
function scrubBody(text: string): string {
  const tokenless = scrubUrlsInText(text).replace(
    /(?<![A-Za-z0-9_-])[A-Za-z0-9_-]{32,}(?![A-Za-z0-9_-])/g,
    // Bare words need a digit AND a letter, so long error codes such as
    // `throughput_machine_not_configured` survive; a random 32-char base64url
    // token lacks a digit with probability ~(54/64)^32 ≈ 0.4% (accepted residual).
    (w) => (UUID.test(w) || !/\d/.test(w) || !/[A-Za-z]/.test(w) ? w : '[token]'),
  );
  // Emails on the WHOLE string first: an address may contain a UUID, and the UUID
  // split below would cut it in half so the email mask never saw it.
  // Then digits, split around UUIDs (capturing group ⇒ odd indexes are UUIDs) so
  // their hex groups stay readable. The digit boundary is DIGIT-only, so a run
  // glued to letters (`pin1234`, `x1234y`) is still masked.
  return (
    tokenless
      .replace(EMAIL_IN_TEXT, '[email]')
      // Percent-encoded addresses (`name%40host.tld`, ADR-0022 Am.2): decode each
      // such whitespace token ONCE and apply the same linear rule. A regex that
      // matched `%40` directly was quadratic on `'x%40'.repeat(n)` (security scan).
      .replace(/(?<!\S)\S*%40\S*/gi, maskEncodedEmail)
      .split(UUID_IN_TEXT)
      .map((part, i) =>
        i % 2 ? part : part.replace(/(?<!\p{N})\p{Nd}{4,6}(?!\p{N})/gu, '[digits]'),
      )
      .join('')
  );
}

// The lookbehind anchors each attempt at a word start (start, space or @):
// without it the engine retried from every character of a long run (O(n²)).
const EMAIL_IN_TEXT = /(?<![^\s@])[^\s@]+@[^\s@]+\.[^\s@]+/g;

function maskEncodedEmail(token: string): string {
  let decoded: string;
  try {
    decoded = decodeURIComponent(token);
  } catch {
    decoded = token.replace(/%40/gi, '@');
  }
  const masked = decoded.replace(EMAIL_IN_TEXT, '[email]');
  return masked === decoded ? token : masked;
}

const UUID_IN_TEXT = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;

function scrubUrlsInText(text: string): string {
  return text.replace(
    /[A-Za-z][A-Za-z0-9+.-]{0,31}:\/\/[^\s"'<>)]+|\/(?:api\/)?survey\/[^\s"'<>)/?#]+/g,
    (u) => (u.startsWith('/') ? scrubPath(u) : scrubUrl(u)),
  );
}

/**
 * Breadcrumb filter (browser + server). UI breadcrumbs are dropped outright: a
 * keypad tap records the tapped element, so a PIN entry would leave its digits
 * in order in the trail. Console breadcrumbs are dropped because log lines can
 * carry operator names. Every other crumb loses its `message` and keeps only the
 * allowlisted `data` keys, with URLs scrubbed.
 */
export function scrubBreadcrumb(crumb: SentryBreadcrumb): SentryBreadcrumb | null {
  const category = crumb.category ?? '';
  if (category.startsWith('ui.') || category === 'console') return null;
  delete crumb.message;
  if (crumb.data) {
    const data: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(crumb.data)) {
      if (!KEEP_CRUMB_DATA.has(key)) continue;
      // Fail-closed (ADR-0022 Am.2): URL keys keep only strings, scrubbed; other
      // kept keys keep only numbers and scrubbed strings. Objects never pass.
      if (URL_CRUMB_KEYS.has(key)) {
        if (typeof value === 'string') data[key] = scrubUrl(value);
      } else if (typeof value === 'number') data[key] = value;
      else if (typeof value === 'string') data[key] = scrubText(value);
    }
    crumb.data = data;
  }
  return crumb;
}

/**
 * The one scrubbing policy for every runtime (CLAUDE.md hard rule #8, ADR-0007,
 * ADR-0022 Amendment 1). GlitchTip must never receive PIN digits, operator names,
 * request bodies or capability tokens.
 */
export const scrubEvent = ((event: SentryErrorEvent): SentryErrorEvent | null => {
  if (event.request) {
    const { headers, url } = event.request;
    delete event.request.data;
    delete event.request.cookies;
    delete event.request.query_string;
    delete event.request.env;
    if (url) event.request.url = scrubUrl(url);
    if (headers) {
      event.request.headers = Object.fromEntries(
        Object.entries(headers).filter(([k]) => KEEP_HEADERS.has(k.toLowerCase())),
      );
    }
  }
  // Only the opaque id survives: no username, email or IP.
  if (event.user) {
    if (event.user.id === undefined) delete event.user;
    else event.user = { id: event.user.id };
  }
  // `extra` carries arbitrary payloads (the SDK's wrap() puts call arguments in
  // extra.arguments) — never sent.
  delete event.extra;
  if (event.contexts) {
    event.contexts = Object.fromEntries(
      Object.entries(event.contexts).filter(([k]) => KEEP_CONTEXTS.has(k)),
    );
  }
  if (event.tags) {
    for (const [k, v] of Object.entries(event.tags)) {
      if (typeof v === 'string') event.tags[k] = scrubText(v);
      // A number-typed tag (e.g. a PIN guess) is masked like text; other numbers stay numbers.
      else if (typeof v === 'number' && scrubText(String(v)) !== String(v))
        event.tags[k] = '[digits]';
    }
  }
  if (event.transaction) event.transaction = scrubUrl(event.transaction);
  if (event.message) event.message = scrubText(event.message);
  if (event.logentry) {
    if (event.logentry.message) event.logentry.message = scrubText(event.logentry.message);
    delete event.logentry.params;
  }
  for (const ex of event.exception?.values ?? []) {
    if (ex.value) ex.value = scrubText(ex.value);
    for (const frame of ex.stacktrace?.frames ?? []) {
      if (frame.abs_path) frame.abs_path = scrubCodeUrl(frame.abs_path);
      if (frame.filename) frame.filename = scrubCodeUrl(frame.filename);
      delete frame.vars;
    }
  }
  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs.flatMap((b) => scrubBreadcrumb(b) ?? []);
  }
  return event;
}) satisfies BeforeSend;

/**
 * Per-tab volume cap (browser). A crash loop on four tablets must not flood
 * GlitchTip: at most `max` events per sliding `windowMs`; the rest are dropped and
 * counted, and the count rides the next accepted event as tag `dropped_by_limit`.
 * Module scope = one tab; a page reload starts a fresh window, so the GlitchTip
 * project rate limit is the backstop.
 */
/**
 * Transactions get the same scrub as errors (ADR-0022 Amendment 3). Since Amendment 4 no transaction is
 * sent at all (`dropTransaction` below); this scrub is kept for any future, deliberate tracing decision.
 */
const isUrlDataKey = (k: string) => k === 'url' || k === 'url.full' || k.endsWith('.url');

/** Span data: URL keys get scrubUrl, every other string gets scrubText. */
function scrubSpanData(data: Record<string, unknown> | undefined): void {
  if (!data) return;
  for (const [k, v] of Object.entries(data)) {
    if (typeof v === 'string') data[k] = isUrlDataKey(k) ? scrubUrl(v) : scrubText(v);
  }
}

export const scrubTransaction = ((event: SentryTransactionEvent): SentryTransactionEvent | null => {
  const out = scrubEvent(
    event as unknown as SentryErrorEvent,
  ) as unknown as SentryTransactionEvent | null;
  if (!out) return null;
  // scrubEvent keeps only browser/os/device contexts, so trace-context data is already gone; spans are not.
  for (const span of out.spans ?? []) {
    scrubSpanData(span.data as Record<string, unknown> | undefined);
    if (typeof span.description === 'string') span.description = scrubText(span.description);
  }
  return out;
}) as BeforeSendTransaction;

/**
 * ADR-0022 Amendment 4: GlitchTip is errors-only, so every transaction is dropped. The init options also
 * carry NO `tracesSampleRate` key: any value, even 0, turns spans on in @sentry/core 10
 * (`hasSpansEnabled` = `tracesSampleRate != null`), and a request whose incoming `sentry-trace` header
 * says sampled=1 then inherits that decision (`sampling.js`: parentSampled wins over the rate) and
 * sends a transaction carrying the URL, query and headers. This hook is the second guard.
 */
export const dropTransaction = (() => null) as BeforeSendTransaction;

export function createRateLimiter(max: number, windowMs: number, now: () => number = Date.now) {
  const sent: number[] = [];
  let dropped = 0;
  return (event: SentryErrorEvent): SentryErrorEvent | null => {
    const t = now();
    while (sent.length && t - sent[0]! >= windowMs) sent.shift();
    if (sent.length >= max) {
      dropped += 1;
      return null;
    }
    sent.push(t);
    if (dropped) {
      event.tags = { ...event.tags, dropped_by_limit: String(dropped) };
      dropped = 0;
    }
    return event;
  };
}

export const BROWSER_MAX_EVENTS_PER_MINUTE = 10;

/**
 * Browser `Sentry.init` options (src/instrumentation-client.ts). The DSN is
 * passed in because Next inlines `process.env.NEXT_PUBLIC_GLITCHTIP_DSN` only
 * where that literal appears; it is baked at image BUILD time and must name the
 * PUBLIC host errors.barnardhq.com (ADR-0022 Amendment 1).
 */
export function browserInitOptions(dsn: string | undefined): BrowserOptions | null {
  if (!dsn) return null;
  const limit = createRateLimiter(BROWSER_MAX_EVENTS_PER_MINUTE, 60_000);
  return {
    dsn,
    environment: process.env.NODE_ENV,
    release: process.env.DR3_BUILD_SHA ?? 'dev',
    // Every error, once: the SDK's default Dedupe integration drops an identical
    // consecutive event, and the limiter caps volume. Traces are Tempo's job: no
    // tracesSampleRate key at all (ADR-0022 Amendment 4; see dropTransaction).
    sampleRate: 1,
    sendDefaultPii: false,
    // Scrub FIRST so the limiter never holds an unscrubbed event.
    beforeSend: (event) => {
      const clean = scrubEvent(event);
      return clean && limit(clean);
    },
    beforeSendTransaction: dropTransaction,
    beforeBreadcrumb: scrubBreadcrumb,
  };
}

/**
 * Shared server/edge `Sentry.init` options. Returns `null` when no DSN is
 * configured so callers can no-op cleanly (fail-open).
 */
export function glitchTipInitOptions(): NodeOptions | null {
  const dsn = process.env['GLITCHTIP_DSN'];
  if (!dsn) return null;

  return {
    dsn,
    environment: process.env.NODE_ENV,
    // GIT_SHA override, else the next.config-inlined sha (dot access is what DefinePlugin
    // replaces). Before ADR-0146 this read GIT_SHA only, which is unset in prod, so every
    // server event carried release "dev" (86 of 121 project-26 events, 30 d to 2026-11-30).
    release: process.env['GIT_SHA'] ?? process.env.DR3_BUILD_SHA ?? 'dev',
    // Tempo handles traces (ADR-0022 §1); GlitchTip is errors-only. No tracesSampleRate key:
    // even 0 turns tracing on and a sampled incoming header continues it (Amendment 4).
    // Sentry 10 ships its own OpenTelemetry setup. We run our own NodeSDK
    // (instrumentation.ts) and export to Tempo, so disable Sentry's to avoid a
    // duplicate global TracerProvider registration.
    skipOpenTelemetrySetup: true,
    sendDefaultPii: false,
    beforeSend: scrubEvent,
    beforeSendTransaction: dropTransaction,
    beforeBreadcrumb: scrubBreadcrumb,
  };
}
