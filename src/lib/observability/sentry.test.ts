// ADR-0022 Amendment 1 — the GlitchTip scrubbing policy shared by the browser
// (floor tablets) and server inits, plus the browser volume cap. Synthetic data only.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasSpansEnabled } from '@sentry/core';
import {
  BROWSER_MAX_EVENTS_PER_MINUTE,
  MAX_SCRUB_TEXT,
  RAW_SCRUB_LIMIT,
  browserInitOptions,
  createRateLimiter,
  glitchTipInitOptions,
  scrubBreadcrumb,
  scrubEvent,
  scrubTransaction,
  dropTransaction,
  scrubText,
  scrubUrl,
  type SentryBreadcrumb,
  type SentryErrorEvent,
  type SentryTransactionEvent,
} from '@/lib/observability/sentry';

const DSN = 'https://testkey@errors.barnardhq.com/26';
// Synthetic 32-char base64url survey token (same shape as src/lib/survey/tokens.ts).
const TOKEN = 'Zm9vYmFyYmF6cXV4X3N5bnRoZXRpYy0x';
const NAME = 'Test Operator';

function syntheticEvent(): SentryErrorEvent {
  return {
    type: undefined,
    message: 'PIN 4821 rejected <op@example.test>',
    transaction: `/survey/${TOKEN}`,
    tags: { site: 'woodland', page: `https://dr3-vision.svdp.us/survey/${TOKEN}` },
    user: { id: 'u-test-1', username: NAME, email: 'op@example.test', ip_address: '10.0.0.9' },
    extra: { arguments: [{ pin: '4821', name: NAME }] },
    contexts: {
      browser: { name: 'Safari' },
      os: { name: 'iPadOS' },
      device: { model: 'iPad' },
      floor: { operator: NAME },
    },
    request: {
      url: `https://dr3-vision.svdp.us/survey/${TOKEN}?name=Test%20Operator&pin=4821`,
      query_string: 'name=Test%20Operator&pin=4821',
      data: '{"pin":"4821","name":"Test Operator"}',
      cookies: { session: 'synthetic' },
      headers: {
        Authorization: 'Bearer synthetic',
        authorization: 'Bearer synthetic',
        Cookie: 'a=b',
        'X-Forwarded-For': '10.0.0.9',
        Referer: `https://dr3-vision.svdp.us/survey/${TOKEN}?pin=4821`,
        'User-Agent': 'iPad',
      },
    },
    exception: {
      values: [
        {
          type: 'Error',
          value: `bad pin 4821 from op@example.test at /api/survey/${TOKEN}`,
          stacktrace: {
            frames: [
              {
                abs_path: `https://dr3-vision.svdp.us/survey/${TOKEN}`,
                filename: 'app:///_next/static/chunks/main-app-643d3742596340f5.js',
                vars: { pin: '4821' },
              },
            ],
          },
        },
      ],
    },
    breadcrumbs: [
      { category: 'ui.click', message: 'button.keypad-digit[aria-label="1"]' },
      { category: 'ui.input', message: 'input[name="pin"]' },
      { category: 'console', message: `Signed in as ${NAME}` },
      {
        category: 'fetch',
        message: `POST for ${NAME}`,
        data: {
          method: 'POST',
          url: `/api/survey/${TOKEN}?operator=Test%20Operator`,
          status_code: 401,
          request_body_size: 12,
          body: '{"pin":"4821"}',
        },
      },
      {
        category: 'navigation',
        data: { from: '/operator/woodland/u-test-1?x=1', to: `/survey/${TOKEN}` },
      },
    ],
  };
}

describe('scrubEvent', () => {
  const out = scrubEvent(syntheticEvent())!;
  const serialized = JSON.stringify(out);

  it('leaves no PIN digits, name, email, IP or survey token anywhere in the event', () => {
    for (const leak of ['4821', NAME, 'Test%20Operator', 'op@example.test', '10.0.0.9', TOKEN]) {
      expect(serialized).not.toContain(leak);
    }
  });

  it('keeps only User-Agent, matched case-insensitively (Referer/Authorization/Cookie/XFF go)', () => {
    expect(out.request?.headers).toEqual({ 'User-Agent': 'iPad' });
  });

  it('removes request bodies, cookies and query strings; tokens become placeholders', () => {
    expect(out.request?.data).toBeUndefined();
    expect(out.request?.cookies).toBeUndefined();
    expect(out.request?.query_string).toBeUndefined();
    expect(out.request?.url).toBe('https://dr3-vision.svdp.us/survey/[redacted]');
    expect(out.transaction).toBe('/survey/[redacted]');
  });

  it('keeps only the opaque user id', () => {
    expect(out.user).toEqual({ id: 'u-test-1' });
    const anon = syntheticEvent();
    anon.user = { username: NAME };
    expect(scrubEvent(anon)!.user).toBeUndefined();
  });

  it('drops extra and keeps only browser/os/device contexts', () => {
    expect(out.extra).toBeUndefined();
    expect(Object.keys(out.contexts ?? {}).sort()).toEqual(['browser', 'device', 'os']);
  });

  it('scrubs exception values and stack frames, keeping chunk file names', () => {
    const ex = out.exception!.values![0]!;
    expect(ex.value).toBe('bad pin [digits] from [email] at /api/survey/[redacted]');
    const frame = ex.stacktrace!.frames![0]!;
    expect(frame.abs_path).toBe('https://dr3-vision.svdp.us/survey/[token]');
    expect(frame.filename).toBe('app:///_next/static/chunks/main-app-643d3742596340f5.js');
    expect(frame.vars).toBeUndefined();
  });

  it('drops UI/console crumbs; others lose message and non-allowlisted data', () => {
    expect(out.breadcrumbs?.map((b) => b.category)).toEqual(['fetch', 'navigation']);
    expect(out.breadcrumbs?.[0]).toEqual({
      category: 'fetch',
      data: { method: 'POST', url: '/api/survey/[redacted]', status_code: 401 },
    });
    // A record id (cuid-ish user id) is NOT a token and stays debuggable.
    expect(out.breadcrumbs?.[1]?.data).toEqual({
      from: '/operator/woodland/u-test-1',
      to: '/survey/[redacted]',
    });
  });
});

describe('scrubUrl / scrubText', () => {
  it('fail-closed (ADR-0022 Am.2): tokens, UUIDs and record ids are all redacted', () => {
    const uuid = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';
    expect(scrubUrl(`https://h/x/${TOKEN}/y`)).toBe('https://h/x/[redacted]/y');
    expect(scrubUrl(`/operator/load/${uuid}`)).toBe('/operator/load/[redacted]');
    expect(scrubUrl('/dashboard/woodland/load/clx1a2b3c4d5e6f7g8h9i0j1k')).toBe(
      '/dashboard/woodland/load/[redacted]',
    );
    // Plain route words survive, even long kebab-case ones.
    expect(scrubUrl('/admin/ap-approval-routing/u-test-1')).toBe(
      '/admin/ap-approval-routing/u-test-1',
    );
  });

  it('documented residual: a NAME inside free text is not detectable and survives', () => {
    expect(scrubText(`failed for ${NAME}`)).toBe(`failed for ${NAME}`);
  });

  it('leaves short numbers (HTTP status) alone', () => {
    expect(scrubText('HTTP 401 after 3 tries')).toBe('HTTP 401 after 3 tries');
    expect(scrubText('PIN 0042')).toBe('PIN [digits]');
  });
});

describe('token containing a 4-6 digit run (review round 2)', () => {
  // 32+ char base64url with an embedded digit run: masking digits first used to
  // break the segment below 32 chars, so part of the token leaked.
  const DIGIT_TOKEN = 'Yz012345AbCdEfGhIjKlMnOpQrStUvWx';
  it('is fully redacted in exception text and in a breadcrumb url', () => {
    const e: SentryErrorEvent = {
      type: undefined,
      exception: { values: [{ value: `fetch https://h.test/x/${DIGIT_TOKEN} failed` }] },
      breadcrumbs: [{ category: 'fetch', data: { url: `/x/${DIGIT_TOKEN}/y` } }],
    };
    const out = scrubEvent(e)!;
    expect(out.exception!.values![0]!.value).toBe('fetch https://h.test/x/[redacted] failed');
    expect(out.breadcrumbs![0]!.data).toEqual({ url: '/x/[redacted]/y' });
    expect(JSON.stringify(out)).not.toMatch(/AbCdEfGh|Yz0|12345/);
  });

  it('masks a bare token word in text but keeps long error codes', () => {
    expect(scrubText(`grant ${DIGIT_TOKEN} expired`)).toBe('grant [token] expired');
    expect(scrubText('throughput_machine_not_configured: no designation')).toBe(
      'throughput_machine_not_configured: no designation',
    );
  });

  it('masks number-typed tag values and non-ASCII digit runs, but not UUIDs', () => {
    const e: SentryErrorEvent = {
      type: undefined,
      tags: { pin_guess: 4821 },
      message: 'PIN ٤٨٢١ id 3f2504e0-4f89-11d3-9a0c-0305e82c3301',
    };
    const out = scrubEvent(e)!;
    expect(out.tags?.['pin_guess']).toBe('[digits]');
    expect(out.message).toBe('PIN [digits] id 3f2504e0-4f89-11d3-9a0c-0305e82c3301');
  });
});

describe('free-text scrub boundaries (security review of e1503b9)', () => {
  const uuid = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';

  it('masks digit runs glued to letters (digit-only boundary, any script)', () => {
    expect(scrubText('pin1234')).toBe('pin[digits]');
    expect(scrubText('PIN=123456x')).toBe('PIN=[digits]x');
    expect(scrubText('x1234y')).toBe('x[digits]y');
    expect(scrubText('op\uFF11\uFF12\uFF13\uFF14')).toBe('op[digits]'); // fullwidth
    expect(scrubText('PIN \u0664\u0668\u0662\u0661')).toBe('PIN [digits]'); // Arabic-Indic
    expect(scrubText('1234567')).toBe('1234567'); // 7+ digits is not PIN-shaped
  });

  it('keeps UUIDs intact; haul numbers are masked (ADR-0022 Am.1 promises no exception)', () => {
    expect(scrubText(`load ${uuid} failed`)).toBe(`load ${uuid} failed`);
    expect(scrubText('haul H-145388 rejected')).toBe('haul H-[digits] rejected');
  });

  it('masks a whole email even when a UUID sits inside it', () => {
    expect(scrubText(`to a@${uuid}.com now`)).toBe('to [email] now');
    expect(scrubText(`to ${uuid}@x.com now`)).toBe('to [email] now');
    expect(scrubText(`to user.${uuid}@host.com now`)).toBe('to [email] now');
  });
});

describe('free-text scrub is linear on hostile input (Ryan final check of 18f13af)', () => {
  const N = 100_000;
  const hostile: Record<string, string> = {
    letters: 'a'.repeat(N),
    ats: '@'.repeat(N),
    letterAt: 'a@'.repeat(N / 2),
    digits: '1'.repeat(N),
    tokenLike: 'Ab1-'.repeat(N / 4),
    slashes: '/a'.repeat(N / 2),
    surveys: '/survey/'.repeat(N / 8),
    dots: 'a.'.repeat(N / 2),
    hyphens: '-'.repeat(N),
    encodedAts: 'x%40'.repeat(N / 4),
    encodedEmails: 'a%40b.c '.repeat(N / 8),
  };
  for (const [name, text] of Object.entries(hostile)) {
    it(`${name} x100K finishes well under 200 ms`, () => {
      const t = performance.now();
      scrubText(text);
      expect(performance.now() - t).toBeLessThan(200);
    });
  }

  it('a word-free run is dropped whole, never kept as a fragment', () => {
    expect(scrubText('a'.repeat(N))).toBe('…[truncated]');
  });

  it('output is at most MAX_SCRUB_TEXT plus the marker, cut at a word boundary', () => {
    const out = scrubText('word '.repeat(N / 5));
    expect(out.endsWith(' …[truncated]') || out.endsWith('word…[truncated]')).toBe(true);
    expect(out.length).toBeLessThanOrEqual(MAX_SCRUB_TEXT + '…[truncated]'.length);
    expect(
      out
        .replace('…[truncated]', '')
        .split(' ')
        .every((w) => w === '' || w === 'word'),
    ).toBe(true);
  });

  it('email matches are unchanged by the linear regex', () => {
    const uuid = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';
    expect(scrubText('a@b.co')).toBe('[email]');
    expect(scrubText('mail bob1234@svdp.us today')).toBe('mail [email] today');
    expect(scrubText(`a@${uuid}.com`)).toBe('[email]');
    expect(scrubText(`user.${uuid}@host.com`)).toBe('[email]');
    expect(scrubText('sent to op@example.test, then failed')).toBe('sent to [email] then failed');
  });

  it('never lets the SDK cut UNSCRUBBED text (no maxValueLength on either init)', () => {
    expect(browserInitOptions('https://k@errors.barnardhq.com/26')!.maxValueLength).toBeUndefined();
    vi.stubEnv('GLITCHTIP_DSN', 'https://k@errors.barnardhq.com/26');
    expect(glitchTipInitOptions()!.maxValueLength).toBeUndefined();
    vi.unstubAllEnvs();
  });
});

describe('secrets straddling the length cut never leave a fragment (security review of 286c311)', () => {
  const TOK = 'Qx7Lm2Np9Rs4Tv6Wy8Za1Bc3De5Fg0HjKk';
  // Pad so the secret starts just before the raw cut (RAW_SCRUB_LIMIT).
  const at = (secret: string, before: number) =>
    'x '.repeat((RAW_SCRUB_LIMIT - before) / 2) + secret + ' tail';
  const cases: Record<string, [string, number, RegExp]> = {
    token: [TOK, 10, /Qx7Lm2Np9R/],
    pin: ['1234', 3, /123/],
    email: ['someone@example.test', 7, /someone/],
    survey: [`/survey/${TOK}`, 20, /\/survey\/Qx7/],
  };
  for (const [name, [secret, before, fragment]] of Object.entries(cases)) {
    it(`${name} split by the raw cut leaks no leading fragment (value, message, crumb)`, () => {
      const text = at(secret, before);
      expect(text.length).toBeGreaterThan(RAW_SCRUB_LIMIT);
      const out = scrubEvent({
        type: undefined,
        message: text,
        exception: { values: [{ value: text }] },
        breadcrumbs: [{ category: 'fetch', message: text }],
      })!;
      expect(JSON.stringify(out)).not.toMatch(fragment);
      expect(out.exception!.values![0]!.value!.endsWith('…[truncated]')).toBe(true);
    });
  }

  it('the larger raw limit stays linear (hostile shapes at RAW_SCRUB_LIMIT < 200 ms)', () => {
    for (const unit of ['a', '1', 'a@', 'Ab1-', '/a', 'a.', '-', 'x ', 'x%40', 'a%40b.c ']) {
      const t = performance.now();
      scrubText(unit.repeat(RAW_SCRUB_LIMIT / unit.length));
      expect(performance.now() - t).toBeLessThan(200);
    }
  });
});

describe('scrubBreadcrumb', () => {
  it('drops UI and console breadcrumbs at record time', () => {
    const click: SentryBreadcrumb = { category: 'ui.click', message: 'button[aria-label="7"]' };
    expect(scrubBreadcrumb(click)).toBeNull();
    expect(scrubBreadcrumb({ category: 'console', message: 'x' })).toBeNull();
  });
});

describe('createRateLimiter', () => {
  it('passes `max` per window, drops and counts the rest, reports the count on the next one', () => {
    let t = 0;
    const limit = createRateLimiter(10, 60_000, () => t);
    const ev = (): SentryErrorEvent => ({ type: undefined });
    for (let i = 0; i < 10; i++) expect(limit(ev())).not.toBeNull();
    for (let i = 0; i < 5; i++) expect(limit(ev())).toBeNull();
    t = 60_000;
    const next = limit(ev())!;
    expect(next.tags?.['dropped_by_limit']).toBe('5');
    expect(limit(ev())!.tags?.['dropped_by_limit']).toBeUndefined();
  });
});

describe('browserInitOptions', () => {
  it('is a no-op without a DSN (local/CI builds)', () => {
    expect(browserInitOptions(undefined)).toBeNull();
    expect(browserInitOptions('')).toBeNull();
  });

  it('errors-only, sampleRate 1, no default PII, scrub + cap wired', () => {
    const o = browserInitOptions(DSN)!;
    expect(o.dsn).toBe(DSN);
    expect(o.sampleRate).toBe(1);
    expect('tracesSampleRate' in o).toBe(false);
    expect(o.sendDefaultPii).toBe(false);
    expect(o.beforeBreadcrumb).toBe(scrubBreadcrumb);
    const send = o.beforeSend!;
    const hint = {};
    const first = send(syntheticEvent(), hint) as SentryErrorEvent;
    expect(JSON.stringify(first)).not.toContain(TOKEN);
    for (let i = 1; i < BROWSER_MAX_EVENTS_PER_MINUTE; i++)
      expect(send(syntheticEvent(), hint)).not.toBeNull();
    expect(send(syntheticEvent(), hint)).toBeNull();
  });
});

describe('glitchTipInitOptions (server) shares the scrub', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('uses the same scrub on the server path', () => {
    vi.stubEnv('GLITCHTIP_DSN', DSN);
    const o = glitchTipInitOptions()!;
    expect(o.beforeSend).toBe(scrubEvent);
    expect(o.beforeSendTransaction).toBe(dropTransaction);
    expect(o.sendDefaultPii).toBe(false);
  });
});

// ADR-0022 Amendment 4: `tracesSampleRate: 0` turned tracing ON (@sentry/core hasSpansEnabled is
// `tracesSampleRate != null`), so a request with a sampled `sentry-trace` header continued the trace
// and sent a transaction carrying URL, query and headers. No rate key at all, and every transaction dropped.
describe('no tracing in GlitchTip (a sampled incoming trace header sends nothing)', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('the SDK predicate itself: 0 is ON, an absent key is OFF', () => {
    expect(hasSpansEnabled({ tracesSampleRate: 0 })).toBe(true);
    expect(hasSpansEnabled({})).toBe(false);
  });

  it('browser and server options leave tracing off and drop every transaction', () => {
    vi.stubEnv('GLITCHTIP_DSN', DSN);
    for (const o of [browserInitOptions(DSN)!, glitchTipInitOptions()!]) {
      expect('tracesSampleRate' in o).toBe(false);
      expect('tracesSampler' in o).toBe(false);
      expect(hasSpansEnabled(o)).toBe(false);
      expect(o.beforeSendTransaction).toBe(dropTransaction);
      const tx = {
        type: 'transaction',
        transaction: '/api/x',
        request: {
          url: 'https://dr3-vision.svdp.us/api/x?pin=1234',
          headers: { 'sentry-trace': 'a-b-1' },
        },
      } as unknown as Parameters<typeof dropTransaction>[0];
      expect(dropTransaction(tx, {})).toBeNull();
    }
  });
});

describe('user.ip_address never leaves the app (ADR-0022 Am.3)', () => {
  it('a scheme URL is scrubbed anywhere in text, not only after a lead character', () => {
    const out = scrubText('foo=https://h/x?token=1 and ws://h/y?token=2');
    expect(out).not.toContain('token=');
    expect(out).not.toContain('?');
  });

  it('span data and descriptions are scrubbed on transactions', () => {
    const tx = {
      type: 'transaction',
      contexts: { trace: { data: { 'http.url': 'https://h/t?token=5' } } },
      spans: [
        {
          description: 'GET https://h/api?token=1',
          data: {
            'http.url': 'https://h/a?token=2',
            'url.full': 'https://h/b?token=3#f',
            note: 'see https://h/c?token=4',
          },
        },
      ],
    } as unknown as SentryTransactionEvent;
    const s = JSON.stringify(scrubTransaction(tx, {}));
    expect(s).not.toContain('token=');
    expect(s).not.toContain('?');
  });

  it('drops ip_address (literal or {{auto}}) and keeps only the opaque id', () => {
    for (const ip of ['203.0.113.7', '2001:db8::1', '{{auto}}']) {
      const ev = syntheticEvent();
      ev.user = { id: 'u-test-1', ip_address: ip };
      expect(scrubEvent(ev)!.user).toEqual({ id: 'u-test-1' });
    }
  });

  it('drops a user that carries only an IP', () => {
    const ev = syntheticEvent();
    ev.user = { ip_address: '{{auto}}' };
    expect(scrubEvent(ev)!.user).toBeUndefined();
  });

  it('transactions are dropped on the browser and server paths (Am.4), and the kept scrub still cleans one', () => {
    vi.stubEnv('GLITCHTIP_DSN', DSN);
    try {
      const tx = {
        type: 'transaction',
        transaction: `/survey/${TOKEN}`,
        user: { id: 'u-test-1', ip_address: '203.0.113.7' },
        request: { url: `https://dr3-vision.svdp.us/survey/${TOKEN}?pin=4821#x` },
      } as unknown as SentryTransactionEvent;
      for (const send of [
        browserInitOptions(DSN)!.beforeSendTransaction!,
        glitchTipInitOptions()!.beforeSendTransaction!,
      ]) {
        expect(send(structuredClone(tx), {})).toBeNull();
      }
      const out = scrubTransaction(structuredClone(tx), {}) as SentryTransactionEvent;
      const s = JSON.stringify(out);
      for (const leak of ['203.0.113.7', TOKEN, '4821', '?', '#x']) expect(s).not.toContain(leak);
      expect(out.user).toEqual({ id: 'u-test-1' });
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe('Graph mailbox in breadcrumb URLs (ADR-0022 Am.2, GlitchTip issue 12078)', () => {
  // Synthetic mailbox on a reserved domain; the real leak was an @svdp.us address.
  const MAILBOX = 'mailbox.synthetic@example.test';
  const GRAPH = 'https://graph.microsoft.com/v1.0/users/';
  const TAIL = "/mailFolders('inbox')/messages/delta";
  const SAFE = `${GRAPH}[redacted]${TAIL}`;

  it('redacts the mailbox in the exact Graph delta path, plain and percent-encoded', () => {
    expect(scrubUrl(`${GRAPH}${MAILBOX}${TAIL}`)).toBe(SAFE);
    expect(scrubUrl(`${GRAPH}${encodeURIComponent(MAILBOX)}${TAIL}?$deltatoken=AbC123xyz`)).toBe(
      SAFE,
    );
  });

  it('is applied by beforeBreadcrumb and by beforeSend (url, from, to)', () => {
    const crumb = scrubBreadcrumb({
      category: 'http',
      data: {
        method: 'GET',
        url: `${GRAPH}${MAILBOX}${TAIL}?%24deltatoken=x`,
        'http.query': '$deltatoken=x',
        status_code: 200,
      },
    })!;
    expect(crumb.data).toEqual({ method: 'GET', url: SAFE, status_code: 200 });

    const e: SentryErrorEvent = {
      type: undefined,
      breadcrumbs: [
        { category: 'http', data: { url: `${GRAPH}${encodeURIComponent(MAILBOX)}${TAIL}` } },
        { category: 'navigation', data: { from: `/u/${MAILBOX}`, to: '/x/123456' } },
      ],
    };
    const out = scrubEvent(e)!;
    expect(out.breadcrumbs![0]!.data).toEqual({ url: SAFE });
    expect(out.breadcrumbs![1]!.data).toEqual({ from: '/u/[redacted]', to: '/x/[redacted]' });
    expect(JSON.stringify(out)).not.toMatch(/synthetic|example\.test|%40/);
  });

  it('applies to request.url and the transaction name, and drops userinfo', () => {
    const e: SentryErrorEvent = {
      type: undefined,
      transaction: `GET /api/mail/${MAILBOX}/a1b2c3d4e5f6a7b8c9d0`,
      request: { url: `https://user:pw@h.test/v1.0/users/${MAILBOX}${TAIL}#frag` },
    };
    const out = scrubEvent(e)!;
    expect(out.transaction).toBe('GET /api/mail/[redacted]/[redacted]');
    expect(out.request?.url).toBe(`https://h.test/v1.0/users/[redacted]${TAIL}`);
    expect(JSON.stringify(out)).not.toMatch(/synthetic|pw@|frag/);
  });

  it('drops non-string url values and object-valued kept keys (fail-closed)', () => {
    const crumb = scrubBreadcrumb({
      category: 'http',
      data: { url: { href: MAILBOX }, method: { x: MAILBOX }, status_code: 500 },
    } as unknown as SentryBreadcrumb)!;
    expect(crumb.data).toEqual({ status_code: 500 });
  });

  it('masks a percent-encoded address in free text', () => {
    expect(scrubText(`failed for ${encodeURIComponent(MAILBOX)} today`)).toBe(
      'failed for [email] today',
    );
  });

  it('scrubUrl stays linear on hostile 100 KB paths', () => {
    for (const unit of ['/x%40', '/1', '/Ab1-', '%', '/a@b.c']) {
      const t = performance.now();
      scrubUrl(unit.repeat(Math.floor(100_000 / unit.length)));
      expect(performance.now() - t).toBeLessThan(200);
    }
  });

  it('percent-encoded rule stays linear (security scan 2026-11-30)', () => {
    for (const [input, budget] of [
      ['x%40'.repeat(8192), 50], // 32 KB worst case
      ['x%40'.repeat(25_600), 200], // 100 KB
    ] as const) {
      const t = performance.now();
      scrubText(input);
      expect(performance.now() - t).toBeLessThan(budget);
    }
  });
});
