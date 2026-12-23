// P0-3 / P0-1 / P0-2 — payroll-delivery guard + loud-failure tests (ADR-0033).
//
// Drives the REAL `triggerPayrollDelivery` (a fire-and-forget background IIFE)
// with every external boundary mocked, mirroring the e2e suite's convention:
//   - @/lib/bonus/pdf            → generateBonusPdf (controllable: succeed/throw)
//   - @/lib/bonus/reconcile-fetch → the P0-1/P0-2 gates (controllable pass/block)
//   - @/lib/m365-mail            → sendPayrollPdf captured
//   - @/lib/ntfy                 → publishNtfy captured (assert P0-3 pages)
//   - @/lib/prisma               → in-memory month lookup
//   - @aws-sdk/client-s3         → R2 GetObject stubbed
// We `await vi.waitFor(...)` for the background work to settle.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { PayrollRow } from '@/lib/bonus/payroll-workbook';

// ── pdf double ──────────────────────────────────────────────────
const generateBonusPdf = vi.fn<(id: string) => Promise<{ storageKey: string }>>();
vi.mock('@/lib/bonus/pdf', () => ({
  generateBonusPdf: (id: string) => generateBonusPdf(id),
  PayoutReconciliationError: class PayoutReconciliationError extends Error {
    constructor(monthId: string) {
      super(`reconcile refused ${monthId}`);
      this.name = 'PayoutReconciliationError';
    }
  },
}));

// ── reconcile-fetch gates (P0-1/P0-2) — controllable ────────────
const assertPayoutReconciles = vi.fn<(monthId: string) => Promise<Record<string, unknown>>>(
  async (monthId: string) => ({
    pass: true,
    verdict: { ok: true, reconciled: true },
    period: { monthId, state: 'signed', lockedTotalCents: 100, recomputedTotalCents: 100 },
  }),
);
const assertNotSuspectedWrongZero = vi.fn<
  (monthId: string, prefetched?: unknown) => Promise<Record<string, unknown>>
>(async (monthId: string) => ({
  pass: true,
  period: { monthId, state: 'signed', lockedTotalCents: 100, recomputedTotalCents: 100 },
}));
vi.mock('@/lib/bonus/reconcile-fetch', () => ({
  assertPayoutReconciles: (id: string) => assertPayoutReconciles(id),
  assertNotSuspectedWrongZero: (id: string, p?: unknown) => assertNotSuspectedWrongZero(id, p),
}));

// ── Excel rows (ADR-0019.8 Am.2): rows controllable, the workbook build is real ──
const loadPayrollRows = vi.fn<(id: string) => Promise<PayrollRow[]>>();
vi.mock('@/lib/bonus/payroll-workbook', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/bonus/payroll-workbook')>()),
  loadPayrollRows: (id: string) => loadPayrollRows(id),
}));

// ── m365 double ─────────────────────────────────────────────────
const sendPayrollPdf = vi.fn<(a: unknown) => Promise<{ delivered: boolean; disabled: boolean }>>(
  async () => ({ delivered: false, disabled: true }),
);
vi.mock('@/lib/m365-mail', () => ({ sendPayrollPdf: (a: unknown) => sendPayrollPdf(a) }));

// ── ntfy double (assert P0-3 pages) ─────────────────────────────
const publishNtfy = vi.fn<
  (a: Record<string, unknown>) => Promise<{ ok: boolean; outcome: 'sent' }>
>(async () => ({ ok: true, outcome: 'sent' as const }));
vi.mock('@/lib/ntfy', () => ({ publishNtfy: (a: Record<string, unknown>) => publishNtfy(a) }));

// ── state-machine double (markPaid path) ────────────────────────
vi.mock('@/lib/bonus/state-machine', () => ({
  transitionMonth: vi.fn(async () => undefined),
  TransitionError: class TransitionError extends Error {
    from = 'signed';
  },
}));

// ── prisma double ───────────────────────────────────────────────
interface MonthRow {
  id: string;
  pdf_storage_key: string | null;
  period_number: number;
  period_year: number;
  period_start: Date;
  period_end: Date;
  amended_from_period_id: string | null;
  amended_at: Date | null;
  site: { name: string };
}
let monthRow: MonthRow | null = null;
// ADR-0117 — how many rows the delivery-attempt CAS matches. `1` is the normal
// case (this run won the claim). Set to `0` to model "another run already
// claimed it", which must stop the send dead.
let claimCount = 1;
vi.mock('@/lib/prisma', () => ({
  prisma: {
    bonusPayPeriod: {
      findUnique: vi.fn(async () => monthRow),
      updateMany: vi.fn(async () => ({ count: claimCount })),
    },
  },
}));

// ── R2 fetch stub ───────────────────────────────────────────────
vi.mock('@aws-sdk/client-s3', () => ({
  S3Client: class {
    send = async () => ({
      Body: { transformToByteArray: async () => new Uint8Array([1, 2, 3]) },
    });
  },
  GetObjectCommand: class {
    constructor(public input: unknown) {}
  },
}));

import { triggerPayrollDelivery } from '@/lib/bonus/payroll-delivery';
import { log } from '@/lib/observability/logger';

const SETTLE = { timeout: 10_000 };
vi.setConfig({ testTimeout: 20_000 });

const logSpies = [vi.spyOn(log, 'error'), vi.spyOn(log, 'warn')];

/**
 * Wait until this test's detached delivery has ENDED. Every path ends in a send or
 * a log line. A fixed sleep let a slow run outlive its test, so its unused
 * `mockResolvedValueOnce` answer was taken by the next test's run.
 */
async function deliveryEnded(): Promise<void> {
  await vi.waitFor(() => {
    const ends = [sendPayrollPdf, ...logSpies].reduce((n, m) => n + m.mock.calls.length, 0);
    expect(ends).toBeGreaterThan(0);
  }, SETTLE);
  await new Promise((r) => setTimeout(r, 20));
}

function aMonth(over: Partial<MonthRow> = {}): MonthRow {
  return {
    id: 'm1',
    pdf_storage_key: 'pdfs/bonus/WOOD/2026-06/abcd1234.pdf',
    period_number: 13,
    period_year: 2026,
    period_start: new Date('2026-06-09'),
    period_end: new Date('2026-06-22'),
    amended_from_period_id: null,
    amended_at: null,
    site: { name: 'DR3 Woodland' },
    ...over,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  monthRow = aMonth();
  claimCount = 1;
  process.env['R2_ACCOUNT_ID'] = 'acct';
  process.env['R2_ACCESS_KEY_ID'] = 'ak';
  process.env['R2_SECRET_ACCESS_KEY'] = 'sk';
  process.env['R2_BUCKET'] = 'bucket';
  generateBonusPdf.mockResolvedValue({ storageKey: 'k' });
  loadPayrollRows.mockResolvedValue([{ employeeCode: '0412', name: 'Test One', amountCents: 100 }]);
  assertPayoutReconciles.mockResolvedValue({
    pass: true,
    verdict: { ok: true, reconciled: true },
    period: { monthId: 'm1', state: 'signed', lockedTotalCents: 100, recomputedTotalCents: 100 },
  });
  assertNotSuspectedWrongZero.mockResolvedValue({
    pass: true,
    period: { monthId: 'm1', state: 'signed', lockedTotalCents: 100, recomputedTotalCents: 100 },
  });
});

describe('triggerPayrollDelivery — happy path', () => {
  it('reconciles, passes the zero-guard, then mails', async () => {
    triggerPayrollDelivery('m1');
    await vi.waitFor(() => expect(sendPayrollPdf).toHaveBeenCalled(), SETTLE);
    expect(assertPayoutReconciles).toHaveBeenCalledWith('m1');
    expect(assertNotSuspectedWrongZero).toHaveBeenCalled();
    expect(publishNtfy).not.toHaveBeenCalled();
  });

  // ADR-0019.8: 2027 period 1 starts 2026-12-22, so a start-month name made it
  // identical to 2026 period 26 in payroll's mailbox.
  it('names the period by number, payroll year and dates', async () => {
    monthRow = aMonth({
      period_number: 1,
      period_year: 2027,
      period_start: new Date('2026-12-22'),
      period_end: new Date('2027-01-03'),
    });
    triggerPayrollDelivery('m1');
    await vi.waitFor(() => expect(sendPayrollPdf).toHaveBeenCalled(), SETTLE);
    const label = 'Period 1, 2027 (Dec 22, 2026 – Jan 3, 2027)';
    expect(sendPayrollPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        filename: 'bonus-2027-period-01-2026-12-22-to-2027-01-03.pdf',
        subject: `Woodland processor bonus — ${label}`,
        htmlBody: `<p>The Woodland processor bonus for ${label} is attached: an Excel file for Paycom and the signed report (PDF).</p>`,
        workbook: {
          filename: 'bonus-2027-period-01-2026-12-22-to-2027-01-03.xlsx',
          buffer: expect.any(Buffer),
        },
      }),
    );
  });
});

describe('triggerPayrollDelivery: Excel file (ADR-0019.8 Am.2)', () => {
  const sent = () => sendPayrollPdf.mock.calls[0]![0] as { htmlBody: string; workbook?: unknown };

  it('names anyone without an employee code in the email, and still sends', async () => {
    loadPayrollRows.mockResolvedValue([
      { employeeCode: '0412', name: 'Test One', amountCents: 60 },
      { employeeCode: null, name: 'Test <Two>', amountCents: 40 },
    ]);
    triggerPayrollDelivery('m1');
    await vi.waitFor(() => expect(sendPayrollPdf).toHaveBeenCalled(), SETTLE);
    expect(sent().htmlBody).toContain('left blank in the Excel file: Test &lt;Two&gt;.');
    expect(sent().workbook).toBeDefined();
    expect(publishNtfy).not.toHaveBeenCalled();
  });

  it('marks a corrected report as a replacement, in the email and both file names', async () => {
    monthRow = aMonth({ amended_from_period_id: 'm1' });
    triggerPayrollDelivery('m1');
    await vi.waitFor(() => expect(sendPayrollPdf).toHaveBeenCalled(), SETTLE);
    const name = 'bonus-2026-period-13-2026-06-09-to-2026-06-22-CORRECTED';
    expect(sendPayrollPdf.mock.calls[0]![0]).toMatchObject({
      filename: `${name}.pdf`,
      workbook: { filename: `${name}.xlsx` },
      subject: expect.stringMatching(/^\[AMENDED\] /),
      htmlBody: expect.stringContaining('do not load this one on top of it.'),
    });
  });

  it('claims the version read before rendering when the period is unlocked meanwhile', async () => {
    generateBonusPdf.mockImplementationOnce(async () => {
      monthRow = aMonth({ amended_from_period_id: 'm1', amended_at: new Date('2026-06-24') });
      return { storageKey: 'k' };
    });
    const { prisma } = await import('@/lib/prisma');
    triggerPayrollDelivery('m1');
    await vi.waitFor(() => expect(prisma.bonusPayPeriod.updateMany).toHaveBeenCalled(), SETTLE);
    expect(vi.mocked(prisma.bonusPayPeriod.updateMany).mock.calls[0]![0]).toMatchObject({
      where: { id: 'm1', state: 'signed', amended_at: null },
    });
    await deliveryEnded();
  });

  it.each([
    ['the rows cannot be read', () => loadPayrollRows.mockRejectedValue(new Error('db down'))],
    [
      'the rows do not add up to the period total',
      () =>
        loadPayrollRows.mockResolvedValue([
          { employeeCode: '0412', name: 'Test One', amountCents: 99 },
        ]),
    ],
  ])('sends the PDF alone, says so, and pages when %s', async (_why, arrange) => {
    arrange();
    triggerPayrollDelivery('m1');
    await vi.waitFor(() => expect(sendPayrollPdf).toHaveBeenCalled(), SETTLE);
    expect(sent().workbook).toBeUndefined();
    expect(sent().htmlBody).toContain('Please use the amounts in the PDF.');
    expect(publishNtfy).toHaveBeenCalledTimes(1);
    expect(publishNtfy.mock.calls[0]![0]).toMatchObject({
      fingerprint: 'payroll-excel-failed:m1',
      priority: 'high',
    });
  });
});

describe('ADR-0117 — the delivery-attempt claim gates the send', () => {
  it('does NOT mail when another run already claimed the attempt', async () => {
    // `count === 0` is the CAS losing: some other process (a re-drive sweep, a
    // manual re-trigger, a second cron fire) already burned the marker and may
    // already have posted this report to Graph. Sending anyway is the
    // duplicate-payroll defect ADR-0117 exists to prevent.
    claimCount = 0;
    triggerPayrollDelivery('m1');
    await deliveryEnded();
    expect(sendPayrollPdf).not.toHaveBeenCalled();
    // Losing a race is not a failure — it is the guard working. No page.
    expect(publishNtfy).not.toHaveBeenCalled();
  });

  it('claims the attempt BELOW the refusal gates, so a refused period stays re-drivable', async () => {
    // A reconciliation refusal must return WITHOUT burning the marker,
    // otherwise the period is frozen ambiguous and the sweep pages forever
    // instead of re-driving once the underlying disagreement is fixed.
    assertPayoutReconciles.mockResolvedValueOnce({
      pass: false,
      verdict: { ok: false, reconciled: false },
      period: { monthId: 'm1', state: 'signed', lockedTotalCents: 100, recomputedTotalCents: 7 },
    });
    const { prisma } = await import('@/lib/prisma');
    triggerPayrollDelivery('m1');
    await deliveryEnded();
    expect(sendPayrollPdf).not.toHaveBeenCalled();
    expect(prisma.bonusPayPeriod.updateMany).not.toHaveBeenCalled();
  });
});

describe('triggerPayrollDelivery — P0-3 loud failures', () => {
  it('pages urgent + does NOT mail when PDF generation throws (generic failure)', async () => {
    generateBonusPdf.mockRejectedValueOnce(new Error('Chromium crashed'));
    triggerPayrollDelivery('m1');
    await vi.waitFor(() => expect(publishNtfy).toHaveBeenCalled(), SETTLE);
    const arg = publishNtfy.mock.calls[0]![0];
    expect(arg['priority']).toBe('urgent');
    expect(arg['fingerprint']).toBe('payroll-pdf-failed:m1');
    expect(sendPayrollPdf).not.toHaveBeenCalled();
  });

  it('does NOT double-page when generation is refused by the reconciliation tripwire', async () => {
    // The PdfPayoutReconciliationError already fired its own urgent page inside
    // generateBonusPdf; payroll-delivery must stay silent here.
    const { PayoutReconciliationError } = await import('@/lib/bonus/pdf');
    generateBonusPdf.mockRejectedValueOnce(new PayoutReconciliationError('m1'));
    triggerPayrollDelivery('m1');
    // give the background task a tick to settle
    await deliveryEnded();
    expect(publishNtfy).not.toHaveBeenCalled();
    expect(sendPayrollPdf).not.toHaveBeenCalled();
  });

  it('pages urgent when pdf_storage_key is missing after generation', async () => {
    monthRow = aMonth({ pdf_storage_key: null });
    triggerPayrollDelivery('m1');
    await vi.waitFor(() => expect(publishNtfy).toHaveBeenCalled(), SETTLE);
    const arg = publishNtfy.mock.calls[0]![0];
    expect(arg['fingerprint']).toBe('payroll-pdf-missing-key:m1');
    expect(sendPayrollPdf).not.toHaveBeenCalled();
  });

  it('pages high when R2 is not configured for the fetch', async () => {
    delete process.env['R2_BUCKET'];
    triggerPayrollDelivery('m1');
    await vi.waitFor(() => expect(publishNtfy).toHaveBeenCalled(), SETTLE);
    const arg = publishNtfy.mock.calls[0]![0];
    expect(arg['priority']).toBe('high');
    expect(arg['fingerprint']).toBe('payroll-r2-unconfigured:m1');
    expect(sendPayrollPdf).not.toHaveBeenCalled();
  });
});

describe('triggerPayrollDelivery — P0-1/P0-2 pre-send gates block mail', () => {
  it('does NOT mail when reconciliation fails at send time (already paged inside)', async () => {
    assertPayoutReconciles.mockResolvedValueOnce({
      pass: false,
      verdict: {
        ok: false,
        reason: 'total_mismatch',
        lockedTotalCents: 0,
        recomputedTotalCents: 212550,
      },
      period: { monthId: 'm1', state: 'signed', lockedTotalCents: 0, recomputedTotalCents: 212550 },
    });
    triggerPayrollDelivery('m1');
    await vi.waitFor(() => expect(assertPayoutReconciles).toHaveBeenCalled(), SETTLE);
    await deliveryEnded();
    expect(sendPayrollPdf).not.toHaveBeenCalled();
    // payroll-delivery itself does not re-page (the gate already did).
    expect(publishNtfy).not.toHaveBeenCalled();
  });

  it('does NOT mail when the zero-guard blocks a suspected wrong $0', async () => {
    assertNotSuspectedWrongZero.mockResolvedValueOnce({
      pass: false,
      period: { monthId: 'm1', state: 'signed', lockedTotalCents: 0, recomputedTotalCents: 212550 },
    });
    triggerPayrollDelivery('m1');
    await vi.waitFor(() => expect(assertNotSuspectedWrongZero).toHaveBeenCalled(), SETTLE);
    await deliveryEnded();
    expect(sendPayrollPdf).not.toHaveBeenCalled();
  });
});
