// ADR-0019.8: the 2027 pay-period migration against a REAL Postgres.
//
//   1. Clean replay (no Woodland/Eugene site yet) inserts nothing.
//   2. On a production-shaped database it adds 26 draft periods per site, one
//      audit row each, matching the seed CSV exactly, and touches no other period.
//   3. A second run changes nothing, including after a period has left `draft`.
//      This is the production case: the rows were loaded before the deploy.
//   4. A 2027 period already present on other dates, or an overlapping window,
//      aborts the whole migration.
//   5. 2026-12-22 (the first day of the outage) resolves at both sites.
//
// Runs in the ADR-0078 real-database lane (`db.test.ts` path filter). audit_log
// rows are left in place (append-only, hard rule #6).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Papa from 'papaparse';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';

const REAL_DB = process.env['DR3_TEST_DATABASE_URL'];
if (REAL_DB && process.env['DATABASE_URL'] !== REAL_DB) {
  throw new Error('pay-periods-2027.db.test.ts requires DATABASE_URL === DR3_TEST_DATABASE_URL');
}

const ROOT = join(__dirname, '..', '..', '..');
const MIGRATION = readFileSync(
  join(ROOT, 'prisma/migrations/20260872_adr0019_8_pay_periods_2027/migration.sql'),
  'utf8',
);
const P8_PAY_DATE = readFileSync(
  join(ROOT, 'prisma/migrations/20260873_adr0019_8_am2_p8_pay_date/migration.sql'),
  'utf8',
);
const CSV = Papa.parse<Record<string, string>>(
  readFileSync(join(ROOT, 'prisma/seed/bonus_pay_periods_2027.csv'), 'utf8'),
  { header: true, skipEmptyLines: true },
).data;

const SITE_FIELDS = {
  mrc_program_code: 'MRC-TEST',
  customer_service_open: '08:00',
  customer_service_close: '16:00',
  recycling_rate_target_pct: 75,
  records_retention_years: 4,
  inbound_processing_deadline_days: 45,
  mymrc_inbound_submission_business_days: 3,
  mymrc_processed_submission_business_days: 1,
  dock_sla_minutes: 60,
  reconciliation_target_pct: 97,
  billing_cadence: 'end_of_month_only' as const,
};
const SITES = [
  { code: 'woodland', jurisdiction: 'california' as const },
  { code: 'eugene', jurisdiction: 'oregon' as const },
];
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);

/* eslint-disable @typescript-eslint/no-explicit-any */
let db: any;
const created: string[] = [];
const siteIds = new Map<string, string>();
const ids = () => [...siteIds.values()];

const periods = (year?: number) =>
  db.bonusPayPeriod.findMany({
    where: { site_id: { in: ids() }, ...(year ? { period_year: year } : {}) },
    orderBy: [{ site_id: 'asc' }, { period_start: 'asc' }],
  });
const auditsFor = (rowIds: string[]) =>
  db.auditLog.findMany({
    where: { table_name: 'bonus_pay_periods', row_id: { in: rowIds } },
  });
const auditTotal = () => db.auditLog.count({ where: { actor_label: 'migration:adr-0019.8' } });

describe.skipIf(!REAL_DB)('ADR-0019.8 migration on a real database', () => {
  beforeEach(async () => {
    if (!db) {
      const { PrismaClient } = await import('@prisma/client');
      db = new PrismaClient({ datasources: { db: { url: REAL_DB! } } }) as PrismaClient;
      for (const s of SITES) {
        const existing = await db.site.findUnique({ where: { code: s.code } });
        const row =
          existing ??
          (await db.site.create({ data: { ...SITE_FIELDS, ...s, name: `ADR-0019.8 ${s.code}` } }));
        if (!existing) created.push(row.id);
        siteIds.set(s.code, row.id);
      }
    }
    await db.bonusPayPeriod.deleteMany({ where: { site_id: { in: ids() } } });
    // The last 2026 period, as production had it when the calendar ran out.
    for (const site_id of ids()) {
      await db.bonusPayPeriod.create({
        data: {
          site_id,
          period_number: 26,
          period_year: 2026,
          period_start: day('2026-12-08'),
          period_end: day('2026-12-21'),
          pay_date: day('2026-12-25'),
        },
      });
    }
  });

  afterAll(async () => {
    if (!db) return;
    await db.bonusPayPeriod.deleteMany({ where: { site_id: { in: ids() } } });
    if (created.length) await db.site.deleteMany({ where: { id: { in: created } } });
    await db.$disconnect();
  });

  it('is a no-op on a clean replay, where the two sites do not exist yet', async () => {
    const rollback = new Error('rollback');
    let seen: { periods: number; audits: number } | undefined;
    const auditsBefore = await auditTotal();
    await expect(
      db.$transaction(async (tx: any) => {
        for (const s of SITES) {
          await tx.site.update({
            where: { id: siteIds.get(s.code) },
            data: { code: `absent-${s.code}` },
          });
        }
        await tx.$executeRawUnsafe(MIGRATION);
        seen = {
          periods: await tx.bonusPayPeriod.count({ where: { period_year: 2027 } }),
          audits: await tx.auditLog.count({ where: { actor_label: 'migration:adr-0019.8' } }),
        };
        throw rollback;
      }),
    ).rejects.toBe(rollback);
    expect(seen).toEqual({ periods: 0, audits: auditsBefore });
  });

  it('adds the 26 published periods per site, audited, leaving 2026 untouched', async () => {
    const before2026 = await periods(2026);
    await db.$executeRawUnsafe(MIGRATION);
    await db.$executeRawUnsafe(P8_PAY_DATE);

    expect(await periods(2026)).toEqual(before2026);
    const rows = await periods(2027);
    expect(rows).toHaveLength(52);
    expect(rows.every((r: any) => r.state === 'draft')).toBe(true);

    // The seed CSV and the two migrations must describe the same calendar.
    const codeOf = new Map([...siteIds].map(([code, id]) => [id, code]));
    const key = (r: any) =>
      [
        codeOf.get(r.site_id),
        r.period_number,
        iso(r.period_start),
        iso(r.period_end),
        iso(r.pay_date),
      ].join('|');
    const csvKey = (r: Record<string, string>) =>
      [r['site_code'], r['period_number'], r['period_start'], r['period_end'], r['pay_date']].join(
        '|',
      );
    expect(rows.map(key).sort()).toEqual(CSV.map(csvKey).sort());

    const audits = await auditsFor(rows.map((r: any) => r.id));
    const inserts = audits.filter((a: any) => a.actor_label === 'migration:adr-0019.8');
    expect(inserts).toHaveLength(52);
    expect(inserts.every((a: any) => a.action === 'insert' && a.after)).toBe(true);
  });

  it('Am.2 moves only the period 8 pay date to Friday 2027-04-16, audited, once', async () => {
    await db.$executeRawUnsafe(MIGRATION);
    const before = await periods();
    await db.$executeRawUnsafe(P8_PAY_DATE);
    await db.$executeRawUnsafe(P8_PAY_DATE);

    const strip = (r: any) => ({ ...r, updated_at: null, pay_date: null });
    const after = await periods();
    expect(after.map(strip)).toEqual(before.map(strip));
    const changed = after.filter(
      (r: any, i: number) => iso(r.pay_date) !== iso(before[i].pay_date),
    );
    expect(changed.map((r: any) => [r.period_year, r.period_number, iso(r.pay_date)])).toEqual([
      [2027, 8, '2027-04-16'],
      [2027, 8, '2027-04-16'],
    ]);
    const audits = (await auditsFor(changed.map((r: any) => r.id))).filter(
      (a: any) => a.actor_label === 'migration:adr-0019.8-am2',
    );
    expect(audits).toHaveLength(2);
  });

  it('changes nothing on a second run, even once a period has left draft', async () => {
    await db.$executeRawUnsafe(MIGRATION);
    await db.bonusPayPeriod.updateMany({
      where: { site_id: { in: ids() }, period_year: 2027, period_number: 1 },
      data: { state: 'pending_signatures' },
    });
    const rows = await periods();
    const audits = await auditTotal();
    await db.$executeRawUnsafe(MIGRATION);
    expect(await periods()).toEqual(rows);
    expect(await auditTotal()).toBe(audits);
  });

  it('aborts, writing nothing, when a 2027 period already exists on other dates', async () => {
    await db.bonusPayPeriod.create({
      data: {
        site_id: siteIds.get('eugene'),
        period_number: 1,
        period_year: 2027,
        period_start: day('2026-12-22'),
        period_end: day('2027-01-04'),
        pay_date: day('2027-01-08'),
      },
    });
    const before = await periods();
    await expect(db.$executeRawUnsafe(MIGRATION)).rejects.toThrow(
      /missing or on other dates: eugene P1/,
    );
    expect(await periods()).toEqual(before);
  });

  it('aborts, writing nothing, when an existing period overlaps the new calendar', async () => {
    await db.bonusPayPeriod.updateMany({
      where: { site_id: siteIds.get('woodland'), period_year: 2026 },
      data: { period_end: day('2026-12-22') },
    });
    const before = await periods();
    await expect(db.$executeRawUnsafe(MIGRATION)).rejects.toThrow(/overlapping.*woodland/);
    expect(await periods()).toEqual(before);
  });

  it('resolves 2026-12-22 to period 1 of 2027 at both sites', async () => {
    const { resolveOpenPayPeriod } = await import('@/lib/bonus/state-machine');
    for (const id of ids()) {
      expect(await resolveOpenPayPeriod(db, id, day('2026-12-22'))).toBeNull();
    }
    await db.$executeRawUnsafe(MIGRATION);
    for (const id of ids()) {
      const at = async (d: string) => {
        const p: any = await resolveOpenPayPeriod(db, id, day(d));
        return p && [p.period_year, p.period_number];
      };
      expect(await at('2026-12-21')).toEqual([2026, 26]);
      expect(await at('2026-12-22')).toEqual([2027, 1]);
      expect(await at('2027-01-03')).toEqual([2027, 1]);
      expect(await at('2027-01-04')).toEqual([2027, 2]);
      expect(await at('2027-12-19')).toEqual([2027, 26]);
    }
  });
});
