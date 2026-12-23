// ADR-0117 amendment: a rendered PDF is recorded only for the version it was made from.
import { beforeEach, expect, it, vi } from 'vitest';

const AMENDED_AT = new Date('2027-01-06T18:00:00Z');
let row: { amended_at: Date | null; pdf_storage_key: string | null };
let duringRender = () => {};

vi.mock('@/lib/prisma', () => ({
  prisma: {
    bonusPayPeriod: {
      findUnique: async () => ({
        ...row,
        period_start: new Date('2026-12-22'),
        site: { code: 'woodland' },
      }),
      updateMany: async (a: {
        where: { amended_at: Date | null };
        data: { pdf_storage_key: string };
      }) => {
        if (a.where.amended_at !== row.amended_at) return { count: 0 };
        row.pdf_storage_key = a.data.pdf_storage_key;
        return { count: 1 };
      },
    },
  },
}));
vi.mock('@/lib/bonus/reconcile-fetch', () => ({
  assertPayoutReconciles: async () => ({ pass: true }),
}));
vi.mock('@/lib/chromium-semaphore', () => ({
  withChromium: async () => {
    duringRender();
    return Buffer.from('pdf');
  },
}));
vi.mock('@aws-sdk/client-s3', () => ({
  S3Client: class {
    send = async () => ({});
  },
  PutObjectCommand: class {},
}));

import { generateBonusPdf } from './pdf';

beforeEach(() => {
  row = { amended_at: null, pdf_storage_key: 'original' };
  duringRender = () => {};
  for (const k of ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET']) {
    vi.stubEnv(k, 'x');
  }
});

it('records the new PDF for an unchanged period', async () => {
  const { storageKey } = await generateBonusPdf('p1');
  expect(row.pdf_storage_key).toBe(storageKey);
});

it('does not record a PDF rendered before the period was reopened', async () => {
  duringRender = () => {
    row.amended_at = AMENDED_AT;
  };
  await generateBonusPdf('p1');
  expect(row.pdf_storage_key).toBe('original');
});
