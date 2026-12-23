// ADR-0117 amendment: a download is named -CORRECTED only when the stored file is
// the corrected one, never while it is still the original.
import { beforeEach, expect, it, vi } from 'vitest';

const findFirst = vi.fn();
vi.mock('@/lib/prisma', () => ({ prisma: { bonusPayPeriod: { findFirst: () => findFirst() } } }));
vi.mock('@/lib/bonus/access', () => ({
  requireBonusAccess: async () => ({ siteId: 's1' }),
  siteFromRequest: () => null,
}));
vi.mock('@aws-sdk/client-s3', () => ({
  S3Client: class {
    send = async () => ({ Body: { transformToWebStream: () => new Blob(['pdf']).stream() } });
  },
  GetObjectCommand: class {},
}));

import { GET } from './route';

const AMENDED_AT = new Date('2027-01-06T18:00:00Z');
const before = new Date('2027-01-05T17:00:00Z');
const after = new Date('2027-01-06T20:00:00Z');

beforeEach(() => {
  for (const k of ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET']) {
    vi.stubEnv(k, 'x');
  }
});

it.each([
  ['never corrected', { state: 'paid', amended_at: null, pdf_generated_at: before }, false],
  ['unlocked', { state: 'amended', amended_at: AMENDED_AT, pdf_generated_at: before }, false],
  [
    'signed, PDF not remade',
    { state: 'signed', amended_at: AMENDED_AT, pdf_generated_at: before },
    false,
  ],
  ['corrected PDF made', { state: 'paid', amended_at: AMENDED_AT, pdf_generated_at: after }, true],
])('%s', async (_name, over, corrected) => {
  findFirst.mockResolvedValue({
    id: 'p1',
    pdf_storage_key: 'k',
    period_number: 1,
    period_year: 2027,
    period_start: new Date('2026-12-22'),
    period_end: new Date('2027-01-03'),
    amended_from_period_id: over.amended_at ? 'p1' : null,
    ...over,
  });
  const res = await GET(new Request('https://x.test/'), { params: Promise.resolve({ id: 'p1' }) });
  expect(res.headers.get('Content-Disposition')).toBe(
    `attachment; filename="bonus-2027-period-01-2026-12-22-to-2027-01-03${corrected ? '-CORRECTED' : ''}.pdf"`,
  );
});
