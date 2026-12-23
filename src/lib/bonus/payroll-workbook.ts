// ADR-0019.8 Amendment 2: the Excel file Payroll loads into Paycom.
//
// Three columns, asked for by Payroll on 2026-12-23: employee code, name, amount.
// One row per person on the signed PDF, from the same `assemblePdfRows` math, so
// the two attachments cannot disagree about who is paid or how much.

import { prisma } from '@/lib/prisma';
import { loadRuleLookup } from '@/lib/bonus/daily-entry';
import { assemblePdfRows } from '@/lib/bonus/pdf-data';

export interface PayrollRow {
  /** Null when Vision holds no code, or two people here share it. Never guessed. */
  employeeCode: string | null;
  name: string;
  amountCents: number;
}

export async function loadPayrollRows(monthId: string): Promise<PayrollRow[]> {
  const month = await prisma.bonusPayPeriod.findUniqueOrThrow({
    where: { id: monthId },
    include: { site: { select: { code: true, name: true } } },
  });
  const [entries, employees, ruleFor] = await Promise.all([
    prisma.bonusDailyEntry.findMany({
      where: { bonus_pay_period_id: monthId },
      select: { bonus_employee_id: true, entry_date: true, mattress_count: true, saves: true },
    }),
    // Soft-deleted people included: someone who left mid-period is still paid.
    prisma.bonusEmployee.findMany({
      where: { site_id: month.site_id },
      select: { id: true, full_name: true, employee_number: true },
    }),
    loadRuleLookup(month.site_id),
  ]);

  const codeById = new Map(employees.map((e) => [e.id, e.employee_number?.trim() || null]));
  const rows = assemblePdfRows({
    month,
    site: month.site,
    employees,
    entries: entries.map((e) => ({
      ...e,
      mattress_count: e.mattress_count.toNumber(),
      saves: e.saves.toNumber(),
    })),
    ruleFor,
  }).rows;

  // A shared code would pay one person's bonus to the other, so neither row keeps it.
  const uses = new Map<string, number>();
  for (const r of rows) {
    const code = codeById.get(r.employeeId);
    if (code) uses.set(code, (uses.get(code) ?? 0) + 1);
  }
  return rows.map((r) => {
    const code = codeById.get(r.employeeId);
    return {
      employeeCode: code && uses.get(code) === 1 ? code : null,
      name: r.name,
      amountCents: r.totalBonusCents,
    };
  });
}

export async function buildPayrollWorkbook(rows: PayrollRow[]): Promise<Buffer> {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Bonus');
  sheet.columns = [
    // Text, so a code with a leading zero keeps it.
    { header: 'Employee Code', key: 'code', width: 16, style: { numFmt: '@' } },
    { header: 'Name', key: 'name', width: 32 },
    { header: 'Amount', key: 'amount', width: 12, style: { numFmt: '0.00' } },
  ];
  for (const r of rows) {
    sheet.addRow({ code: r.employeeCode, name: r.name, amount: r.amountCents / 100 });
  }
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
