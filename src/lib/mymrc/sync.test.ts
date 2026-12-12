import { describe, expect, it, vi } from 'vitest';
import {
  chunk,
  checkDeadman,
  computeDisappearedIds,
  decideDriftPage,
  decideErrorPage,
  decidePage,
  DELIVERED_REDETAIL_INTERVAL_MS,
  DELIVERED_REDETAIL_WINDOW_MS,
  isZeroAnomaly,
  makeSiteIdResolver,
  siteCodeFromDiscriminator,
  syncFeed,
  syncSite,
} from './sync';
import { AuthFailedError, PortalContractDriftError, type PortalClient } from './portal-client';
import type { BatchActionError, RecordFieldsClient } from './record-fields-client';
import type { Pager } from './ntfy';
import { FEED_NAMES } from './types';
import type { SfRecord, SyncRunStatus } from './types';

// ── Pure helpers ─────────────────────────────────────────────────────────────

describe('isZeroAnomaly', () => {
  it('flags 0-listed only when a prior successful run listed >0', () => {
    expect(isZeroAnomaly(0, 5)).toBe(true);
    expect(isZeroAnomaly(0, 0)).toBe(false); // legitimately empty feed
    expect(isZeroAnomaly(0, null)).toBe(false); // never succeeded yet
    expect(isZeroAnomaly(3, 5)).toBe(false);
  });
});

describe('decidePage (cross-tick dedup)', () => {
  const t = (iso: string): Date => new Date(iso);
  it('pages on the leading edge (no prior, or status changed)', () => {
    expect(decidePage(null, 'auth_failed', t('2026-07-03T18:00:00Z'))).toBe(true);
    expect(
      decidePage(
        { status: 'ok', started_at: t('2026-07-03T17:00:00Z') },
        'auth_failed',
        t('2026-07-03T18:00:00Z'),
      ),
    ).toBe(true);
  });
  it('suppresses a repeat within the re-page window, re-pages after it', () => {
    const prior = { status: 'auth_failed' as SyncRunStatus, started_at: t('2026-07-03T17:00:00Z') };
    expect(decidePage(prior, 'auth_failed', t('2026-07-03T18:00:00Z'))).toBe(false); // 1h < 6h
    expect(decidePage(prior, 'auth_failed', t('2026-07-04T00:00:00Z'))).toBe(true); // 7h > 6h
  });
});

describe('computeDisappearedIds', () => {
  it('returns active ids absent from the latest list', () => {
    expect(computeDisappearedIds(['a', 'b', 'c'], ['a', 'c'])).toEqual(['b']);
    expect(computeDisappearedIds(['a'], ['a'])).toEqual([]);
  });
});

describe('chunk', () => {
  it('splits into bounded groups (never a zero-size group)', () => {
    expect(chunk([1, 2, 3, 4, 5], 3)).toEqual([
      [1, 2, 3],
      [4, 5],
    ]);
    expect(chunk([1, 2], 0)).toEqual([[1], [2]]);
  });
});

describe('siteCodeFromDiscriminator (site-on-data attribution)', () => {
  it('maps MyMRC recycler/account display names to DR3 site codes', () => {
    expect(siteCodeFromDiscriminator('DR3 Eugene')).toBe('eugene');
    expect(siteCodeFromDiscriminator('DR3 Woodland')).toBe('woodland');
    expect(siteCodeFromDiscriminator('dr3 woodland recycling ctr')).toBe('woodland');
    expect(siteCodeFromDiscriminator(null)).toBeNull();
    expect(siteCodeFromDiscriminator('Some Other Yard')).toBeNull();
  });
});

describe('makeSiteIdResolver', () => {
  it('resolves a code to its site id; null for unknown or null code', () => {
    const resolve = makeSiteIdResolver([
      { id: 's-e', code: 'eugene' },
      { id: 's-w', code: 'woodland' },
    ]);
    expect(resolve('eugene')).toBe('s-e');
    expect(resolve('woodland')).toBe('s-w');
    expect(resolve(null)).toBeNull();
  });
});

// ── Fakes ────────────────────────────────────────────────────────────────────

function processedRecord(id: string): SfRecord {
  return {
    apiName: 'Materials__c',
    id,
    fields: {
      Name: { displayValue: null, value: `M-${id}` },
      Entry_Date__c: { displayValue: null, value: '2024-03-01' },
      Number_of_Program_Units__c: { displayValue: null, value: 100 },
    },
  };
}

/** A Materials record carrying the site discriminator + billing count. */
function processedRecordEugene(id: string): SfRecord {
  return {
    apiName: 'Materials__c',
    id,
    fields: {
      Name: { displayValue: null, value: `M-${id}` },
      Type__c: { displayValue: null, value: 'Processing' },
      Account__r: {
        displayValue: 'DR3 Eugene',
        value: {
          apiName: 'Account',
          id: 'acc-1',
          fields: { Name: { displayValue: null, value: 'DR3 Eugene' } },
        },
      },
      Number_of_Program_Units__c: { displayValue: null, value: 42 },
      Entry_Date__c: { displayValue: null, value: '2024-03-01' },
    },
  };
}

/** A complete (non-windowed) list result — the default the fakes return. */
function list(ids: string[], complete = true): { ids: string[]; complete: boolean } {
  return { ids, complete };
}

function fakeClient(over: Partial<PortalClient>): PortalClient {
  return {
    fetchListRecordIds: vi.fn(async () => list([])),
    getSession: vi.fn() as unknown as PortalClient['getSession'],
    close: vi.fn(async () => undefined),
    ...over,
  };
}

// The BATCHED getRecordWithFields detail transport (record-fields-client). Serves
// one SfRecord per requested id in ONE call; `errorIds` come back as per-action
// ERRORs (retried next run). `record` picks which record shape to return per id.
function fakeRecordFields(opts?: {
  record?: (id: string) => SfRecord;
  errorIds?: string[];
}): RecordFieldsClient {
  const recordFn = opts?.record ?? processedRecord;
  const errorIds = new Set(opts?.errorIds ?? []);
  return {
    fetchRecordFields: vi.fn(async (ids: readonly string[]) => {
      const records = new Map<string, SfRecord>();
      const errors: BatchActionError[] = [];
      for (const id of ids) {
        if (errorIds.has(id))
          errors.push({ recordId: id, state: 'ERROR', message: 'record vanished mid-run' });
        else records.set(id, recordFn(id));
      }
      return { records, errors };
    }),
  };
}

const RF = fakeRecordFields();

interface FakeOpts {
  prior?: { status: SyncRunStatus; started_at: Date } | null;
  /**
   * The trailing run window `syncFeed` reads for the ADR-0133 consecutive-failure
   * grade, most-recent-first. Defaults to `[prior]` so every pre-existing case
   * keeps its old meaning.
   */
  recent?: { status: SyncRunStatus; started_at: Date }[];
  lastOk?: { rows_listed: number } | null;
  needDetail?: string[]; // ids idsNeedingDetail returns
  /**
   * Newest BUSINESS date the mirror holds, which drives the freshness gate
   * (`ok` vs `stale_mirror`). Defaults to the day of NOW so the pre-existing
   * cases keep asserting `ok`.
   */
  newestBusinessDate?: Date | null;
}

function fakePrisma(opts: FakeOpts) {
  const ledgerCreate = vi.fn(async (args: { data: unknown }) => ({
    id: 'run-1',
    ...(args.data as object),
  }));
  const modelUpdate = vi.fn<(a: { data: Record<string, unknown> }) => Promise<object>>(
    async () => ({}),
  );
  const model = {
    upsert: vi.fn(async () => ({})),
    updateMany: vi.fn<
      (a: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => Promise<{ count: number }>
    >(async () => ({ count: 0 })),
    findMany: vi.fn(async () => (opts.needDetail ?? []).map((id) => ({ id }))),
    update: modelUpdate,
    // Freshness gate (2026-07-31): the run status now also depends on whether the
    // mirror is CURRENT, so the fake must answer the max-business-date query.
    aggregate: vi.fn(async () => {
      const newest =
        opts.newestBusinessDate === undefined
          ? new Date('2026-07-03T12:00:00.000Z')
          : opts.newestBusinessDate;
      return { _max: { entry_date: newest, docking_appointment_date: newest } };
    }),
  };
  const prisma = {
    site: {
      findUnique: vi.fn(async () => ({ id: 'site-1' })),
      // Global pull derives site on the detail pass from the preloaded code→id map.
      findMany: vi.fn(async () => [
        { id: 'site-1', code: 'woodland' },
        { id: 'site-2', code: 'eugene' },
      ]),
    },
    mymrcSyncRun: {
      findFirst: vi.fn(async (args: { where: { status?: string } }) =>
        args.where.status === 'ok' ? (opts.lastOk ?? null) : (opts.prior ?? null),
      ),
      // ADR-0133 — the trailing run window, most-recent-first. `[0]` is the
      // `prior` the ADR-0038 cross-tick dedup already used; the tail is the
      // consecutive-failure streak the error re-grade needs.
      findMany: vi.fn(async () => opts.recent ?? (opts.prior ? [opts.prior] : [])),
      create: ledgerCreate,
    },
    mymrcProcessedMirror: model,
    mymrcHaulsMirror: model,
    mymrcOutboundMirror: model,
  };
  return { prisma, ledgerCreate, model, modelUpdate };
}

function spyPager(): { pager: Pager; calls: Parameters<Pager['page']>[0][] } {
  const calls: Parameters<Pager['page']>[0][] = [];
  return { pager: { page: async (a): Promise<void> => void calls.push(a) }, calls };
}

const NOW = (): Date => new Date('2026-07-03T18:00:00.000Z');
type P = Parameters<typeof syncFeed>[0]['prisma'];

// ── Orchestration ────────────────────────────────────────────────────────────

describe('syncFeed — happy path', () => {
  it('lists → upserts → fetches detail → writes an ok ledger row, no page', async () => {
    const { prisma, ledgerCreate, modelUpdate } = fakePrisma({ needDetail: ['id1', 'id2'] });
    const client = fakeClient({ fetchListRecordIds: vi.fn(async () => list(['id1', 'id2'])) });
    const { pager, calls } = spyPager();

    const res = await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: RF,
      site: 'woodland',
      feed: 'processed',
      pager,
      now: NOW,
    });

    expect(res.status).toBe('ok');
    expect(res.rowsListed).toBe(2);
    expect(res.detailsFetched).toBe(2);
    expect(modelUpdate).toHaveBeenCalledTimes(2); // detail persisted per record
    expect(calls).toHaveLength(0); // healthy run is silent
    const ledger = ledgerCreate.mock.calls[0]?.[0]?.data as { status: string; rows_listed: number };
    expect(ledger.status).toBe('ok');
    expect(ledger.rows_listed).toBe(2);
  });
});

describe('syncSite RUNS every feed, not just the ones someone remembered', () => {
  // The guard above asserts FEED_NAMES contains the right feeds. That is not the
  // same as syncSite ITERATING it — and on 2026-07-31 the difference was the
  // whole bug: the constant was correct while syncSite carried its own
  // hardcoded ['hauls','processed','outbound'] and silently skipped
  // haulsCompleted. This asserts the loop, not the list.
  it('calls the list transport once per declared feed', async () => {
    const { prisma } = fakePrisma({ needDetail: [] });
    const seen: string[] = [];
    const client = fakeClient({
      fetchListRecordIds: vi.fn(async (feed: string) => {
        seen.push(feed);
        return list([], true);
      }),
    });
    const { pager } = spyPager();

    await syncSite({
      prisma: prisma as unknown as P,
      client,
      recordFields: RF,
      site: 'woodland',
      pager,
      now: NOW,
    });

    expect(seen.sort()).toEqual([...FEED_NAMES].sort());
  });
});

describe('every declared feed must actually be RUN (2026-07-31)', () => {
  // `haulsCompleted` was added to the type, the list-view bindings, the adapters
  // and the field map — and did not run, because `syncSite` and the deadman each
  // carried their own hardcoded ['hauls','processed','outbound']. The sync
  // reported a clean run the whole time.
  //
  // A feed that exists but is never iterated is indistinguishable from a feed
  // that was never added. This asserts the CONSTANT is the source of truth, so
  // the next feed cannot be half-added.
  it('FEED_NAMES contains both haul views and both material feeds', () => {
    expect([...FEED_NAMES]).toEqual(['hauls', 'haulsCompleted', 'processed', 'outbound']);
  });

  it('the two haul feeds are distinct entries, not one', () => {
    // The whole point: one view sees a haul while SCHEDULED, the other once
    // DELIVERED. Collapsing them loses the transition.
    expect(FEED_NAMES).toContain('hauls');
    expect(FEED_NAMES).toContain('haulsCompleted');
    expect(new Set(FEED_NAMES).size).toBe(FEED_NAMES.length);
  });
});

describe('two haul views, one mirror — "not in this list" is not "gone" (2026-07-31)', () => {
  // `docking_appointments_rc` lists hauls while SCHEDULED; `completed_hauls`
  // lists them once DELIVERED. Neither view is the whole set. The active view is
  // small (~73 rows) so it COMPLETES every hour — and unscoped, that one
  // completing list would stamp all ~7,190 delivered hauls as disappeared on
  // every single run.
  it('the ACTIVE haul view can never declare a DELIVERED haul gone', async () => {
    const { prisma, model } = fakePrisma({ needDetail: [] });
    const client = fakeClient({
      fetchListRecordIds: vi.fn(async () => list(['scheduled-1'], true)),
    });
    const { pager } = spyPager();

    await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: RF,
      site: 'woodland',
      feed: 'hauls',
      pager,
      now: NOW,
    });

    expect(model.updateMany).toHaveBeenCalledTimes(1);
    const where = model.updateMany.mock.calls[0]?.[0]?.where as Record<string, unknown>;
    // Scoped AWAY from Delivered — the history view owns those.
    expect(where).toMatchObject({ status: { notIn: ['Delivered'] } });
  });

  it('the HISTORY haul view can only declare DELIVERED hauls gone', async () => {
    const { prisma, model } = fakePrisma({ needDetail: [] });
    const client = fakeClient({
      fetchListRecordIds: vi.fn(async () => list(['delivered-1'], true)),
    });
    const { pager } = spyPager();

    await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: RF,
      site: 'woodland',
      feed: 'haulsCompleted',
      pager,
      now: NOW,
    });

    expect(model.updateMany).toHaveBeenCalledTimes(1);
    const where = model.updateMany.mock.calls[0]?.[0]?.where as Record<string, unknown>;
    expect(where).toMatchObject({ status: { in: ['Delivered'] } });
  });
});

describe('syncFeed — disappeared-detection is gated on list completeness (billing safety)', () => {
  it('runs markDisappeared when the list is COMPLETE (non-windowed)', async () => {
    const { prisma, model } = fakePrisma({ needDetail: [] });
    const client = fakeClient({
      fetchListRecordIds: vi.fn(async () => list(['id1', 'id2'], true)),
    });
    const { pager } = spyPager();

    const res = await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: RF,
      site: 'woodland',
      feed: 'processed',
      pager,
      now: NOW,
    });

    expect(res.status).toBe('ok');
    // updateMany is the markDisappeared call — it MUST fire on a complete list.
    expect(model.updateMany).toHaveBeenCalledTimes(1);
    expect(model.updateMany.mock.calls[0]?.[0]).toMatchObject({
      where: { disappeared_at: null, id: { notIn: ['id1', 'id2'] } },
    });
  });

  it('SKIPS markDisappeared when the list is WINDOWED (partial page) — never over-marks the tail', async () => {
    const { prisma, model } = fakePrisma({ needDetail: [] });
    // A windowed page (hasMoreData → complete=false): the mirror may hold many
    // more active rows than this one page; marking disappeared would drop the tail.
    const client = fakeClient({
      fetchListRecordIds: vi.fn(async () => list(['id1', 'id2'], false)),
    });
    const { pager } = spyPager();

    const res = await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: RF,
      site: 'woodland',
      feed: 'processed',
      pager,
      now: NOW,
    });

    expect(res.status).toBe('ok'); // still a healthy run — data was upserted
    expect(model.upsert).toHaveBeenCalled(); // the window's rows were refreshed
    expect(model.updateMany).not.toHaveBeenCalled(); // disappeared-detection deferred
  });
});

describe('syncFeed — detail pass derives site_id + populates real columns', () => {
  it('stamps site_id from the account discriminator and writes program_unit_count/type', async () => {
    const { prisma, modelUpdate } = fakePrisma({ needDetail: ['m1'] });
    const client = fakeClient({ fetchListRecordIds: vi.fn(async () => list(['m1'])) });
    const recordFields = fakeRecordFields({ record: () => processedRecordEugene('m1') });
    const { pager } = spyPager();

    const res = await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields,
      site: 'woodland',
      feed: 'processed',
      pager,
      now: NOW,
    });

    expect(res.status).toBe('ok');
    const data = modelUpdate.mock.calls[0]?.[0]?.data;
    expect(data?.['site_id']).toBe('site-2'); // "DR3 Eugene" → eugene → site-2 (site-on-data)
    expect(data?.['program_unit_count']).toBe(42); // billing-authoritative count populated
    expect(data?.['type']).toBe('Processing');
    expect(data?.['account_name']).toBe('DR3 Eugene');
  });

  it('leaves site_id unset (undefined in the update) when the discriminator is unresolvable', async () => {
    const { prisma, modelUpdate } = fakePrisma({ needDetail: ['m2'] });
    const client = fakeClient({ fetchListRecordIds: vi.fn(async () => list(['m2'])) });
    const recordFields = fakeRecordFields({ record: () => processedRecord('m2') }); // no Account__r
    const { pager } = spyPager();

    const res = await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields,
      site: 'woodland',
      feed: 'processed',
      pager,
      now: NOW,
    });

    expect(res.status).toBe('ok');
    const data = modelUpdate.mock.calls[0]?.[0]?.data;
    // Never force-attribute: an unresolved row is not stamped (stays NULL in DB).
    expect(data?.['site_id']).toBeUndefined();
    expect(data?.['detail_fetched_at']).toBeDefined();
  });
});

// ── The freshness gate: `ok` must mean "the mirror is current" ───────────────
//
// The 2026-07-22→31 incident in miniature: the run lists rows, upserts them all,
// fetches ZERO details because it keeps re-reading records it already holds, and
// the portal reports the list is windowed. Every count looks healthy. Before the
// gate this recorded `ok` 216 times while the mirror sat 11 days behind.
describe('syncFeed — freshness gate (a green run over a frozen mirror)', () => {
  it('records stale_mirror, not ok, when the mirror has stopped advancing', async () => {
    const { prisma, ledgerCreate } = fakePrisma({
      needDetail: [],
      newestBusinessDate: new Date('2026-06-20T12:00:00.000Z'), // 13 days behind NOW
    });
    const client = fakeClient({
      fetchListRecordIds: vi.fn(async () => ({ ids: ['id1', 'id2'], complete: false })),
    });
    const { pager, calls } = spyPager();
    const res = await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: fakeRecordFields({}),
      site: 'woodland',
      feed: 'processed',
      pager,
      now: NOW,
    });

    expect(res.status).toBe('stale_mirror');
    expect(res.rowsListed).toBe(2);
    expect(res.detailsFetched).toBe(0);
    expect(res.error).toContain('2026-06-20');
    expect(ledgerCreate).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'stale_mirror' }) }),
    );
    // The per-run ledger records it; the deduped DAILY page is checkMirrorFreshness'
    // job (ADR-0037 Q4) — syncFeed must not page once per feed per hour.
    expect(calls).toHaveLength(0);
  });

  it('stays ok when the same shaped run sits over a CURRENT mirror', async () => {
    const { prisma } = fakePrisma({
      needDetail: [],
      newestBusinessDate: new Date('2026-07-03T06:00:00.000Z'),
    });
    const client = fakeClient({
      fetchListRecordIds: vi.fn(async () => ({ ids: ['id1', 'id2'], complete: false })),
    });
    const { pager } = spyPager();
    const res = await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: fakeRecordFields({}),
      site: 'woodland',
      feed: 'processed',
      pager,
      now: NOW,
    });
    expect(res.status).toBe('ok');
  });

  it('fails LOUD rather than assuming ok when freshness cannot be measured', async () => {
    const { prisma } = fakePrisma({ needDetail: [] });
    prisma.mymrcProcessedMirror.aggregate = vi.fn(async () => {
      throw new Error('connection reset');
    });
    const client = fakeClient({
      fetchListRecordIds: vi.fn(async () => ({ ids: ['id1'], complete: true })),
    });
    const { pager } = spyPager();
    const res = await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: fakeRecordFields({}),
      site: 'woodland',
      feed: 'processed',
      pager,
      now: NOW,
    });
    expect(res.status).toBe('error');
    expect(res.error).toContain('mirror currency UNKNOWN');
  });
});

describe('syncFeed — zero-anomaly', () => {
  it('0 listed where prior success listed >0 ⇒ error + page + ledger', async () => {
    const { prisma, ledgerCreate } = fakePrisma({ lastOk: { rows_listed: 5 } });
    const client = fakeClient({ fetchListRecordIds: vi.fn(async () => list([])) });
    const { pager, calls } = spyPager();

    const res = await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: RF,
      site: 'woodland',
      feed: 'processed',
      pager,
      now: NOW,
    });

    expect(res.status).toBe('error');
    expect(calls[0]?.kind).toBe('zero_anomaly');
    expect(calls[0]?.fingerprint).toBe('mymrc-zero-anomaly:woodland:processed');
    expect((ledgerCreate.mock.calls[0]?.[0]?.data as { status: string }).status).toBe('error');
  });

  it('0 listed with NO prior success is a legitimate empty feed (status ok)', async () => {
    const { prisma } = fakePrisma({ lastOk: null });
    const client = fakeClient({ fetchListRecordIds: vi.fn(async () => list([])) });
    const { pager, calls } = spyPager();
    const res = await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: RF,
      site: 'woodland',
      feed: 'processed',
      pager,
      now: NOW,
    });
    expect(res.status).toBe('ok');
    expect(calls).toHaveLength(0);
  });
});

describe('syncFeed — typed failures always write a ledger row (D4)', () => {
  it('AuthFailedError ⇒ status auth_failed + auth page + ledger', async () => {
    const { prisma, ledgerCreate } = fakePrisma({});
    const client = fakeClient({
      fetchListRecordIds: vi.fn(async () => {
        throw new AuthFailedError('logged out');
      }),
    });
    const { pager, calls } = spyPager();
    const res = await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: RF,
      site: 'eugene',
      feed: 'processed',
      pager,
      now: NOW,
    });
    expect(res.status).toBe('auth_failed');
    expect(calls[0]?.kind).toBe('auth_failed');
    expect(calls[0]?.fingerprint).toBe('mymrc-auth-failed:eugene');
    expect(ledgerCreate).toHaveBeenCalledTimes(1);
  });

  it('PortalContractDriftError, FIRST in a streak ⇒ status contract_drift + ledger, NO page (ADR-0147 D2)', async () => {
    // 2026-12-06 00:00 PST: one non-JSON portal response per feed paged `high`
    // twice for one cause; both feeds were green at 01:00.
    const { prisma, ledgerCreate } = fakePrisma({});
    const client = fakeClient({
      fetchListRecordIds: vi.fn(async () => {
        throw new PortalContractDriftError('getItems: response body was not JSON');
      }),
    });
    const { pager, calls } = spyPager();
    const res = await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: RF,
      site: 'woodland',
      feed: 'processed',
      pager,
      now: NOW,
    });
    expect(res.status).toBe('contract_drift');
    expect(calls).toHaveLength(0);
    expect(ledgerCreate).toHaveBeenCalledTimes(1);
  });

  it('PortalContractDriftError, SECOND in a row ⇒ one drift page, per-SITE fingerprint', async () => {
    const { prisma, ledgerCreate } = fakePrisma({
      recent: [{ status: 'contract_drift', started_at: new Date('2026-07-04T11:00:00Z') }],
    });
    const client = fakeClient({
      fetchListRecordIds: vi.fn(async () => {
        throw new PortalContractDriftError('fwuid drift');
      }),
    });
    const { pager, calls } = spyPager();
    const res = await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: RF,
      site: 'eugene',
      feed: 'outbound',
      pager,
      now: NOW,
    });
    expect(res.status).toBe('contract_drift');
    expect(calls).toHaveLength(1);
    expect(calls[0]?.kind).toBe('contract_drift');
    expect(calls[0]?.fingerprint).toBe('mymrc-contract-drift:eugene');
    expect(ledgerCreate).toHaveBeenCalledTimes(1);
  });
});

describe('syncFeed — a failed detail fetch does not fail the run (retries next run)', () => {
  it('leaves status ok, counts only successful details', async () => {
    const { prisma } = fakePrisma({ needDetail: ['ok1', 'bad2'] });
    const client = fakeClient({ fetchListRecordIds: vi.fn(async () => list(['ok1', 'bad2'])) });
    // 'bad2' comes back as a per-action ERROR in the batch (retried next run).
    const recordFields = fakeRecordFields({ errorIds: ['bad2'] });
    const { pager, calls } = spyPager();
    const res = await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields,
      site: 'woodland',
      feed: 'processed',
      pager,
      now: NOW,
    });
    expect(res.status).toBe('ok'); // partial detail progress is never a run failure
    expect(res.detailsFetched).toBe(1);
    expect(calls).toHaveLength(0);
  });
});

describe('checkDeadman', () => {
  it('pages when the last successful run is older than 26h', async () => {
    const { prisma } = fakePrisma({ lastOk: { rows_listed: 3 } });
    // Override findFirst to return an old success timestamp.
    prisma.mymrcSyncRun.findFirst = vi.fn(async () => ({
      started_at: new Date('2026-07-02T00:00:00Z'),
    })) as never;
    const { pager, calls } = spyPager();
    await checkDeadman({ prisma: prisma as unknown as P, sites: ['woodland'], pager, now: NOW });
    expect(calls.every((c) => c.kind === 'deadman')).toBe(true);
    // One per feed — expressed as FEED_NAMES.length, not a literal. It read `3`
    // and passed while `haulsCompleted` was silently never checked; a deadman
    // that skips a feed is exactly as useful as no deadman for that feed.
    expect(calls.length).toBe(FEED_NAMES.length);
  });

  it('does not page a feed that has never succeeded (first-run state)', async () => {
    const { prisma } = fakePrisma({});
    prisma.mymrcSyncRun.findFirst = vi.fn(async () => null) as never;
    const { pager, calls } = spyPager();
    await checkDeadman({ prisma: prisma as unknown as P, sites: ['woodland'], pager, now: NOW });
    expect(calls).toHaveLength(0);
  });
});

// ── 2026-08-03: a detail is NOT forever (the frozen-status regression) ───────
// Details used to be fetched once per row, ever. A haul detailed while
// SCHEDULED kept `status='Confirmed'` and 0 units permanently — even after MRC
// delivered it and the completed view began listing it. 34 delivered window
// hauls (~3,600 units) sat frozen that way for up to 12 days and the negative
// Woodland floor was mis-blamed on MRC. Membership in `completed_hauls` is
// evidence the stored status is stale — the QUERY must say so (the 07-31
// lesson: assert the where, not the thing next to it).

describe('syncFeed — a detail is not forever (frozen-status regression, 2026-08-03)', () => {
  it('haulsCompleted re-details listed rows whose stored status is not yet Delivered', async () => {
    const { prisma, model } = fakePrisma({ needDetail: [] });
    const client = fakeClient({
      fetchListRecordIds: vi.fn(async () => list(['frozen-confirmed-1'], true)),
    });
    const { pager } = spyPager();

    await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: RF,
      site: 'woodland',
      feed: 'haulsCompleted',
      pager,
      now: NOW,
    });

    expect(model.findMany).toHaveBeenCalledWith({
      where: {
        id: { in: ['frozen-confirmed-1'] },
        OR: [
          { detail_fetched_at: null },
          { status: null },
          { status: { not: 'Delivered' } },
          {
            detail_fetched_at: {
              lt: new Date(NOW().getTime() - DELIVERED_REDETAIL_INTERVAL_MS),
            },
            OR: [
              {
                recycler_reported_delivery_date: {
                  gte: new Date(NOW().getTime() - DELIVERED_REDETAIL_WINDOW_MS),
                },
              },
              {
                docking_appointment_date: {
                  gte: new Date(NOW().getTime() - DELIVERED_REDETAIL_WINDOW_MS),
                },
              },
            ],
          },
        ],
      },
      select: { id: true, external_haul_id: true },
    });
  });

  it('the ACTIVE haul view keeps the null-only filter (no hourly re-detail of every scheduled haul)', async () => {
    const { prisma, model } = fakePrisma({ needDetail: [] });
    const client = fakeClient({
      fetchListRecordIds: vi.fn(async () => list(['scheduled-1'], true)),
    });
    const { pager } = spyPager();

    await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: RF,
      site: 'woodland',
      feed: 'hauls',
      pager,
      now: NOW,
    });

    expect(model.findMany).toHaveBeenCalledWith({
      where: { id: { in: ['scheduled-1'] }, detail_fetched_at: null },
      select: { id: true, external_haul_id: true },
    });
  });
});

// ── 2026-09-25: the Materials feeds re-read inside the correction window ─────
// processed / outbound were detailed once, ever (`detail_fetched_at: null`
// only), so an MRC correction to a recent record's units could never reach the
// mirror. Same window + cadence as the Delivered-haul re-read, keyed on each
// feed's business dates because a Materials record has no terminal status.

describe('syncFeed — processed/outbound re-read recent records daily (2026-09-25)', () => {
  const since = (): Date => new Date(NOW().getTime() - DELIVERED_REDETAIL_WINDOW_MS);
  const before = (): Date => new Date(NOW().getTime() - DELIVERED_REDETAIL_INTERVAL_MS);

  it.each([
    ['processed', 'processed_date'],
    ['outbound', 'shipment_date'],
  ] as const)(
    '%s re-details a listed row whose %s is in the window and detail a day old',
    async (feed, dateField) => {
      const { prisma, model } = fakePrisma({ needDetail: [] });
      const client = fakeClient({ fetchListRecordIds: vi.fn(async () => list(['m-1'], true)) });
      const { pager } = spyPager();

      await syncFeed({
        prisma: prisma as unknown as P,
        client,
        recordFields: RF,
        site: 'woodland',
        feed,
        pager,
        now: NOW,
      });

      expect(model.findMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['m-1'] },
          OR: [
            { detail_fetched_at: null },
            {
              detail_fetched_at: { lt: before() },
              OR: [{ entry_date: { gte: since() } }, { [dateField]: { gte: since() } }],
            },
          ],
        },
        select: { id: true, external_materials_id: true },
      });
    },
  );

  it('a re-read record goes through the same detail path and overwrites the stored units', async () => {
    const { prisma, modelUpdate } = fakePrisma({ needDetail: ['m-corrected'] });
    const client = fakeClient({
      fetchListRecordIds: vi.fn(async () => list(['m-corrected'], true)),
    });
    const { pager } = spyPager();

    const res = await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: fakeRecordFields({ record: processedRecordEugene }),
      site: 'woodland',
      feed: 'processed',
      pager,
      now: NOW,
    });

    expect(res.detailsFetched).toBe(1);
    expect(modelUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'm-corrected' },
        data: expect.objectContaining({
          program_unit_count: 42,
          detail_fetched_at: NOW(),
          site_id: 'site-2',
        }),
      }),
    );
  });
});

// ── ADR-0133: the error page is graded on the STREAK, not the first failure ──
//
// ADR-0037 Q3: page on crash-loop, not first restart. An hourly retry is free,
// so one isolated feed failure is a log line; the second consecutive failure of
// the same site+feed is a `default` page, and the third is `high`.
//
// `ntfy.ts` DESCRIBED this promotion ("Caller promotes to `high` after 3
// consecutive") from the day ADR-0130 was written, and no caller ever did it —
// the seam existed, nothing drove it, and the comment read as a shipped feature.

const at = (iso: string): { status: SyncRunStatus; started_at: Date } => ({
  status: 'error',
  started_at: new Date(iso),
});
const okAt = (iso: string): { status: SyncRunStatus; started_at: Date } => ({
  status: 'ok',
  started_at: new Date(iso),
});

describe('decideDriftPage (ADR-0147 D2)', () => {
  const drift = (iso: string): { status: SyncRunStatus; started_at: Date } => ({
    status: 'contract_drift',
    started_at: new Date(iso),
  });
  it('first drift run does not page; a second consecutive one does', () => {
    expect(decideDriftPage([])).toEqual({ page: false, streak: 1 });
    expect(decideDriftPage([okAt('2026-12-06T07:00:00Z')])).toEqual({ page: false, streak: 1 });
    expect(decideDriftPage([drift('2026-12-06T08:00:00Z')])).toEqual({ page: true, streak: 2 });
  });
  it('an `error` run between does not count as drift', () => {
    expect(decideDriftPage([at('2026-12-06T08:00:00Z'), drift('2026-12-06T07:00:00Z')])).toEqual({
      page: false,
      streak: 1,
    });
  });
});

describe('decideErrorPage (ADR-0037 Q3 streak grading)', () => {
  it('first failure: log only — the next hourly run decides', () => {
    expect(decideErrorPage([])).toEqual({ page: false, priority: 'default', streak: 1 });
    expect(decideErrorPage([okAt('2026-09-16T10:00:00Z')])).toMatchObject({
      page: false,
      streak: 1,
    });
  });

  it('second CONSECUTIVE failure: page at default', () => {
    expect(decideErrorPage([at('2026-09-16T10:00:00Z')])).toEqual({
      page: true,
      priority: 'default',
      streak: 2,
    });
  });

  it('third CONSECUTIVE failure: promoted to high', () => {
    expect(decideErrorPage([at('2026-09-16T11:00:00Z'), at('2026-09-16T10:00:00Z')])).toEqual({
      page: true,
      priority: 'high',
      streak: 3,
    });
  });

  it('a success between failures RESETS the streak', () => {
    expect(
      decideErrorPage([okAt('2026-09-16T11:00:00Z'), at('2026-09-16T10:00:00Z')]),
    ).toMatchObject({ page: false, streak: 1 });
  });

  it('a DIFFERENT failure status breaks the streak — this grades `error`, not "not ok"', () => {
    expect(
      decideErrorPage([
        { status: 'stale_mirror', started_at: new Date('2026-09-16T11:00:00Z') },
        at('2026-09-16T10:00:00Z'),
      ]),
    ).toMatchObject({ page: false, streak: 1 });
  });
});

describe('syncFeed — the error page fires on the SECOND consecutive failure', () => {
  const boom = (): PortalClient =>
    fakeClient({
      fetchListRecordIds: vi.fn(async () => {
        throw new Error('Timeout 45000ms exceeded.');
      }),
    });

  it('an isolated first failure is LOGGED, never paged', async () => {
    const { prisma, ledgerCreate } = fakePrisma({ recent: [okAt('2026-09-16T10:00:00Z')] });
    const { pager, calls } = spyPager();
    const lines: string[] = [];

    const res = await syncFeed({
      prisma: prisma as unknown as P,
      client: boom(),
      recordFields: RF,
      site: 'woodland',
      feed: 'outbound',
      pager,
      now: NOW,
      log: (_l, m) => lines.push(m),
    });

    expect(res.status).toBe('error');
    expect(calls).toHaveLength(0);
    expect(lines.join('\n')).toContain('NOT paging yet');
    // The failure is still a RECORD — silence on the phone, never in the ledger.
    expect(ledgerCreate).toHaveBeenCalledTimes(1);
  });

  it('the second consecutive failure pages at default', async () => {
    const { prisma } = fakePrisma({ recent: [at('2026-09-16T10:00:00Z')] });
    const { pager, calls } = spyPager();

    await syncFeed({
      prisma: prisma as unknown as P,
      client: boom(),
      recordFields: RF,
      site: 'woodland',
      feed: 'outbound',
      pager,
      now: NOW,
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.kind).toBe('error');
    expect(calls[0]?.priority).toBe('default');
    expect(calls[0]?.fingerprint).toBe('mymrc-error:woodland:outbound');
    expect(calls[0]?.message).toContain('2 consecutive');
  });

  it('the third consecutive failure is promoted to high, under its OWN fingerprint', async () => {
    const { prisma } = fakePrisma({
      recent: [at('2026-09-16T11:00:00Z'), at('2026-09-16T10:00:00Z')],
    });
    const { pager, calls } = spyPager();

    await syncFeed({
      prisma: prisma as unknown as P,
      client: boom(),
      recordFields: RF,
      site: 'woodland',
      feed: 'outbound',
      pager,
      now: NOW,
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.priority).toBe('high');
    // NOT `mymrc-error:*` — that window was claimed by the default page an hour
    // ago and would swallow the escalation for six hours.
    expect(calls[0]?.fingerprint).toBe('mymrc-error-sustained:woodland:outbound');
  });

  it('a success resets it: the next isolated failure is silent again', async () => {
    const { prisma } = fakePrisma({
      recent: [okAt('2026-09-16T11:00:00Z'), at('2026-09-16T10:00:00Z')],
    });
    const { pager, calls } = spyPager();

    await syncFeed({
      prisma: prisma as unknown as P,
      client: boom(),
      recordFields: RF,
      site: 'woodland',
      feed: 'outbound',
      pager,
      now: NOW,
    });

    expect(calls).toHaveLength(0);
  });

  it('leaves auth_failed grading alone — it still pages on the leading edge', async () => {
    const { prisma } = fakePrisma({ recent: [okAt('2026-09-16T10:00:00Z')] });
    const client = fakeClient({
      fetchListRecordIds: vi.fn(async () => {
        throw new AuthFailedError('logged out');
      }),
    });
    const { pager, calls } = spyPager();

    await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: RF,
      site: 'woodland',
      feed: 'outbound',
      pager,
      now: NOW,
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.kind).toBe('auth_failed');
  });
});

// ── ADR-0133: the ledger row and the page are both redaction boundaries ──────

describe('syncFeed — a Playwright call log never reaches the ledger or the page', () => {
  // The 2026-09-16 shape, SYNTHESISED (see redact-secrets.test.ts).
  const CALL_LOG = [
    'apiRequestContext.post: Timeout 45000ms exceeded.',
    'Call log:',
    '  - → POST https://mymrc.example.force.com/s/sfsites/aura?r=7',
    '  -   cookie: BrowserId=FAKEbrowserid; sid=00Dxx0000000FAKE!AQEAQFAKEsessionFAKEtoken0000',
    '  -   authorization: Bearer FAKEbearerFAKEtoken',
  ].join('\n');

  it('redacts the DB row, the returned error and the page body', async () => {
    const { prisma, ledgerCreate } = fakePrisma({ recent: [at('2026-09-16T10:00:00Z')] });
    const client = fakeClient({
      fetchListRecordIds: vi.fn(async () => {
        throw new Error(CALL_LOG);
      }),
    });
    const { pager, calls } = spyPager();
    const lines: string[] = [];

    const res = await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: RF,
      site: 'woodland',
      feed: 'outbound',
      pager,
      now: NOW,
      log: (_l, m) => lines.push(m),
    });

    const ledgered = (ledgerCreate.mock.calls[0]?.[0]?.data as { error: string }).error;
    const surfaces = [ledgered, String(res.error), String(calls[0]?.message), lines.join('\n')];
    for (const text of surfaces) {
      expect(text).not.toContain('cookie:');
      expect(text).not.toContain('sid=');
      expect(text).not.toContain('Bearer');
      expect(text).not.toMatch(/00D[0-9A-Za-z]{12,15}!/);
    }
    // …and the diagnosis is still there.
    expect(ledgered).toContain('Timeout 45000ms exceeded.');
    expect(ledgered).toContain('→ POST https://mymrc.example.force.com/s/sfsites/aura?r=7');
  });

  it('redacts an AuthFailedError message too — the login timeout is the same family', async () => {
    const { prisma, ledgerCreate } = fakePrisma({});
    const client = fakeClient({
      fetchListRecordIds: vi.fn(async () => {
        throw new AuthFailedError(
          'locator.fill: Timeout 45000ms exceeded.\nCall log:\n  -   cookie: sid=00Dxx0000000FAKE!AQEAQFAKEsessionFAKEtoken0000',
        );
      }),
    });
    const { pager, calls } = spyPager();

    const res = await syncFeed({
      prisma: prisma as unknown as P,
      client,
      recordFields: RF,
      site: 'woodland',
      feed: 'outbound',
      pager,
      now: NOW,
    });

    const ledgered = (ledgerCreate.mock.calls[0]?.[0]?.data as { error: string }).error;
    for (const text of [ledgered, String(res.error), String(calls[0]?.message)]) {
      expect(text).not.toContain('cookie:');
      expect(text).not.toMatch(/00D[0-9A-Za-z]{12,15}!/);
    }
  });
});
