// ADR-0146 — cron daemon error capture: event shape, scrubbing, wiring guards.
//
// The class this closes is "a cron that fails silently forever" (ADR-0092): before
// ADR-0146 a per-fire failure lived only in `docker logs`. These tests pin that
// (1) the event carries job/component/release/environment tags, (2) it goes
// through the app's own scrubEvent, including database messages that echo row
// values, (3) every compose cron service receives the DSN, and (4) every cron
// script actually calls the reporter.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { scrubEvent } from '@/lib/observability/sentry';
import {
  buildCronEvent,
  cronJobName,
  framesFromStack,
  parseHeartbeats,
  reportCronFailure,
  reportCronSuccess,
} from '../../scripts/cron-observability.mjs';

const ctx = { job: 'ap-poll', release: 'abc123', environment: 'production', dropped: 0 };
const EMAIL = 'jane.doe@example.org';
const NAME = 'Jane Q Doe';

/** A realistic Prisma client validation/constraint error: it echoes the argument object. */
function prismaInvocationError(): Error {
  const err = new Error(
    '\nInvalid `prisma.apVendor.create()` invocation in\n' +
      '/app/src/lib/ap/vendors.ts:88:31\n\n' +
      '  85 export async function addVendor(input) {\n' +
      '→ 88   return prisma.apVendor.create({\n' +
      `          data: { email: "${EMAIL}", contact_name: "${NAME}", phone: "541-555-0142" }\n` +
      '        })\n' +
      'Unique constraint failed on the fields: (`email`)',
  );
  err.name = 'PrismaClientKnownRequestError';
  return err;
}

describe('cron-observability event (ADR-0146)', () => {
  it('derives the job from the script name', () => {
    expect(cronJobName('/app/scripts/ap-poll-cron.mjs', {})).toBe('ap-poll');
    expect(cronJobName('/app/scripts/bonus-period-close.mjs', {})).toBe('bonus-period-close');
    expect(cronJobName('/app/scripts/x.mjs', { CRON_JOB: 'override' })).toBe('override');
  });

  it('tags job, component, kind, release and environment', () => {
    const ev = buildCronEvent(new Error('HTTP 500'), 'fire-failed', ctx, scrubEvent);
    expect(ev.tags).toMatchObject({ component: 'cron', job: 'ap-poll', kind: 'fire-failed' });
    expect(ev.release).toBe('abc123');
    expect(ev.environment).toBe('production');
    expect(ev.fingerprint).toEqual(['dr3-cron', 'ap-poll', 'fire-failed']);
    expect(ev.level).toBe('warning');
    expect(buildCronEvent(new Error('x'), 'fatal', ctx, scrubEvent).level).toBe('error');
  });

  it('sends no request, user, extra, contexts, breadcrumbs or frame vars', () => {
    const ev = buildCronEvent(new Error('boom'), 'fatal', ctx, scrubEvent);
    for (const k of ['request', 'user', 'extra', 'contexts', 'breadcrumbs'])
      expect(ev).not.toHaveProperty(k);
    for (const f of ev.exception.values[0].stacktrace.frames) expect(f).not.toHaveProperty('vars');
  });

  it('a Prisma invocation error never carries the row values', () => {
    const ev = buildCronEvent(prismaInvocationError(), 'fire-failed', ctx, scrubEvent);
    const wire = JSON.stringify(ev);
    expect(wire).not.toContain(EMAIL);
    expect(wire).not.toContain('jane.doe');
    expect(wire).not.toContain(NAME);
    expect(wire).not.toContain('555');
    const value = ev.exception.values[0].value;
    expect(value).toContain('prisma.apVendor.create()');
    expect(value).toContain('[arguments withheld]');
    expect(value).toContain('Unique constraint failed on the fields: (`email`)');
    expect(ev.exception.values[0].type).toBe('PrismaClientKnownRequestError');
  });

  it('a Postgres DETAIL / parameters tail never carries the row values', () => {
    const ev = buildCronEvent(
      new Error(
        `duplicate key value violates unique constraint "v_email" DETAIL: Key (contact_name)=(${NAME}) already exists.`,
      ),
      'fire-failed',
      ctx,
      scrubEvent,
    );
    expect(JSON.stringify(ev)).not.toContain(NAME);
    expect(ev.exception.values[0].value).toContain('[db detail withheld]');
    const ev2 = buildCronEvent(
      new Error(`query failed, parameters: ["${NAME}"]`),
      'fatal',
      ctx,
      scrubEvent,
    );
    expect(JSON.stringify(ev2)).not.toContain(NAME);
  });

  it('withholds internal-route response bodies, keeping the status', () => {
    const ev = buildCronEvent(
      new Error(`HTTP 500: {"error":"vendor ${NAME} has no remit address"}`),
      'fire-failed',
      ctx,
      scrubEvent,
    );
    expect(JSON.stringify(ev)).not.toContain(NAME);
    expect(ev.exception.values[0].value).toBe('HTTP 500 [response body withheld]');
  });

  it('fails closed without the scrubber: type only, no message', () => {
    const ev = buildCronEvent(new Error(`failed for ${EMAIL}`), 'fatal', ctx, null);
    expect(JSON.stringify(ev)).not.toContain(EMAIL);
    expect(ev.exception.values[0].value).toMatch(/withheld/);
  });

  it('parses stack frames without source or vars', () => {
    const frames = framesFromStack(
      'Error: x\n    at runFireOnce (/app/scripts/ap-poll-cron.mjs:44:11)\n    at node:internal/x:1:2',
    );
    expect(frames.at(-1)).toMatchObject({ function: 'runFireOnce', lineno: 44, in_app: true });
    expect(frames[0]?.in_app).toBe(false);
  });

  it('parses the heartbeat map and ignores junk', () => {
    const m = parseHeartbeats('ap-poll=0d6b7c4e-1111-4a2b-9c3d-123456789abc, junk, x=notauuid');
    expect([...m.keys()]).toEqual(['ap-poll']);
  });

  it('is a no-op without GLITCHTIP_DSN (tests never touch the network)', async () => {
    expect(await reportCronFailure(new Error('x'))).toBe(false);
    expect(await reportCronSuccess()).toBe(false);
  });
});

describe('cron capture wiring (ADR-0146)', () => {
  const compose = readFileSync(
    fileURLToPath(new URL('../../docker-compose.yml', import.meta.url)),
    'utf8',
  );
  const lines = compose.split('\n');
  const services: { name: string; script: string; block: string }[] = [];
  lines.forEach((l, i) => {
    const m = /^ {2}([a-z0-9-]+):$/.exec(l);
    if (!m) return;
    const rest = lines.slice(i + 1);
    const end = rest.findIndex((x) => /^ {2}\S/.test(x));
    const block = lines.slice(i, end === -1 ? undefined : i + 1 + end).join('\n');
    const cmd = /command: \['node', '(scripts\/[^']+)'\]/.exec(block);
    if (cmd && m[1] !== 'app') services.push({ name: m[1]!, script: cmd[1]!, block });
  });

  it('finds the cron services', () => {
    expect(services.length).toBeGreaterThanOrEqual(20);
  });

  it.each(services.map((s) => [s.name, s] as const))(
    '%s receives obs.env (GLITCHTIP_DSN)',
    (_n, s) => {
      expect(s.block).toMatch(/\.dr3-vision-secrets\/obs\.env/);
    },
  );

  it.each(services.map((s) => [s.name, s] as const))('%s script reports failures', (_n, s) => {
    const src = readFileSync(fileURLToPath(new URL(`../../${s.script}`, import.meta.url)), 'utf8');
    expect(src).toContain("from './cron-observability.mjs'");
    expect(src).toMatch(/reportCronFailure\(/);
  });
});
