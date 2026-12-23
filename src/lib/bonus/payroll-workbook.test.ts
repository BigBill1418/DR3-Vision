// ADR-0019.8 Am.2: the Excel file Payroll loads into Paycom. The rows go through
// the real loader and the real bonus math; the file is read back with exceljs.
import { describe, expect, it, vi } from 'vitest';
import ExcelJS from 'exceljs';

const decimal = (n: number) => ({ toNumber: () => n });
const day = (d: string) => new Date(`${d}T00:00:00Z`);

vi.mock('@/lib/prisma', () => ({
  prisma: {
    bonusPayPeriod: {
      findUniqueOrThrow: async () => ({
        id: 'p1',
        site_id: 's1',
        period_start: day('2026-12-22'),
        period_end: day('2027-01-03'),
        site: { code: 'woodland', name: 'DR3 Woodland' },
      }),
    },
    bonusDailyEntry: {
      findMany: async () => [
        entry('b', '2026-12-22', 60, 0),
        entry('a', '2026-12-22', 70, 10),
        entry('a', '2026-12-23', 60, 0),
        entry('c', '2026-12-23', 10, 0),
        entry('e', '2026-12-23', 60, 0),
        entry('f', '2026-12-23', 70, 0),
      ],
    },
    bonusEmployee: {
      findMany: async () => [
        { id: 'a', full_name: 'Test Alpha', employee_number: '0412' },
        { id: 'b', full_name: 'Test Beta', employee_number: null },
        { id: 'c', full_name: 'Test Gamma', employee_number: '5512' },
        // Has no counts, so sharing Gamma's code does not matter.
        { id: 'd', full_name: 'Test Nocounts', employee_number: '5512' },
        { id: 'e', full_name: 'Test Shared One', employee_number: '7001' },
        { id: 'f', full_name: 'Test Shared Two', employee_number: '7001' },
      ],
    },
  },
}));
vi.mock('@/lib/bonus/daily-entry', () => ({ loadRuleLookup: async () => () => RULE }));

const RULE = { threshold_low: 50, rate_low: 0.5, threshold_high: 74, rate_high: 0.25 };

function entry(id: string, d: string, count: number, saves: number) {
  return {
    bonus_employee_id: id,
    entry_date: day(d),
    mattress_count: decimal(count),
    saves: decimal(saves),
  };
}

import { buildPayrollWorkbook, loadPayrollRows } from '@/lib/bonus/payroll-workbook';
import { dailyBonusCentsFor } from '@/lib/bonus/paid-units';

describe('payroll workbook', () => {
  it('has code, name and amount for everyone with counts, and nothing else', async () => {
    const cents = (mattress_count: number, saves: number) =>
      dailyBonusCentsFor({ mattress_count, saves }, RULE);
    const alpha = cents(70, 10) + cents(60, 0);
    expect(alpha).toBeGreaterThan(0);

    const buffer = await buildPayrollWorkbook(await loadPayrollRows('p1'));
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as never);
    const sheet = workbook.worksheets[0]!;
    const rows = sheet.getSheetValues().slice(1) as unknown[][];

    expect(rows.map((r) => [r[1] ?? null, r[2], r[3]])).toEqual([
      ['Employee Code', 'Name', 'Amount'],
      ['0412', 'Test Alpha', alpha / 100],
      [null, 'Test Beta', cents(60, 0) / 100],
      ['5512', 'Test Gamma', 0],
      [null, 'Test Shared One', cents(60, 0) / 100],
      [null, 'Test Shared Two', cents(70, 0) / 100],
    ]);
  });
});
