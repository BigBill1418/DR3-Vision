import { describe, expect, it } from 'vitest';
import { payPeriodRange, payrollReportFilename, payrollReportLabel } from './period-label';

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
// Both periods start in December 2026: the old "2026-12" name was the same for each.
const P26 = {
  period_number: 26,
  period_year: 2026,
  period_start: day('2026-12-08'),
  period_end: day('2026-12-21'),
};
const P1 = {
  period_number: 1,
  period_year: 2027,
  period_start: day('2026-12-22'),
  period_end: day('2027-01-03'),
};

describe('payroll report naming (ADR-0019.8)', () => {
  it('names the period by number, payroll year and dates', () => {
    expect(payrollReportLabel(P1)).toBe('Period 1, 2027 (Dec 22, 2026 – Jan 3, 2027)');
    expect(payrollReportLabel(P26)).toBe('Period 26, 2026 (Dec 8–21, 2026)');
    expect(payrollReportFilename(P1)).toBe('bonus-2027-period-01-2026-12-22-to-2027-01-03.pdf');
    expect(payrollReportFilename(P26)).toBe('bonus-2026-period-26-2026-12-08-to-2026-12-21.pdf');
  });

  it('gives two periods starting in the same month different range labels', () => {
    expect(payPeriodRange(P26.period_start, P26.period_end)).not.toBe(
      payPeriodRange(P1.period_start, P1.period_end),
    );
  });
});
