// ADR-0038 — MyMRC sync orchestration. One run per site per feed:
//   list → upsert (first/last_seen + disappeared detection) → detail pass
//   (bounded ≤3, stamp detail_fetched_at, failures retry next run) → ALWAYS a
//   run-ledger row (including on throw). Hauls additionally feed `expected_loads`
//   via the existing scrape upsert (source=manual protection intact).
//
// The silent-empty class is dead by construction (D4): every failure maps to a
// typed status + a ledger row + (when it matters) a page; a green run with no
// data is impossible. Zero-anomaly: 0 listed where the previous successful run
// listed >0 is `error`, never `ok`.

import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient } from '@prisma/client';
import { AuthFailedError, PortalContractDriftError, type PortalClient } from './portal-client';
import { FEED_NAMES } from './types';
import { mapHaulRecord, mapOutboundRecord, mapProcessedRecord } from './mappers';
import { measureFeedFreshness } from './freshness';
import { fingerprint, GRADE_BY_KIND, ntfyPager, type Pager } from './ntfy';
// ADR-0133 — no caught error is stored, logged or published unredacted.
import { redactSecrets } from './redact-secrets';
import { optionalFieldsForFeed, type RecordFieldsClient } from './record-fields-client';
import { upsertScrapedHauls } from './upsert';
import type {
  FeedName,
  HaulMirrorRow,
  OutboundMirrorRow,
  ProcessedMirrorRow,
  ScrapedHaul,
  SfRecord,
  SiteCode,
  SyncRunStatus,
} from './types';

// Detail is fetched in BATCHES via the getRecordWithFields transport (~100 ids
// per POST), replacing the racy per-record `/s/detail/<id>` navigation.
const DETAIL_BATCH_SIZE = 100;
const REPAGE_MS = 6 * 60 * 60 * 1000; // re-page a persisting failure at most every 6h
const DEADMAN_MS = 26 * 60 * 60 * 1000; // no successful run in >26h → page

// 2026-09-25 — a DELIVERED haul's detail was frozen at first fetch. The
// 2026-08-03 repair re-details a completed-view row only while its stored status
// is not yet 'Delivered'; once it is, nothing ever asks MRC about it again. So a
// correction MRC makes to a delivered haul's units can never reach the mirror,
// and anything reading the mirror (INV-INBOUND-PLAUSIBLE, the inbound bridge)
// holds the uncorrected figure for ever. Measured live: H-138391 / H-139774 —
// the two impossible Woodland hauls OPEN-ITEMS BS-1 is waiting on MRC to fix —
// were last detailed 2026-09-08 / 09-09 and have not been re-read since, while
// BS-1 said "the hourly scrape then re-details" and the invariant digest re-sent
// them daily. Recently delivered hauls are now re-read at most once per
// interval, bounded to the window in which MRC still corrects a haul.
//
// The same window and cadence apply to the two Materials__c feeds (processed,
// outbound), which were fetched ONCE per record by `detail_fetched_at IS NULL`
// alone — a Materials record has no terminal status to key on (it is recorded
// after the fact and stays 'Active'), so the window is keyed on its business
// dates instead. See `materialsRedetailWhere`.
export const DELIVERED_REDETAIL_INTERVAL_MS = 24 * 60 * 60 * 1000;
export const DELIVERED_REDETAIL_WINDOW_MS = 45 * 24 * 60 * 60 * 1000;

export type Logger = (level: 'info' | 'warn' | 'error', message: string) => void;
const noopLog: Logger = () => undefined;

/**
 * 2026-09-25 (Bill: "fix the processed and outbound feeds too") — which listed
 * Materials__c mirror rows the detail pass (re-)reads: never-detailed rows, plus
 * rows whose business date is inside DELIVERED_REDETAIL_WINDOW_MS and whose
 * detail is at least DELIVERED_REDETAIL_INTERVAL_MS old. Before this the
 * processed / outbound detail was fetched once, ever, so an MRC correction to a
 * record's units (the H-138391 class, on the inbound side) could never reach
 * `processed_units_daily` or the outbound comparisons. Every mirror column is
 * MRC-sourced (no Vision-edited field lives on these tables), so a re-read
 * overwrites nothing a person entered; `site_id` keeps its never-null-out guard.
 */
function materialsRedetailWhere(
  listedIds: readonly string[],
  now: Date,
  businessDate: 'processed_date' | 'shipment_date',
): Prisma.MymrcProcessedMirrorWhereInput & Prisma.MymrcOutboundMirrorWhereInput {
  const since = new Date(now.getTime() - DELIVERED_REDETAIL_WINDOW_MS);
  return {
    id: { in: [...listedIds] },
    OR: [
      { detail_fetched_at: null },
      {
        detail_fetched_at: { lt: new Date(now.getTime() - DELIVERED_REDETAIL_INTERVAL_MS) },
        OR: [{ entry_date: { gte: since } }, { [businessDate]: { gte: since } }],
      },
    ],
  };
}

// ── Pure decision helpers (unit-tested directly) ─────────────────────────────

/** 0 listed where the previous successful run listed >0 ⇒ anomaly (status=error). */
export function isZeroAnomaly(listedCount: number, prevSuccessfulListed: number | null): boolean {
  return listedCount === 0 && prevSuccessfulListed !== null && prevSuccessfulListed > 0;
}

/**
 * Cross-tick paging dedup (the worker is spawned per tick). Page on the LEADING
 * EDGE of a failure (prior run had a different status) or if the same failure
 * has persisted past the re-page interval.
 */
export function decidePage(
  prior: { status: SyncRunStatus; started_at: Date } | null,
  failingStatus: SyncRunStatus,
  now: Date,
  repageMs: number = REPAGE_MS,
): boolean {
  if (!prior) return true;
  if (prior.status !== failingStatus) return true;
  return now.getTime() - prior.started_at.getTime() >= repageMs;
}

/**
 * ADR-0133 — how many CONSECUTIVE `error` runs of one site+feed a page costs.
 *
 * ADR-0037 Q3 is "has the system tried to self-heal first? Page on crash-loop,
 * not first restart." The MyMRC sync retries every hour at no cost, so a single
 * failed tick is a log line, not a buzz. Before this, `error` paged on the
 * LEADING EDGE — the first failure after any healthy run — and `ntfy.ts`
 * documented a promotion to `high` "after 3 consecutive" that no caller ever
 * performed: the seam was real, nothing drove it, and the comment read as a
 * shipped feature for as long as it existed.
 */
export const ERROR_PAGE_AFTER = 2;
/** Consecutive `error` runs at which the page is promoted to `high`. */
export const ERROR_ESCALATE_AFTER = 3;

/**
 * Grade an `error` run from the trailing run window.
 *
 * `recent` is the site+feed's prior runs, MOST RECENT FIRST, excluding the run
 * being graded (its ledger row is written after the paging decision). The streak
 * therefore counts this run plus the unbroken run of `error` rows behind it.
 *
 * The count comes from `mymrc_sync_runs` and NOT from a process-local counter
 * for the reason ADR-0130 records at length: `scripts/mymrc-scrape.mjs` is a
 * fresh child process every hour, so any in-memory streak is 1 forever.
 *
 * Deliberately keyed on `status === 'error'` rather than "not ok": a
 * `stale_mirror` or `auth_failed` tick between two errors is a DIFFERENT
 * condition with its own page and its own grade, and folding them together
 * would let one alert's escalation be driven by another alert's failures.
 */
export function decideErrorPage(recent: readonly { status: SyncRunStatus }[]): {
  page: boolean;
  priority: 'default' | 'high';
  streak: number;
} {
  let streak = 1; // the run being graded
  for (const run of recent) {
    if (run.status !== 'error') break;
    streak += 1;
  }
  if (streak < ERROR_PAGE_AFTER) return { page: false, priority: 'default', streak };
  return { page: true, priority: streak >= ERROR_ESCALATE_AFTER ? 'high' : 'default', streak };
}

/**
 * ADR-0147 D2 — consecutive `contract_drift` runs of one site+feed before it pages.
 *
 * 2026-12-06 00:00 PST Woodland `processed` and `outbound` each got one
 * "getItems: response body was not JSON" from the portal, paged `high` twice for
 * the one cause, and both feeds were green at 01:00. A drift that is real
 * survives the next hourly run; one that is the portal's midnight hiccup does not.
 * The page fingerprint is per SITE (`fingerprint.contractDrift`), so the sibling
 * feeds that drift on the same portal change are absorbed by the 24 h cooldown.
 */
export const DRIFT_PAGE_AFTER = 2;

/** Grade a `contract_drift` run from the trailing run window, MOST RECENT FIRST. */
export function decideDriftPage(recent: readonly { status: SyncRunStatus }[]): {
  page: boolean;
  streak: number;
} {
  let streak = 1;
  for (const run of recent) {
    if (run.status !== 'contract_drift') break;
    streak += 1;
  }
  return { page: streak >= DRIFT_PAGE_AFTER, streak };
}

/** Active mirror ids no longer present in the latest full list. */
export function computeDisappearedIds(
  activeIds: readonly string[],
  listedIds: readonly string[],
): string[] {
  const listed = new Set(listedIds);
  return activeIds.filter((id) => !listed.has(id));
}

/** Split ids into bounded-concurrency chunks. */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  const step = Math.max(1, size);
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += step) out.push(items.slice(i, i + step));
  return out;
}

/**
 * Map a MyMRC site-discriminator display name to a DR3-Vision site code. Real
 * values are `Recycling_Center_Lookup__r.Name` (hauls) / `Account__r.Name`
 * (materials) = "DR3 Eugene" / "DR3 Woodland". Site scoping now happens on the
 * DATA, not the login (ADR-0057 D1): the single admin session sees ALL records,
 * so each mirror row is attributed to a site from this field on the DETAIL pass
 * (recon B §6 — the old per-site loop mis-attributed every row to the first
 * site). Returns null for an unrecognized/blank name; the row's `site_id` then
 * stays NULL (unresolved-until-detail) rather than being force-attributed.
 */
export function siteCodeFromDiscriminator(name: string | null | undefined): SiteCode | null {
  if (!name) return null;
  const n = name.toLowerCase();
  if (n.includes('eugene')) return 'eugene';
  if (n.includes('woodland')) return 'woodland';
  return null;
}

/** Resolve a site code to its `sites.id`, or null when unknown/unresolved. */
export type SiteIdResolver = (code: SiteCode | null) => string | null;

/** Build a code→id resolver from the preloaded site rows (one query per run). */
export function makeSiteIdResolver(sites: readonly { id: string; code: string }[]): SiteIdResolver {
  const byCode = new Map(sites.map((s) => [s.code, s.id]));
  return (code) => (code ? (byCode.get(code) ?? null) : null);
}

// ── Per-feed adapter (concrete Prisma types stay inside the closures) ────────

interface FeedAdapter {
  feed: FeedName;
  /** Upsert every listed id: create new (first/last_seen=seenAt), touch last_seen + un-disappear existing. */
  upsertListed(ids: readonly string[], seenAt: Date): Promise<number>;
  /** Set disappeared_at=at for active rows whose id is not in keepIds. */
  markDisappeared(keepIds: readonly string[], at: Date): Promise<number>;
  /**
   * Among listed ids, which mirror rows still lack a detail fetch — paired with
   * the row's business external id (may be null before the first detail fetch) so
   * a failure can be logged against BOTH the Salesforce record id and the human
   * MyMRC id (H-…/M-…) when it is already known.
   */
  idsNeedingDetail(listedIds: readonly string[]): Promise<DetailTarget[]>;
  /** Map + persist one already-fetched record's detail (stamps detail_fetched_at). */
  applyDetailRecord(record: SfRecord, at: Date): Promise<void>;
}

/** A record awaiting a detail fetch: Salesforce record id + (best-known) external id. */
interface DetailTarget {
  id: string;
  externalId: string | null;
}

function toJson(v: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(v ?? null)) as Prisma.InputJsonValue;
}

// The list-pass mirror operations are GLOBAL (site-independent): the single
// admin session lists ALL records regardless of site, so `site_id` is UNKNOWN at
// list time and is set to NULL on create, then derived + stamped on the DETAIL
// pass from the record's discriminator (recon B §6). `markDisappeared` /
// `idsNeedingDetail` are therefore global too — a per-site filter would mis-scope
// against the global id set.

/**
 * Both haul feeds share `mymrc_hauls_mirror`. `feed` selects which VIEW this
 * adapter speaks for, which matters only for disappeared-detection.
 */
function haulsAdapter(
  prisma: PrismaClient,
  resolveSiteId: SiteIdResolver,
  feed: 'hauls' | 'haulsCompleted' = 'hauls',
  now: Date = new Date(),
): FeedAdapter {
  const model = prisma.mymrcHaulsMirror;
  return {
    feed,
    async upsertListed(ids, seenAt) {
      for (const id of ids) {
        await model.upsert({
          where: { id },
          // site_id intentionally omitted → NULL until derived on the detail pass.
          create: { id, first_seen_at: seenAt, last_seen_at: seenAt },
          update: { last_seen_at: seenAt, disappeared_at: null },
        });
      }
      return ids.length;
    },
    async markDisappeared(keepIds, at) {
      // ── TWO VIEWS, ONE MIRROR: "not in this list" ≠ "gone" ─────────────────
      // `docking_appointments_rc` lists hauls while they are SCHEDULED;
      // `completed_hauls` lists them once DELIVERED. Neither view is the whole
      // set, so an unscoped sweep lets each feed declare the other's records
      // vanished — and the active view (≈73 rows) completes every hour, so it
      // would stamp all ~7,190 delivered hauls on every run.
      //
      // That over-marking is PRE-EXISTING (ADR-0070) and harmless today only
      // because `inbound-bridge.ts` deliberately ignores `disappeared_at` — its
      // header says so. It stops being harmless the moment a second feed reads
      // the same mirror, so each feed is now scoped to the statuses its own view
      // can actually contain.
      //
      // A NULL status is excluded by `notIn`/`in` semantics, which is the
      // money-safe direction: a haul we have not detail-fetched yet is never
      // declared gone on the strength of a list it may not belong to.
      const scope =
        feed === 'haulsCompleted'
          ? { status: { in: ['Delivered'] } }
          : { status: { notIn: ['Delivered'] } };
      const r = await model.updateMany({
        where: { disappeared_at: null, id: { notIn: [...keepIds] }, ...scope },
        data: { disappeared_at: at },
      });
      return r.count;
    },
    async idsNeedingDetail(listedIds) {
      // ── 2026-08-03: a detail is NOT forever ─────────────────────────────────
      // Detail used to be fetched once per row (`detail_fetched_at IS NULL`),
      // which froze status/units at first-detail time. A haul detailed while
      // SCHEDULED then keeps `status='Confirmed'`, 0 units, permanently — even
      // after MRC delivers it and the `completed_hauls` view starts listing it.
      // Measured live 2026-08-03: 34 delivered window hauls (~3,600 units) sat
      // frozen as Confirmed/0 for up to 12 days; the whole "MRC hasn't marked
      // them delivered" O-3 diagnosis was this artifact. Membership in the
      // completed view IS evidence the stored status is stale, so a row listed
      // here whose status is not yet 'Delivered' (or never detailed, status
      // NULL included — Prisma `not` excludes NULL) must be re-detailed to
      // absorb the transition and its unit counts. The ACTIVE view keeps the
      // null-only filter: re-detailing every scheduled haul hourly would be
      // pure detail-load with nothing to absorb.
      //
      // 2026-09-25 — and a Delivered detail is not forever either: see
      // DELIVERED_REDETAIL_*. The fourth branch re-reads a recently delivered
      // haul once its detail is a day old, so an MRC unit correction lands
      // within a day instead of never. Bounded by delivery date so the whole
      // 1,200-row history is not re-read daily (~450 rows in the window today,
      // ~5 batched POSTs a day).
      const redetailBefore = new Date(now.getTime() - DELIVERED_REDETAIL_INTERVAL_MS);
      const deliveredSince = new Date(now.getTime() - DELIVERED_REDETAIL_WINDOW_MS);
      const where =
        feed === 'haulsCompleted'
          ? {
              id: { in: [...listedIds] },
              OR: [
                { detail_fetched_at: null },
                { status: null },
                { status: { not: 'Delivered' } },
                {
                  detail_fetched_at: { lt: redetailBefore },
                  OR: [
                    { recycler_reported_delivery_date: { gte: deliveredSince } },
                    { docking_appointment_date: { gte: deliveredSince } },
                  ],
                },
              ],
            }
          : { id: { in: [...listedIds] }, detail_fetched_at: null };
      const rows = await model.findMany({
        where,
        select: { id: true, external_haul_id: true },
      });
      return rows.map((r) => ({ id: r.id, externalId: r.external_haul_id }));
    },
    async applyDetailRecord(record, at) {
      const row: HaulMirrorRow = mapHaulRecord(record);
      const siteId = resolveSiteId(siteCodeFromDiscriminator(row.recycler_name));
      await model.update({
        where: { id: record.id },
        data: {
          external_haul_id: row.external_id,
          status: row.status,
          type: row.type,
          rate_id: row.rate_id,
          recycler_name: row.recycler_name,
          recycler_account_id: row.recycler_account_id,
          transporter_name: row.transporter_name,
          collection_site: row.collection_site,
          collection_source: row.collection_source,
          commodity: row.commodity,
          container_type: row.container_type,
          program_unit_count: row.program_unit_count,
          non_program_unit_count: row.non_program_unit_count,
          unpaid_consumer_dropoff_units: row.unpaid_consumer_dropoff_units,
          docking_appointment_date: row.docking_appointment_date,
          docking_appointment_at: row.docking_appointment_at,
          door: row.door,
          recycler_reported_delivery_date: row.recycler_reported_delivery_date,
          transporter_reported_delivery_date: row.transporter_reported_delivery_date,
          unit_count_at_unload: row.unit_count_at_unload,
          units: row.units,
          weight_lbs: row.weight_lbs,
          retrac_id: row.retrac_id,
          payload: toJson(row.payload),
          detail_fetched_at: at,
          // Only stamp a RESOLVED site — never overwrite with NULL (keeps a prior
          // attribution if a later fetch can't classify the row).
          ...(siteId ? { site_id: siteId } : {}),
        },
      });
    },
  };
}

function processedAdapter(
  prisma: PrismaClient,
  resolveSiteId: SiteIdResolver,
  now: Date = new Date(),
): FeedAdapter {
  const model = prisma.mymrcProcessedMirror;
  return {
    feed: 'processed',
    async upsertListed(ids, seenAt) {
      for (const id of ids) {
        await model.upsert({
          where: { id },
          create: { id, first_seen_at: seenAt, last_seen_at: seenAt },
          update: { last_seen_at: seenAt, disappeared_at: null },
        });
      }
      return ids.length;
    },
    async markDisappeared(keepIds, at) {
      const r = await model.updateMany({
        where: { disappeared_at: null, id: { notIn: [...keepIds] } },
        data: { disappeared_at: at },
      });
      return r.count;
    },
    async idsNeedingDetail(listedIds) {
      const rows = await model.findMany({
        where: materialsRedetailWhere(listedIds, now, 'processed_date'),
        select: { id: true, external_materials_id: true },
      });
      return rows.map((r) => ({ id: r.id, externalId: r.external_materials_id }));
    },
    async applyDetailRecord(record, at) {
      const row: ProcessedMirrorRow = mapProcessedRecord(record);
      const siteId = resolveSiteId(siteCodeFromDiscriminator(row.account_name));
      await model.update({
        where: { id: record.id },
        data: {
          external_materials_id: row.external_id,
          type: row.type,
          account_name: row.account_name,
          account_id: row.account_id,
          materials_status: row.materials_status,
          bol_id: row.bol_id,
          entry_date: row.entry_date,
          processed_date: row.processed_date,
          program_unit_count: row.program_unit_count,
          non_program_unit_count: row.non_program_unit_count,
          units: row.units,
          weight_lbs: row.weight_lbs,
          retrac_id: row.retrac_id,
          payload: toJson(row.payload),
          detail_fetched_at: at,
          ...(siteId ? { site_id: siteId } : {}),
        },
      });
    },
  };
}

function outboundAdapter(
  prisma: PrismaClient,
  resolveSiteId: SiteIdResolver,
  now: Date = new Date(),
): FeedAdapter {
  const model = prisma.mymrcOutboundMirror;
  return {
    feed: 'outbound',
    async upsertListed(ids, seenAt) {
      for (const id of ids) {
        await model.upsert({
          where: { id },
          create: { id, first_seen_at: seenAt, last_seen_at: seenAt },
          update: { last_seen_at: seenAt, disappeared_at: null },
        });
      }
      return ids.length;
    },
    async markDisappeared(keepIds, at) {
      const r = await model.updateMany({
        where: { disappeared_at: null, id: { notIn: [...keepIds] } },
        data: { disappeared_at: at },
      });
      return r.count;
    },
    async idsNeedingDetail(listedIds) {
      const rows = await model.findMany({
        where: materialsRedetailWhere(listedIds, now, 'shipment_date'),
        select: { id: true, external_materials_id: true },
      });
      return rows.map((r) => ({ id: r.id, externalId: r.external_materials_id }));
    },
    async applyDetailRecord(record, at) {
      // `vendor` (Outbound_Vendor_Name__c) is a LIST-ONLY column absent from the
      // record detail — it stays null here until the list pass threads it in
      // (documented follow-up). Everything else comes from the detail record.
      const row: OutboundMirrorRow = mapOutboundRecord(record);
      const siteId = resolveSiteId(siteCodeFromDiscriminator(row.account_name));
      await model.update({
        where: { id: record.id },
        data: {
          external_materials_id: row.external_id,
          type: row.type,
          account_name: row.account_name,
          account_id: row.account_id,
          materials_status: row.materials_status,
          bol_id: row.bol_id,
          vendor: row.vendor,
          entry_date: row.entry_date,
          shipment_date: row.shipment_date,
          program_unit_count: row.program_unit_count,
          non_program_unit_count: row.non_program_unit_count,
          weight_lbs: row.weight_lbs,
          retrac_id: row.retrac_id,
          payload: toJson(row.payload),
          detail_fetched_at: at,
          ...(siteId ? { site_id: siteId } : {}),
        },
      });
    },
  };
}

function adapterFor(
  feed: FeedName,
  prisma: PrismaClient,
  resolveSiteId: SiteIdResolver,
  now: Date = new Date(),
): FeedAdapter {
  if (feed === 'hauls' || feed === 'haulsCompleted') {
    return haulsAdapter(prisma, resolveSiteId, feed, now);
  }
  if (feed === 'processed') return processedAdapter(prisma, resolveSiteId, now);
  return outboundAdapter(prisma, resolveSiteId, now);
}

// ── One site+feed run ────────────────────────────────────────────────────────

export interface SyncFeedContext {
  prisma: PrismaClient;
  /** List transport (record ids per feed). */
  client: PortalClient;
  /** Batched getRecordWithFields transport for the detail pass (record-fields-client). */
  recordFields: RecordFieldsClient;
  site: SiteCode;
  feed: FeedName;
  pager?: Pager;
  log?: Logger;
  now?: () => Date;
  /** Record-ids per getRecordWithFields POST (default 100). */
  detailBatchSize?: number;
  /** Per-run correlation id. Defaults to a fresh crypto.randomUUID when omitted. */
  runId?: string;
  /**
   * How far the feed's newest business record may lag, in BUSINESS DAYS, before the
   * run is recorded `stale_mirror` instead of `ok` (ADR-0130 D6; default:
   * `DEFAULT_MAX_BUSINESS_DAYS` in freshness.ts). Was `freshnessMaxAgeMs`, a
   * calendar-hour window — a feed carrying one row per business day cannot be graded
   * in calendar hours without calling three ordinary Mondays a freeze.
   */
  freshnessMaxBusinessDays?: number;
}

export interface SyncFeedResult {
  site: SiteCode;
  feed: FeedName;
  status: SyncRunStatus;
  rowsListed: number;
  rowsUpserted: number;
  detailsFetched: number;
  error: string | null;
}

/**
 * Run a single site+feed sync. Never throws — every terminal condition is
 * captured as a status + a ledger row, and paging (auth/drift/zero) is deduped
 * against the prior run.
 */
export async function syncFeed(ctx: SyncFeedContext): Promise<SyncFeedResult> {
  const pager = ctx.pager ?? ntfyPager;
  const log = ctx.log ?? noopLog;
  const nowFn = ctx.now ?? ((): Date => new Date());
  const started = nowFn();
  const batchSize = ctx.detailBatchSize ?? DETAIL_BATCH_SIZE;
  const runId = ctx.runId ?? randomUUID();
  // Prefix every line of this run with its correlation id so a run's logs and its
  // ledger row (which persists the same `run_id`) join without timestamp guessing.
  const tag = `run=${runId} ${ctx.site}/${ctx.feed}`;

  const siteRow = await ctx.prisma.site.findUnique({
    where: { code: ctx.site },
    select: { id: true },
  });
  if (!siteRow) throw new Error(`mymrc-sync: site code "${ctx.site}" not found`);
  const siteId = siteRow.id;
  // Preloaded code→id map for deriving each mirror row's site on the detail pass
  // (global pull, site-on-data — recon B §6). One query per run.
  const resolveSiteId = makeSiteIdResolver(
    await ctx.prisma.site.findMany({ select: { id: true, code: true } }),
  );

  // The trailing run window, most-recent-first. `[0]` is the `prior` the
  // ADR-0038 cross-tick dedup has always used; the tail is the consecutive-
  // failure streak the ADR-0133 `error` grade reads. One query, not two.
  const recentRuns = await ctx.prisma.mymrcSyncRun.findMany({
    where: { site_id: siteId, feed: ctx.feed },
    orderBy: { started_at: 'desc' },
    take: ERROR_ESCALATE_AFTER - 1,
    select: { status: true, started_at: true },
  });
  const prior = recentRuns[0] ?? null;
  const lastOk = await ctx.prisma.mymrcSyncRun.findFirst({
    where: { site_id: siteId, feed: ctx.feed, status: 'ok' },
    orderBy: { started_at: 'desc' },
    select: { rows_listed: true },
  });

  let status: SyncRunStatus = 'ok';
  let rowsListed = 0;
  let rowsUpserted = 0;
  let detailsFetched = 0;
  let error: string | null = null;

  async function pageOnce(
    kind: Parameters<Pager['page']>[0]['kind'],
    fp: string,
    message: string,
  ): Promise<void> {
    if (!decidePage(prior, status, nowFn())) return;
    await pager
      .page({ kind, site: ctx.site, feed: ctx.feed, message, fingerprint: fp })
      .catch(() => undefined);
  }

  /**
   * ADR-0133 — the `error` page, graded on the consecutive-failure streak
   * instead of the leading edge (ADR-0037 Q3). The escalation publishes under
   * its OWN fingerprint: re-using `mymrc-error:*` would hand the promotion to
   * the 6 h cooldown window the `default` page claimed an hour earlier, so the
   * `high` page would be suppressed by the very page it escalates.
   */
  async function pageErrorStreak(message: string): Promise<void> {
    const verdict = decideErrorPage(recentRuns);
    if (!verdict.page) {
      log(
        'warn',
        `mymrc-sync: ${tag} first failure in this streak - NOT paging yet, the next hourly run decides (ADR-0037 Q3)`,
      );
      return;
    }
    await pager
      .page({
        kind: 'error',
        site: ctx.site,
        feed: ctx.feed,
        message: `${message}\n\n${verdict.streak} consecutive failed run(s) of ${ctx.site}/${ctx.feed}.`,
        fingerprint:
          verdict.priority === 'high'
            ? fingerprint.errorSustained(ctx.site, ctx.feed)
            : fingerprint.error(ctx.site, ctx.feed),
        priority: verdict.priority,
      })
      .catch(() => undefined);
  }

  /**
   * ADR-0147 D2 — drift pages only when it survives the next hourly run, under a
   * per-SITE fingerprint so one portal change is one page, not one per feed.
   */
  async function pageDriftStreak(message: string): Promise<void> {
    const verdict = decideDriftPage(recentRuns);
    if (!verdict.page) {
      log(
        'warn',
        `mymrc-sync: ${tag} first contract-drift run in this streak - NOT paging yet, the next hourly run decides (ADR-0147 D2)`,
      );
      return;
    }
    await pager
      .page({
        kind: 'contract_drift',
        site: ctx.site,
        feed: ctx.feed,
        message: `${message}\n\n${verdict.streak} consecutive contract-drift run(s) of ${ctx.site}/${ctx.feed}.`,
        fingerprint: fingerprint.contractDrift(ctx.site),
      })
      .catch(() => undefined);
  }

  try {
    const adapter = adapterFor(ctx.feed, ctx.prisma, resolveSiteId, started);
    const { ids, complete } = await ctx.client.fetchListRecordIds(ctx.feed);
    rowsListed = ids.length;

    if (isZeroAnomaly(ids.length, lastOk?.rows_listed ?? null)) {
      status = 'error';
      error = `zero-anomaly: 0 listed where previous successful run listed ${lastOk?.rows_listed}`;
      log('error', `mymrc-sync: ${tag} ${error}`);
      await pageOnce('zero_anomaly', fingerprint.zeroAnomaly(ctx.site, ctx.feed), error);
      return finalize();
    }

    rowsUpserted = await adapter.upsertListed(ids, started);
    // Disappeared-detection is a WHOLE-SET operation: `markDisappeared` stamps
    // every active mirror row NOT in `ids`. Running it against a WINDOWED page
    // (the transport only returns the first Aura window when the feed exceeds one
    // page — Haul_Request__c/Materials__c routinely do) would mass-mark the unseen
    // tail as disappeared and drop those (billing-relevant) hauls from
    // `expected_loads`. So it runs ONLY when the list is proven COMPLETE. On a
    // partial page we skip it (never over-mark; a truly-removed record simply
    // stays active until a complete list is seen — the money-safe direction). The
    // windowed history is drained into the mirror by the backfill worker.
    if (complete) {
      await adapter.markDisappeared(ids, started);
    } else {
      log(
        'warn',
        `mymrc-sync: ${tag} list WINDOWED (${ids.length} ids, hasMoreData) — disappeared-detection SKIPPED to avoid over-marking the unseen tail`,
      );
    }

    // Detail pass — BATCHED getRecordWithFields (record-fields-client): chunk the
    // still-null ids ≤batchSize, one direct POST per chunk, map+upsert each
    // returned record. A logged-out session throws AuthFailedError (fatal for the
    // run, existing behavior); per-id ERRORs (FLS/deleted) and transport gaps stay
    // NULL and retry next run — the same money-safe retry as before, no longer racy.
    const needDetail = await adapter.idsNeedingDetail(ids);
    const externalById = new Map(needDetail.map((t) => [t.id, t.externalId]));
    const optionalFields = optionalFieldsForFeed(ctx.feed);
    for (const group of chunk(
      needDetail.map((t) => t.id),
      batchSize,
    )) {
      const { records, errors } = await ctx.recordFields.fetchRecordFields(group, optionalFields);
      for (const [, record] of records) {
        await adapter.applyDetailRecord(record, started);
        detailsFetched += 1;
      }
      for (const e of errors) {
        const extId = externalById.get(e.recordId) ?? '(unfetched)';
        log(
          'warn',
          `mymrc-sync: ${tag} detail record=${e.recordId} external=${extId} ${e.state} (retry next run): ${e.message}`,
        );
      }
    }

    if (ctx.feed === 'hauls') {
      await feedExpectedLoads(ctx.prisma, siteId, ctx.site, started, (lvl, msg) =>
        log(lvl, `${tag} ${msg}`),
      );
    }

    // FRESHNESS GATE — the run did not throw, but did it leave the mirror CURRENT?
    // `ok` used to answer only the first question, which is how 9 days of frozen
    // processed/outbound mirrors recorded 216 consecutive successful runs. The
    // measurement is deliberately independent of anything this run counted:
    // listed/upserted/detail counts all looked healthy throughout that freeze.
    // A freshness query that THROWS leaves mirror currency unknown. Unknown is
    // not `ok` — it fails the run loudly, with the cause attributed so it is not
    // mistaken for a scrape/transport fault.
    let freshness;
    try {
      freshness = await measureFeedFreshness({
        prisma: ctx.prisma,
        feed: ctx.feed,
        now: started,
        ...(ctx.freshnessMaxBusinessDays === undefined
          ? {}
          : { maxBusinessDays: ctx.freshnessMaxBusinessDays }),
      });
    } catch (e: unknown) {
      throw new Error(
        `freshness measurement failed (mirror currency UNKNOWN, not assumed ok): ${describe(e)}`,
      );
    }
    if (freshness.stale && freshness.newest && freshness.ageMs !== null) {
      status = 'stale_mirror';
      error =
        `mirror not current: newest ${ctx.feed} record is ` +
        `${freshness.newest.toISOString().slice(0, 10)} ` +
        `(${(freshness.ageMs / 86_400_000).toFixed(1)}d behind); ` +
        `listed=${rowsListed} details=${detailsFetched} complete=${complete}`;
      log('error', `mymrc-sync: ${tag} ${error}`);
      return finalize();
    }

    log(
      'info',
      `mymrc-sync: ${tag} ok — listed=${rowsListed} details=${detailsFetched} complete=${complete}`,
    );
    return finalize();
  } catch (err) {
    // ADR-0133 — `describe` is the boundary: EVERY branch turns the caught error
    // into text through it, and it redacts. `err.message` was read directly here
    // before, which is how a `locator.fill: Timeout 45000ms exceeded` login
    // failure could carry the same header block as the Aura POST that leaked.
    if (err instanceof AuthFailedError) {
      status = 'auth_failed';
      error = describe(err);
      await pageOnce('auth_failed', fingerprint.authFailed(ctx.site), error);
    } else if (err instanceof PortalContractDriftError) {
      status = 'contract_drift';
      error = describe(err);
      await pageDriftStreak(error);
    } else {
      status = 'error';
      error = describe(err);
      await pageErrorStreak(error);
    }
    log('error', `mymrc-sync: ${tag} FAILED (${status}) — ${error}`);
    return finalize();
  }

  async function finalize(): Promise<SyncFeedResult> {
    // Run-ledger row ALWAYS (D4). A ledger-write failure must NEVER be swallowed
    // silently: catch ANY throw, log it with its error class + full run context so
    // a wedged ledger is diagnosable, and still return the run result.
    try {
      await ctx.prisma.mymrcSyncRun.create({
        data: {
          site_id: siteId,
          feed: ctx.feed,
          started_at: started,
          finished_at: nowFn(),
          status,
          rows_listed: rowsListed,
          rows_upserted: rowsUpserted,
          details_fetched: detailsFetched,
          // ADR-0133 — redact AT THE SINK as well as at `describe`. The column
          // comment claimed "never contains credentials" for months while
          // nothing enforced it; `redactSecrets` is idempotent, so a value that
          // arrived clean is unchanged and one that did not cannot be stored.
          error: error === null ? null : redactSecrets(error),
          run_id: runId,
        },
      });
    } catch (e: unknown) {
      log(
        'error',
        `mymrc-sync: ${tag} LEDGER WRITE FAILED (${errorClass(e)}) status=${status} listed=${rowsListed} — ${describe(e)}`,
      );
    }
    return {
      site: ctx.site,
      feed: ctx.feed,
      status,
      rowsListed,
      rowsUpserted,
      detailsFetched,
      error,
    };
  }
}

// ── Hauls → expected_loads (operational queue) ───────────────────────────────

async function feedExpectedLoads(
  prisma: PrismaClient,
  siteId: string,
  site: SiteCode,
  scrapedAt: Date,
  log: Logger,
): Promise<void> {
  // Only site-attributed, detail-fetched hauls feed a site's expected_loads: the
  // global list pass leaves `site_id` NULL until the detail pass derives it, so
  // filtering by `site_id` naturally excludes not-yet-classified rows.
  const rows = await prisma.mymrcHaulsMirror.findMany({
    where: {
      site_id: siteId,
      disappeared_at: null,
      external_haul_id: { not: null },
      docking_appointment_at: { not: null },
    },
    select: {
      external_haul_id: true,
      docking_appointment_at: true,
      collection_site: true,
      transporter_name: true,
      program_unit_count: true,
    },
  });
  const hauls: ScrapedHaul[] = [];
  for (const r of rows) {
    if (!r.external_haul_id || !r.docking_appointment_at) continue;
    hauls.push({
      external_mymrc_haul_id: r.external_haul_id,
      expected_arrival_at: r.docking_appointment_at,
      // Real collection-site name (Collection_Site__c) is the join key against
      // `sources.name` (recon B §7 — the old code used Rate_ID__c and matched
      // nothing). Unmatched names persist as source_name_at_sync with a null FK.
      source_name: r.collection_site ?? '(unknown MyMRC collection site)',
      transporter_name: r.transporter_name,
      // Billing-authoritative program-unit count (Recycler_Program_Unit_Count__c).
      expected_unit_count: r.program_unit_count,
      bol_number: null,
      scheduled_at_mymrc: r.docking_appointment_at,
    });
  }
  await upsertScrapedHauls({ prisma, site, hauls, scrapedAt, log });
}

// ── Whole-site run + deadman ─────────────────────────────────────────────────

export interface SyncSiteContext {
  prisma: PrismaClient;
  client: PortalClient;
  recordFields: RecordFieldsClient;
  site: SiteCode;
  pager?: Pager;
  log?: Logger;
  now?: () => Date;
}

/**
 * Run EVERY feed for one site, sequentially (shared session).
 *
 * Iterates `FEED_NAMES` rather than a literal list. That is load-bearing: on
 * 2026-07-31 the `haulsCompleted` feed was added to the type, the bindings and
 * the adapters — and did not run, because this loop and the deadman below both
 * carried their own hardcoded `['hauls', 'processed', 'outbound']`. A feed that
 * exists but is never iterated is indistinguishable from a feed that was never
 * added, and the sync reports a clean run either way.
 */
export async function syncSite(ctx: SyncSiteContext): Promise<SyncFeedResult[]> {
  const out: SyncFeedResult[] = [];
  for (const feed of FEED_NAMES) {
    out.push(
      await syncFeed({
        prisma: ctx.prisma,
        client: ctx.client,
        recordFields: ctx.recordFields,
        site: ctx.site,
        feed,
        ...(ctx.pager ? { pager: ctx.pager } : {}),
        ...(ctx.log ? { log: ctx.log } : {}),
        ...(ctx.now ? { now: ctx.now } : {}),
      }),
    );
  }
  return out;
}

/**
 * Deadman: for each site+feed, page once (deduped) when no successful run has
 * completed in >26h — catches a wedged/stopped container. Called each cron tick.
 */
export async function checkDeadman(args: {
  prisma: PrismaClient;
  sites: readonly SiteCode[];
  pager?: Pager;
  now?: () => Date;
  log?: Logger;
}): Promise<void> {
  const pager = args.pager ?? ntfyPager;
  const now = (args.now ?? ((): Date => new Date()))();
  const log = args.log ?? noopLog;
  for (const site of args.sites) {
    const siteRow = await args.prisma.site.findUnique({
      where: { code: site },
      select: { id: true },
    });
    if (!siteRow) continue;
    // FEED_NAMES, not a literal — see syncSite: a feed missing from a hardcoded
    // list is silently never checked, and a deadman that never checks a feed is
    // exactly as useful as no deadman.
    for (const feed of FEED_NAMES) {
      const lastOk = await args.prisma.mymrcSyncRun.findFirst({
        where: { site_id: siteRow.id, feed, status: 'ok' },
        orderBy: { started_at: 'desc' },
        select: { started_at: true },
      });
      // Only page once a baseline exists (a feed that has never succeeded yet is
      // not a deadman — that is a first-run / config state, surfaced elsewhere).
      if (!lastOk) continue;
      if (now.getTime() - lastOk.started_at.getTime() < DEADMAN_MS) continue;
      const hrs = Math.round((now.getTime() - lastOk.started_at.getTime()) / 3.6e6);
      log('error', `mymrc-sync: DEADMAN ${site}/${feed} — last success ${hrs}h ago`);
      await pager
        .page({
          kind: 'deadman',
          site,
          feed,
          message: `No successful MyMRC ${feed} sync for ${site} in ${hrs}h (threshold 26h).`,
          fingerprint: fingerprint.deadman(site, feed),
          // ADR-0130 §6 re-graded `deadman` from a 6 h repeat to 12 h: Q3 is
          // satisfied by construction (26 h of self-heal has already elapsed), so
          // a half-day repeat is the right cadence. Derived from the matrix so the
          // grade and the code cannot drift apart.
          cooldownMs: GRADE_BY_KIND.deadman.cooldownMs,
        })
        .catch(() => undefined);
    }
  }
}

/**
 * Turn a caught error into storable/loggable/publishable text.
 *
 * ADR-0133 — this is the redaction boundary for this module. A Playwright error
 * is a TRANSCRIPT, not a message: `apiRequestContext.post: Timeout 45000ms
 * exceeded` renders the request headers of the call it was making, and the
 * `cookie:` header of an authenticated Aura POST is a live Salesforce session.
 */
function describe(err: unknown): string {
  return redactSecrets(describeRaw(err));
}

function describeRaw(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  return JSON.stringify(err);
}

/** Error class/constructor name for diagnostics (e.g. 'PrismaClientKnownRequestError'). */
function errorClass(err: unknown): string {
  if (err instanceof Error) return err.name || err.constructor.name;
  return typeof err;
}
