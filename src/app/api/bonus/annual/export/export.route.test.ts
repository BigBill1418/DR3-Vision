// ADR-0019 §8 — Annual CSV export route: gate + download (T-118).
//
// Stands up the GET handler in-process with mocked auth + Prisma. Verifies:
//   - anonymous                              → 401
//   - operator                               → 403
//   - Eugene manager (Rick, primary=Eugene)  → 403
//   - Woodland manager (Janette)             → 200, CSV attachment with the right
//                                              columns + Content-Disposition

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Prisma } from '@prisma/client';

// T-330: mattress_count is Decimal(5,1) — Prisma returns a Decimal on read, so
// the mock store holds Decimals and the aggregates layer's `.toNumber()` works.
type Dec = Prisma.Decimal;
const toDec = (n: number): Dec => new Prisma.Decimal(n);

let mockSession: {
  user: {
    id: string;
    role: string;
    name?: string;
    email?: string;
    primary_site_id?: string | null;
  };
} | null = null;

vi.mock('@/lib/auth', () => ({ auth: vi.fn(async () => mockSession) }));

const WOODLAND = 'site-woodland';
const EUGENE = 'site-eugene';
const THIS_YEAR = new Date().getUTCFullYear();

interface MockMonth {
  id: string;
  site_id: string;
  period_year: number;
  period_start: Date;
  period_end: Date;
}
interface MockEmployee {
  id: string;
  site_id: string;
  full_name: string;
  previous_names: unknown;
  is_active: boolean;
}
interface MockEntry {
  bonus_employee_id: string;
  bonus_pay_period_id: string;
  mattress_count: Dec;
  /** ADR-0083 — NOT NULL DEFAULT 0 in the real column, so never optional here. */
  saves: Dec;
}

const monthStore = new Map<string, MockMonth>();
const empStore = new Map<string, MockEmployee>();
const entries: MockEntry[] = [];
// ADR-0032: reporting-only production adjustments (default empty; a test pushes rows).
interface MockAdjustment {
  site_id: string;
  entry_date: Date;
  units: number;
}
const adjustments: MockAdjustment[] = [];

function inList(where: Record<string, unknown>, key: string, value: string): boolean {
  if (!(key in where)) return true;
  const w = where[key] as unknown;
  if (typeof w === 'string') return value === w;
  if (w && typeof w === 'object' && 'in' in (w as Record<string, unknown>)) {
    return (w as { in: string[] }).in.includes(value);
  }
  return true;
}

vi.mock('@/lib/prisma', () => {
  const site = {
    // ADR-0019.2: answer both the id→code (manager primary-site mapping) and
    // code→row (effective-site resolution) lookups, for both sites.
    findUnique: vi.fn(async ({ where }: { where: { id?: string; code?: string } }) => {
      if (where.id === WOODLAND) return { code: 'woodland' };
      if (where.id === EUGENE) return { code: 'eugene' };
      if (where.code === 'woodland') return { id: WOODLAND, code: 'woodland', name: 'Woodland' };
      if (where.code === 'eugene') return { id: EUGENE, code: 'eugene', name: 'Eugene' };
      return null;
    }),
  };
  const bonusPayPeriod = {
    findMany: vi.fn(async ({ where = {} }: { where?: Record<string, unknown> } = {}) => {
      return [...monthStore.values()]
        .filter((m) => !('site_id' in where) || m.site_id === where['site_id'])
        .filter((m) => !('period_year' in where) || m.period_year === where['period_year'])
        .filter((m) => {
          if (!('period_start' in where)) return true;
          const range = where['period_start'] as { gte?: Date; lt?: Date };
          if (range.gte && m.period_start.getTime() < range.gte.getTime()) return false;
          if (range.lt && m.period_start.getTime() >= range.lt.getTime()) return false;
          return true;
        })
        .sort((a, b) => a.period_start.getTime() - b.period_start.getTime())
        .map((m) => ({ ...m }));
    }),
  };
  const bonusEmployee = {
    findMany: vi.fn(async ({ where = {} }: { where?: Record<string, unknown> } = {}) => {
      return [...empStore.values()]
        .filter((e) => inList(where, 'id', e.id))
        .filter((e) => !('site_id' in where) || e.site_id === where['site_id'])
        .map((e) => ({ ...e }));
    }),
  };
  const bonusDailyEntry = {
    findMany: vi.fn(async ({ where = {} }: { where?: Record<string, unknown> } = {}) => {
      return (
        entries
          .filter((e) => inList(where, 'bonus_pay_period_id', e.bonus_pay_period_id))
          // ADR-0019.6 — entries carry the day they are priced by.
          .map((e) => ({ entry_date: new Date(Date.UTC(2026, 5, 2)), ...e }))
      );
    }),
  };
  const processorBonusRule = {
    findFirst: vi.fn(async () => ({
      id: 'rule-wo',
      site_id: WOODLAND,
      threshold_low: 50,
      rate_low: { toString: () => '0.5000' },
      threshold_high: 74,
      rate_high: { toString: () => '0.2500' },
      effective_date: new Date(Date.UTC(2000, 0, 1)),
      end_date: null,
    })),
  };
  // ADR-0019.6 — the rule-book read returns the same single open-ended row.
  Object.assign(processorBonusRule, {
    findMany: vi.fn(async () => [await processorBonusRule.findFirst()]),
  });
  const bonusReportingAdjustment = {
    findMany: vi.fn(async ({ where = {} }: { where?: Record<string, unknown> } = {}) => {
      const ed = where['entry_date'] as { gte?: Date; lt?: Date } | undefined;
      return adjustments
        .filter((a) => {
          if (where['site_id'] && a.site_id !== where['site_id']) return false;
          if (ed?.gte && a.entry_date.getTime() < ed.gte.getTime()) return false;
          if (ed?.lt && a.entry_date.getTime() >= ed.lt.getTime()) return false;
          return true;
        })
        .map((a) => ({ units: a.units }));
    }),
  };
  return {
    prisma: {
      site,
      bonusPayPeriod,
      bonusEmployee,
      bonusDailyEntry,
      processorBonusRule,
      bonusReportingAdjustment,
    },
  };
});

import { renderToStaticMarkup } from 'react-dom/server';
import { GET } from '@/app/api/bonus/annual/export/route';
import BonusAnnualPage from '@/app/bonus/annual/page';

function req(year = THIS_YEAR): Request {
  return new Request(`https://x/api/bonus/annual/export?year=${year}`);
}

beforeEach(() => {
  mockSession = null;
  monthStore.clear();
  empStore.clear();
  entries.length = 0;
  adjustments.length = 0;
});

function seed(): void {
  const may: MockMonth = {
    id: 'm-may',
    site_id: WOODLAND,
    period_year: THIS_YEAR,
    period_start: new Date(Date.UTC(THIS_YEAR, 4, 1)),
    period_end: new Date(Date.UTC(THIS_YEAR, 5, 14)),
  };
  monthStore.set(may.id, may);
  empStore.set('emp-amy', {
    id: 'emp-amy',
    site_id: WOODLAND,
    full_name: 'Amy',
    previous_names: null,
    is_active: true,
  });
  entries.push({
    bonus_employee_id: 'emp-amy',
    bonus_pay_period_id: 'm-may',
    mattress_count: toDec(60),
    saves: toDec(0),
  });
}

describe('GET /api/bonus/annual/export', () => {
  it('401 for anonymous', async () => {
    const res = await GET(req());
    expect(res.status).toBe(401);
  });

  it('403 for operator', async () => {
    mockSession = { user: { id: 'u-op', role: 'operator' } };
    const res = await GET(req());
    expect(res.status).toBe(403);
  });

  it('403 for Rick (Eugene mgr) requesting Woodland — site isolation', async () => {
    // ADR-0019.2: Rick has Eugene bonus access but not Woodland; ?site=woodland
    // is denied at the gate.
    mockSession = { user: { id: 'u-rick', role: 'manager', primary_site_id: EUGENE } };
    const res = await GET(
      new Request(`https://x/api/bonus/annual/export?year=${THIS_YEAR}&site=woodland`),
    );
    expect(res.status).toBe(403);
  });

  it('200 CSV for Rick on his own Eugene site (?site=eugene)', async () => {
    seed();
    mockSession = { user: { id: 'u-rick', role: 'manager', primary_site_id: EUGENE } };
    const res = await GET(
      new Request(`https://x/api/bonus/annual/export?year=${THIS_YEAR}&site=eugene`),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toBe(
      `attachment; filename="bonus-eugene-annual-${THIS_YEAR}.csv"`,
    );
  });

  it('200 CSV attachment for the Woodland manager', async () => {
    seed();
    mockSession = { user: { id: 'u-jan', role: 'manager', primary_site_id: WOODLAND } };
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/csv');
    expect(res.headers.get('content-disposition')).toBe(
      `attachment; filename="bonus-woodland-annual-${THIS_YEAR}.csv"`,
    );
    const body = await res.text();
    const lines = body.trim().split('\n');
    expect(lines[0]).toBe(
      'employee,previously_known_as,active,total_mattresses,days_qualified,total_bonus_usd',
    );
    // Amy keyed 60 mattresses → bonus = (60-50)*50 = 500 cents = $5.00.
    expect(lines[1]).toBe('Amy,,yes,60,1,5.00');
  });

  it('appends the ADR-0032 production-only adjustment row, bonus column untouched', async () => {
    seed();
    // A net +1807 reporting-only adjustment in-year for Woodland.
    adjustments.push({
      site_id: WOODLAND,
      entry_date: new Date(Date.UTC(THIS_YEAR, 5, 4)),
      units: 1807,
    });
    mockSession = { user: { id: 'u-jan', role: 'manager', primary_site_id: WOODLAND } };
    const res = await GET(req());
    expect(res.status).toBe(200);
    const lines = (await res.text()).trim().split('\n');
    // Employee bonus rows are unchanged …
    expect(lines[1]).toBe('Amy,,yes,60,1,5.00');
    // … and a single production-only provenance row carries the units with $0.00 bonus.
    expect(lines[lines.length - 1]).toBe(
      '"Reporting adjustment (ADR-0032, production-only)",,—,1807,0,0.00',
    );
  });

  it('agrees with the annual page, by payroll year (ADR-0019.8)', async () => {
    seed();
    const lastYear = THIS_YEAR - 1;
    // Period 1 of this payroll year, starting last December.
    monthStore.set('m-p1', {
      id: 'm-p1',
      site_id: WOODLAND,
      period_year: THIS_YEAR,
      period_start: new Date(Date.UTC(lastYear, 11, 23)),
      period_end: new Date(Date.UTC(THIS_YEAR, 0, 5)),
    });
    entries.push({
      bonus_employee_id: 'emp-amy',
      bonus_pay_period_id: 'm-p1',
      mattress_count: toDec(70),
      saves: toDec(0),
    });
    adjustments.push({
      site_id: WOODLAND,
      entry_date: new Date(Date.UTC(lastYear, 11, 24)),
      units: 5,
    });
    mockSession = { user: { id: 'u-jan', role: 'manager', primary_site_id: WOODLAND } };

    const page = async (year: number) =>
      renderToStaticMarkup(
        await BonusAnnualPage({ searchParams: Promise.resolve({ year: String(year) }) }),
      );
    // 60 + 70 mattresses + 5 adjustment units; $5.00 + $10.00.
    const csv = (await (await GET(req())).text()).trim().split('\n');
    expect(csv[1]).toBe('Amy,,yes,130,2,15.00');
    expect(csv[2]).toContain(',5,0,0.00');
    const html = await page(THIS_YEAR);
    expect(html).toContain('>$15.00<');
    expect(html).toContain('>135<');

    // Nothing of period 1 is left in the previous year, on either surface.
    expect((await (await GET(req(lastYear))).text()).trim().split('\n')).toHaveLength(1);
    expect(await page(lastYear)).toContain(`No bonus entries recorded for ${lastYear}`);
  });
});
