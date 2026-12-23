# Open items register

The single live list of everything HANGING — operator actions, decisions
waiting on Bill or a stakeholder, and accepted-residual code follow-ups.
Started 2026-07-10 (post-stack-sweep, pre-AP-go-live). Any session that
finishes work with a loose end appends it here; any session that closes one
marks it **DONE (date)** and moves it to the bottom section. Sibling docs:
`docs/QUESTIONS.md` (design questions), `docs/handoffs/` (session context),
`CHANGELOG.md` (what shipped).

**Kelsey's availability ENDED 2026-08-08. That deadline has passed.** It was
extended one week from 8/1 by Bill's renegotiated transfer (2026-07-19, rollup §
preamble); no further extension was taken. **Everything that was blocked on her
is now blocked with NO OWNER** — AK-4 (Layer B commodity reconciliation rules),
F-3 in 0.AI (the entered-vs-derived cross-check rule), S-10, and her AP routing
row (§1 O-13, deactivate rather than delete). Each of those needs a new owner or
an explicit decision to drop it; none has been re-dated or re-assigned. Read any
item below that names Kelsey as a dependency in that light.

---

## 0.NM — 2026-12-23 bonus pay calendar ran out; 2027 Paycom calendar (ADR-0019.8)

- NM-1 (this PR): verified-open-because `origin/main` `d028be1` has only `bonus_pay_periods_2026.csv` (last period
  ends 2026-12-21) and no migration for later periods. Production was loaded directly on 2026-12-23 at about 00:45
  PT. After deploy: migration recorded as applied, still 26 periods for 2027 per site and 52 audit rows labelled
  `migration:adr-0019.8`.
- NM-2 (**needed live before Monday 2027-01-04 07:00 PT**): sign-off stays on **Tuesday** of pay week (Bill,
  2026-12-23); the close stays Monday 07:00. Built in #337 (ADR-0019.8 Am.1). Payroll confirmed on 2026-12-23 that
  Tuesday 09:30 gives enough time. If Sunday 2027-01-03 is missed, merge by 06:00 PT Monday 2027-01-04; a deploy must
  never cross the 07:00 PT Monday close.
- NM-3 (**OPEN, due before 2027-12-20**): load the 2028 pay calendar by hand (new migration plus seed CSV). The 2027
  calendar ends 2027-12-19 and nothing will warn anyone: an automatic warning was offered and **declined by Bill on
  2026-12-23**. Do not build one without asking him again.
- NM-4 (this PR, decided by Bill 2026-12-23): annual totals count by payroll year (`period_year`). Verified-open-because
  `aggregates.ts` on `d028be1` selected periods by the calendar year of `period_start`. Not changed: the "This year"
  tab on the period history list still filters by start date, so period 1 shows there under the previous year.
- NM-5 (**answered by Payroll 2026-12-23**): period 8 is paid Friday 2027-04-16, not Thursday 2027-04-15. Payroll wants
  an Excel file (employee code, name, amount); Bill decided the same day to send it beside the signed PDF. Both are in
  ADR-0019.8 Am.2. After deploy: both sites show 2027-04-16 for period 8, with 2 audit rows labelled
  `migration:adr-0019.8-am2`.
- NM-6 (**offered and declined by Bill, 2026-12-23**): a failed Monday close keeps its current behavior. No new alert
  and no retry beyond the existing one (6 attempts, 30 minutes apart, that morning). Do not build either without asking
  him again. Known effect: the first alert for a failed close is Tuesday 09:30 PT, at the deadline, and an admin has to
  close the period by hand (operator runbook, "Close cron didn't transition a period").
- NM-7 (**OPEN, manual check, Monday 2027-01-04 at 07:05 PT**): period 1 of 2027 should be `pending_signatures` at both
  sites. If either is still `draft`, the retries may still close it; otherwise close it by hand.
- NM-8 (**OPEN, needed before Tuesday 2027-01-05 09:00 PT**): employee codes. On 2026-12-23, 4 of 13 active Woodland
  processors had no employee number in Vision (Eugene: 0 of 3), and nobody has confirmed that the numbers on file are
  the Paycom employee codes. Vision accepts 4 digits only. A missing or shared code is left blank and named in the
  email.
- NM-9 (**OPEN, defect found 2026-12-23, separate PR**): a corrected and re-signed period is never emailed to Payroll.
  Verified-open-because `unlockMonthForAmendment` keeps `payroll_sent_at`, nothing clears `payroll_attempt_at`, and
  `claimDeliveryAttempt` needs both to be null. No period in production has ever been amended (0 rows, 0 audit rows).
  Until fixed, send an amended report by hand. The fix must also mark the Excel file as a replacement with full amounts,
  so that Payroll does not load both.
- NM-10 (**OPEN, same PR as NM-9**): the failure alerts say to re-send from the manager portal, but no such action exists.

## 0.NL — 2026-12-20 a sampled trace header could make GlitchTip store a transaction (ADR-0022 Am.4)

- NL-1 (this PR): verified-open-because `origin/main` `3d56ced` set `tracesSampleRate: 0` in
  `src/lib/observability/sentry.ts` (browser and server) and `@sentry/core` 10.66 `hasSpansEnabled` is
  `tracesSampleRate != null`, with an inherited sampled parent winning in `tracing/sampling.js`. Key removed,
  every transaction dropped; regression tests pin the SDK predicate.
- NL-2: live proof after deploy = served image sha equals the merge sha, and a live request with a sampled
  `sentry-trace` header adds no transaction to GlitchTip project 26 (counts only).

## 0.NK — 2026-12-12 transient upstream failures paged `high` (ADR-0147)

- NK-1 (this PR): verified-open-because `pageRunFailure` was called from the poll's catch on every failed run;
  `ap_poll_runs` shows one isolated `error` at 2026-12-11 19:01 PST, which paged. Now pages at 3 in a row.
- NK-2 (this PR): verified-open-because `pageOnce('contract_drift', fingerprint.contractDrift(site, feed))` paged on
  the leading edge per feed; `mymrc_sync_runs` shows Woodland processed/outbound drift at 00:00 PST 2026-12-06 and
  `ok` at 01:00. Now pages on the 2nd consecutive drift run, one fingerprint per site.
- NK-3: proof after deploy is the code and tests above plus the live image sha; neither condition was induced in
  production (that would mean breaking Graph or the portal).

## 0.NJ — 2026-12-09 auto-rejected duplicates never mailed (ADR-0136 Am.2 follow-up)

- NJ-1 (this PR): verified-open-because `sendDecisionEmail` audited the stamp with `actor_user_id: req.decided_by`
  and 7 of 7 `auto_rejected_duplicate` audit rows (2026-11-05 to 2026-11-30 PT) carry `mail: "failed"`. The stamp
  audit now uses `auditActor()`. Tests enforce the users FK in the auto-reject suite.
- NJ-2 (**DONE 2026-12-09**): Bill chose "no re-send, mark handled" (popup 06:17 PST). All 7 marked filed out of
  band ~06:20 PST in one transaction, one audit row each (ADR-0129 BN-1 precedent); digest predicate returns 0.
  `decision_mail_sent_at` stays NULL (no mail was sent). Fix merged in #330 (`cb80641`).

## 0.NI — 2026-11-30 client IPs stored in GlitchTip (ADR-0022 Am.3)

- NI-1 (**DONE 2026-11-30**): verified-open-because project 26 held 54 events with `user.ip_address` (latest
  4:02 PM PST) while `scrubEvent` on `origin/main` `b7e6378` already reduced `user` to `{id}`; GlitchTip's ingest
  (`apps/event_ingest/api.py` `get_ip_address`) injects the request IP after the SDK. Server `scrub_config` with
  `sensitive_keys: ["ip_address"]` set on all 16 SVdP projects 5:24 PM PST; public-ingest sentinel stored `[Filtered]`.
- NI-2 (**DONE 2026-11-30**): 86 stored addresses (54 in project 26, 32 in Helix mobile project 4) removed by
  explicit id in one transaction with count assertions; re-scan: 0 real addresses in any SVdP project.
- NI-3 (this PR): `beforeSendTransaction` shares the scrub; tests for the IP shapes.

## 0.NH — 2026-11-30 staff mailbox in GlitchTip breadcrumb URLs (ADR-0022 Am.2)

- NH-1 (**DONE 2026-11-30**, this PR): verified-open-because GlitchTip issue 12078 held an event from release
  `d3403e0` (10:55 AM PST) whose breadcrumb `data.url` carried a Graph `/users/<mailbox>/` path; `scrubUrl` on
  `origin/main` d3403e0 only replaced 32+ char base64url segments. Fixed per ADR-0022 Amendment 2 (#327 `f9a6b3b`).
- NH-2 (**DONE 2026-11-30**): live proof first: `f9a6b3b` live 1:39 PM PST; a sentinel event built by the image's own
  scrubber with a Graph `/users/<mailbox>/` breadcrumb (plain and `%40`) was stored in project 26 with both URLs
  `/users/[redacted]/...`, no `@`/`%40` anywhere, request.url query-free, transaction `[redacted]`. Then the 52 stored
  events with a mailbox in a breadcrumb URL (43 in issue 12078, 9 in 12082; the 52nd arrived 1:13 PM PST from
  `d3403e0`, before deploy) were deleted by explicit id in one transaction with a count assertion. Re-check: 0
  events fleet-wide with `@`/`%40` in a breadcrumb URL. Both issues keep their other events (23 and 14).
- NH-3 (accepted residual): request paths lose record ids and UUIDs in GlitchTip; use the event's user.id,
  time and route shape, or the app's own audit rows, to find the record.

---

## 0.NG — 2026-11-30 cron daemons silent to GlitchTip (ADR-0146)

- NG-1 (**DONE 2026-11-30**, this PR): verified-open-because no cron service in `docker-compose.yml` on
  `origin/main` 0cfce26 loaded `obs.env`, no `scripts/*.mjs` referenced Sentry/GlitchTip, and the live cron
  containers had no `GLITCHTIP_DSN` (noc-master COVERAGE.md 2026-11-30). Fixed per ADR-0146.
- NG-2 (open, owner noc-master/Watch): nobody is notified of a new project-26 issue or a down heartbeat monitor;
  GlitchTip has no alert rules for them (ADR-0146 D7). Fleet alerting work, not this repo.
- NG-3 (accepted residual): daily and weekly crons have no missed-fire monitor (GlitchTip heartbeat interval cap
  86400 s, check-ins discarded); they rely on failure capture and the ADR-0092 / ADR-0019.4 watchdogs.
- NG-4 (open, operational): `ap-poll` and `workbook-sync` sit behind compose profiles; confirm each deploy
  recreates them (or recreate with `--profile ap --profile workbook-sync`), else they keep the old image.
- NG-5 (open, needs its own ADR + review): token-level deny-by-default `scrubText` (ADR-0146 D4b). Stronger than
  the regex rules; changes app event titles/grouping in project 26.

---

## 0.NF — 2026-11-22 SVdP public ntfy.sh fallback removed (ADR-0145)

- NF-1 (**DONE 2026-11-22**, this PR): verified-open-because the five publishers and two host scripts named in
  ADR-0145 still had a public `ntfy.sh` leg on `origin/main` d44377a. Removed; see CHANGELOG 2026-11-22.
- NF-2 (accepted residual): a full `ntfy.barnardhq.com` outage now silences DR3 pages for its duration (ADR-0145
  Consequences). No owner needed unless Bill wants a second self-hosted path.

---

## 0.HF — 2026-11-10 Woodland "tap the haul, nothing happens" (ADR-0074 Am.2) — **#319, #321 (cb76fd9), #322 (e73ddc5) and #323 (73eab21) MERGED and DEPLOYED (last two 2026-11-12, before noon PT); real-iPad checks at Woodland still open (HF-1, HF-3, HF-5); HF-2/HF-4/HF-6/HF-7 open**

- HF-1 (fix, this PR): the pinned block leads with actionable cards, and the confirm panels scroll on screen when
  they open. Verified on a local iPad-sized WebKit only. Still to do: merge, deploy, then a real Woodland iPad check.
- HF-2 (open): which card was actually tapped on 2026-11-10 is unproven. `DeadEndBeacon` counts renders, not taps.
  Add a tap-on-inert beacon so the next report of this kind can be answered from data.
- HF-3 (**merged #321 cb76fd9, deployed 2026-11-11 4:40 PM PT**, PR-1 `fix/hf3a-session-ended-checkin-20261111`, ADR-0144): when the session expires with a
  page open, tapping Yes on a check-in got `LoadAccessError 401` and the card showed the "card changed" copy (3 more
  such 401s from the hauls page after #319). The check-in actions now return their refusals, each failure class has
  its own sentence, and a signed-out operator gets a "Sign in again" control and `?next=` back to the same screen.
  Still to do: real-iPad check.
- HF-4 (open, investigating): beacons stopped after the 2026-11-10 deploy. Cause not known yet; until it is, a drop
  in beacon counts is not evidence that the inert-card taps stopped.
- HF-5 (**merged #322 e73ddc5, deployed 2026-11-12 10:56 AM PT; live /sw.js carries the legacy-queue purge**, PR-4 `fix/sw-no-server-action-replay-20261111`, ADR-0006 Am.1, Bill approved 2026-11-11):
  the service worker replayed failed server actions from its own queue, with whatever session was live at replay
  time. It now sends them straight to the network and, when the new worker activates, deletes the old queue
  without sending it. Still open: a real-iPad check owned by Bill and the floor:
  1. On a floor iPad, take the update: wait for "update available" and tap Reload (ADR-0027).
  2. Open a test load at the BOL stage. Turn on **airplane mode**. Tap Continue (an action with no offline
     queue). Expect the floor error screen, not silence.
  3. Still offline, on a test load at the stacks stage, add one stack. Expect the "queued" banner.
  4. Turn airplane mode off and let the queue drain. Then fully close Safari and reopen the app (this restarts the
     worker, which is when the old code re-sent its queue).
  5. In the manager portal: the stacks load has exactly one new stack, and the BOL load did **not** move past BOL
     on its own. Anything from step 2 landing without a fresh tap is a failure.
- HF-6 (open, owner Aegis): the service worker's PHOTO queues (`dr3-photo-mint`, `dr3-photo-confirm`,
  `dr3-photo-put` in `src/app/sw.ts`) still replay failed requests from the worker, under whichever session cookie
  is live at replay time (and on iPad Safari every time the worker starts). Same class of problem as HF-5; left
  alone on purpose in PR-4 so that PR changes one thing. The app's own photo queue in `offline-queue.ts` already
  carries the capture-time grant and AUTH_EXPIRED parking.
- HF-7 (open, Terry's PR-3 lane; not in PR-4): floor callers that still need #321-style outcome classification
  for a failed server action. `stage-bol`, `stage-decision` and `stage-door` have no `catch`, so a failure lands
  on `src/app/operator/error.tsx`. `stage-reject`, `stage-weight` and `void-load-panel` show the raw `e.message`
  (on iPad Safari that is "Load failed"). The reconcile and held-by surfaces need the same review.
- HF-8 (**merged #323 73eab21, deployed 2026-11-12 11:20 AM PT**, ADR-0022 Am.1): browser errors from the tablets
  were never captured (no build-time DSN, and CSP `connect-src` blocked GlitchTip). Done: `NEXT_PUBLIC_GLITCHTIP_DSN`
  set in CHAD-HQ `.env` (backup `.env.bak-20261112`), live CSP allows `https://errors.barnardhq.com`, served chunk
  contains it, and a synthetic error thrown on the live /login arrived in GlitchTip project 26 as
  `dr3 synthetic browser test [digits] [email]` with only a User-Agent header, no cookies, no user (issues 12076,
  12077, 12079 resolved). Still open: a GlitchTip project rate limit on project 26 (Watch/Jesse); the in-app cap is
  per tab and resets on reload. Supersedes C-7.

---

## 0.HE — 2026-11-06 Woodland self-approved held count — **incident note written; baseline NOT independently verified**

- `docs/2026-11-06-woodland-held-count-self-approval.md`. Open: an independent Woodland physical count (885 → 362),
  rotate `NEXTAUTH_SECRET`, decide on a pending-hold alert.

---

## 0.HD — 2026-11-06 managers approve held counts with their floor PIN (ADR-0072 Am.2) — **DEPLOYED (e2db898); Morena + Janette linked 2026-11-06; live iPad approval still unverified**

- **Follow-ups PR (2026-11-06):** locked-out PIN now answers `423 pin_locked` (own message); a link whose operator moved site, changed
  role or was deactivated is refused at use (`no_floor_pin`) while still counting as the same person. **Still open:** scan for other people holding both an operator and a manager account (a
  self-approval by Janette's manager login of her own operator count happened 12:50 PM PST before linking).
- **Link procedure (done for Woodland; repeat for any other pair):** link each manager who also has a floor operator account, by exact user id, dry run first:
  `docker exec dr3-vision-app node scripts/link-floor-pin.mjs --actor=<admin-id> --manager=<manager-id> --operator=<operator-id>`
  then the same with `--apply`. Woodland: Morena Gomez and Janette Tomas. Read the ids from `users`; never link by name.
- **Then:** one approval on the Woodland iPad with a linked manager's floor PIN, and confirm the audit row's
  `pin_verified_user_id` names their operator account.
- **Residual:** linkage correctness rests on the admin; five wrong approval PINs also lock that person's floor
  sign-in (one PIN, one counter) — the iPad now says "locked" instead of "wrong PIN". A pending hold still raises no alert.

---

## 0.HC — 2026-11-06 held counts could never be approved (ADR-0072 Am.1) — **DEPLOYED (#313, 2026-11-06 09:49 PST); all 5 holds resolved (1 approved, 4 discarded as duplicates)**

- **Done:** the Woodland holds were resolved from `/dashboard/woodland/held-counts`. See 0.HE for the self-approval found
  there.
- **Residual, no owner yet:** a pending hold raises no alert. The floor-PIN question was decided by Bill on
  2026-11-06: link the manager account to the person's operator account (see 0.HD, ADR-0072 Am.2).

---

## 0.CH — 2026-10-29 negative inventory, again: root cause + permanent fix (ADR-0143) — **BUILT ON A BRANCH, NOT DEPLOYED; Bill decides deploy + repair**

Bill: _"this can't be a recurring issue - we have tried to make this right way too many times."_ Measured
2026-10-29 8:10–8:55 AM PDT, read-only:

- **Woodland: program −247, non-program +644, total +397.** Eugene is not negative (751, but static: no feed).
- **Every input leg matches MyMRC.** Inbound equals the hauls mirror exactly; stripped equals the MyMRC
  processed mirror week by week.
- **What happened:** non-program units were processed as program 09-15 → 10-08 (17 of 19 days had
  non-program processed = 0). Since 10-09 the daily split equals intake, so the −247 is frozen.
- **Why the earlier fixes did not stop it:**
  - the only write-time guard (`closeProcessedUnitsDay`) never runs at Woodland (0 of 33 days closed in Vision);
  - two pages still print the raw pool (`loads-inventory`, iPad Today);
  - the daily `INV-POOL-NON-NEGATIVE` page says "do not count" while the tile says "a count resets the floor",
    and there is no way to correct a split.

Plan: `docs/plans/2026-10-29-inventory-negative-permanent-fix.md` (items 0–11; Mercer builds, Ryan verifies,
Jesse checks visibility).

- **CH-1 — DONE 2026-10-29:** Bill answered B1–B5 (ADR-0143 § Bill's decisions). B2: "a non program unit is
  always non program - the total is what matters". B3: the Woodland floor is mixed, so the repair is an
  adjustment, not a count. The MyMRC question for Rick is not being sent.
- **CH-2 — BUILT (branch `fix/adr0143-negative-inventory`, not deployed):** plan items 1–2. One on-hand
  presenter, both raw pages fixed, COR checks both pools, one remedy everywhere.
- **CH-3 — BUILT (same branch, not deployed):** plan items 3–6. Migration `20260870_adr0143_inventory_exceptions`,
  the sixth leg, the pool guard on every writer (MyMRC bridges via the 10-min sweep), onset/7-day pages + digest
  line, the in-app exception page (born pilot, surface `inventory_exceptions`).
- **CH-4 — FOR BILL: deploy.** A deploy rebuilds the app and updates the dock iPads; clear the dock first. On the
  first 10-minute sweep after deploy the Woodland program exception opens and Bill gets ONE `high` page on
  `dr3-vision-system` (expected, not a new incident).
- **CH-5 — FOR BILL: the repair.** After deploy and the exception exists:
  `docker exec dr3-vision-app node scripts/propose-woodland-pool-repair.mjs` (dry run), then `--apply` on Bill's
  word. It proposes 247 non-program → program dated 10-08; Bill approves it on the exception page. Not run.
- **CH-6 — FOR BILL: ramp.** The exception page is born pilot (admins only). Ramp `inventory_exceptions` for
  Woodland from `/admin/rollout` when managers should act on it (B4).
- **CH-7 — FOR BILL: the split convention (plan item 7).** The close page now shows the program units available
  each day. Proposed wording for the Woodland workbook / MyMRC entry, not in force: "record program processed
  only up to the program available that day; anything processed beyond it is non-program". Bill words it; the
  site applies it.
- **CH-9 — 2026-10-29 post-deploy: the pool-check sweep shipped dead; lasting fix in review.** It rode the
  profile-gated `workbook-sync` daemon, which the deployer never recreates (live `COMPOSE_PROFILES=ap`), so the
  container kept a July image. Recreated by hand on CHAD; the Woodland program exception opened at 11:38 PDT.
  Fix: own default-profile service `inventory-pool-check` (branch `fix/adr0143-pool-check-daemon`). After that
  deploy, confirm `dr3-vision-inventory-pool-check` exists, is on the new image, and logs `pool-check complete`.
- **CH-11 — repair script fixed to read the last CLOSED day (same branch).** On 10-29 the first version refused
  because it read the live mid-day floor (+138: today's intake in, today's processing not yet). CH-5's command is
  unchanged; it now prints `measuredOnClosedDay`.
- **CH-12 — DECIDED 2026-10-29 (Bill), built on `fix/adr0143-hide-split-while-exception-open`:** while a pool
  has an OPEN exception, Loads & inventory and the iPad Today hub hide both pool figures, keep the total, and link
  the exception; the split reappears when it is resolved. Mid-day (program 138 / total 782 on 10-29) no longer
  contradicts the exception.
- **CH-14 — repair dry run refused live ("positions are 33 min old"); fix on the CH-12 branch (PR #311).** The
  guard stamped `computed_at` only on changed rows, so a quiet site looked stale no matter how often the sweep
  ran. Every guard run now stamps the window. After that deploy, CH-5's dry run should print 247 and
  `measuredOnClosedDay` = yesterday.
- **CH-13 — DECIDED 2026-10-29 (Bill: the CH-12 rule applies wherever the split is shown), built on
  `fix/adr0143-ch13-split-hidden-everywhere`:** the floor tile, the overview card and the daily report hide both
  pools while a pool is negative or an exception is open, keep the total, and link the exception (tile / card;
  the report is staff mail and does not link the pilot page). Case 1 now keeps the total on those surfaces.
- **CH-10 — residual, not fixed here:** `dr3-vision-workbook-sync` is still hand-managed (profile-gated, never
  recreated by the deployer), so its daemon script can drift from `main` again. The workbook-sync engine itself
  runs inside the app and is current; only the thin daemon is stale-prone. Bill decides whether `workbook-sync`
  joins `COMPOSE_PROFILES` (ADR-0049 kept it an operator action).
- **CH-8:** 30-day hold, no new exception at Woodland after CH-5 and CH-7 (Ryan). Close 0.CH only after that.
- **Side finding — fixed 2026-10-29:** 0.CG below read "IN REVIEW (not merged)" though PR #307 merged as
  `d4a5e12` on 2026-10-14; its header and CG-1 now say so.

---

## 0.CG — 2026-10-14 AP intake auto-reject of already-approved invoices (ADR-0136 Am. 2, PR #307) — **MERGED `d4a5e12` 2026-10-14 (status corrected 2026-10-29); CG-2 still open**

- **CG-1 — DONE: PR #307 merged as `d4a5e12` on 2026-10-14** (verified on `origin/main` 2026-10-29; the app image
  built 2026-10-14 carries it, per ADR-0143's live-bundle check). Revised after Ryan's independent review: rejects only on invoice number + confirmed
  vendor (or + identical file) or a forwarded approval mail; never on the file alone; capped at 10 per poll; a
  post-commit mail throw is reported as rejected. Merge/deploy is Bill's call.
- **CG-2 — FOR BILL / AP (do not change data): invoice 6761 has now been approved THREE times.** Request
  `f05b98dc-88aa-4c84-9ef0-e50973ea69c7` (received 2026-10-13 3:50 PM PT in the re-forward batch, approved
  2026-10-14 2:12 PM PT, decision mail sent) matches the two earlier approvals of 6761 already listed under BX-8,
  `041a0316-c927-4d4e-9f89-9f306703a2de` (2026-09-09) and `751027e4-e79e-4a5a-bb3a-29dbeabbd8ae` (2026-09-17).
  The guard refused it twice (2:00 and 2:11 PM PT), then the approver overrode it with a duplicate-override reason
  (audit `outcome: won`, `duplicate_override.matched_request_ids` = both). Accounting holds a third stamped copy:
  confirm with AP that 6761 was paid once.

---

## 0.CF — 2026-10-09 tunnel token moved to a secret file (fleet audit #13) — **DONE (2026-10-09)**

- **CF-1 — CLOSED 2026-10-09.** `dr3-vision-cloudflared` reads its token via `TUNNEL_TOKEN_FILE` from
  `/opt/cf-tunnel-tokens/dr3-vision-cloudflared/token` (CHAD-HQ, 0400 uid 65532) instead of `TUNNEL_TOKEN`
  from `tunnel.env`. Verified after the switch: one connector with 4 connections and
  `dr3-vision.svdp.us` returning the same 307 as the pre-change baseline; canary removed. See CHANGELOG
  2026-10-09.
- **CF-2 (accepted residual):** `~/.dr3-vision-secrets/tunnel.env` still holds the token at rest (mode
  600), deliberately, as the source copy. Rotation must update both places.

---

## 0.CE — 2026-10-08 AP team submission (ADR-0141) — **LIVE at both sites (2026-10-08 1:55 PM PDT)**

- **CE-1 — CLOSED 2026-10-08 13:55 PDT.** Bill, 13:54 PDT: _"no not pilot go live and make sure
  this is ready to go"_. All four rows (`ap_team_submit` + `ap_team_outcome` × Woodland, Eugene)
  flipped `pilot → live` together by `scripts/one-off/2026-10-08-ap-team-submit-flip-live.mjs`
  (4 audit rows, actor label `system:ap-team-submit-flip`). The admin pilot test submission was
  **skipped** at Bill's direction; the first real team submission is the first end-to-end run, so
  watch its decision mail. Readiness at flip: Woodland managers Morena Gomez + Janette Tomas,
  Eugene managers Kelsey Ruhland, Patrick Dills, Rick Albritton, Shannon Rockwell (all with a
  primary site); 5 active AP approvers; accounting contacts Gloria Salpino, Mary Scott, Yvonne
  Stephens all active.
- **CE-3 (open, Bill):** Daven Stetson is an active `manager` with **no `primary_site_id`**, so
  `teamSubmitAccess` returns `forbidden_site` for him at every site. Set his primary site if he
  should be able to submit.
- **CE-2 (accepted residual):** the submitter may approve their own sub-$1,000 team
  invoice (Bill's Q6 decision, ADR-0141 D5).

## 0.CD — 2026-10-07 Eugene chain swap (ADR-0019.7) — **SHIPPED**

Bill, 18:31 PDT, option "a": Patrick Dills signs Eugene facility (override Bill/Rick); Rick Albritton signs ops
(override Bill). Applied by migration `20260868_adr0019_7_eugene_chain_slot_swap` with an audit row. No Eugene
period had a signature request outstanding. Period 21 (closes 10/13 07:00 PT) goes to Patrick then Rick.

- **CHECK ON 2026-10-13 (no action expected):** Period 21's close sends the facility request to Patrick.
- **For Bill only if it ever arises:** the ADR-0019.3 §2 guard still refuses Patrick on any period holding his own
  entries. Today that means only his 27 historical periods (last entry 2026-01-14). If he is reactivated as a
  processor and you want him to sign periods that pay himself, that means removing the guard, which is a separate
  decision.

---

## 0.CC — 2026-10-07 bonus rate change for 2026-10-13 (ADR-0019.6) — **SHIPPED; daily-report question DECIDED 2026-10-07: leave as is**

Bill approved at 5:12 PM PDT: from Tue 2026-10-13 both sites pay `MAX(units − 60, 0) × $1.00 + MAX(units − 100, 0)
× $0.25`, on days dated 10/13 or later only. Shipped as an effective-dated migration plus a seed CSV change, so
nothing has to be switched on the day. Every pay read now prices each entry by its own `entry_date`
(see ADR-0019.6 for the evidence that no path ever used "today").

- **DONE (2026-10-07):** migration, seed, per-entry-date pricing, tests, docs. Live verification is recorded in
  the CHANGELOG entry.
- **CHECK ON 2026-10-13/14 (no action expected):** the first Period 22 entries price at the new rate on the grid
  and the standings page. "Qualifies above 60 units/day" shows from 10/13.
- **DECIDED 2026-10-07 18:31 PDT — Bill chose "c": leave it as is. ACCEPTED / WON'T CHANGE; do not re-raise.**
  The behaviour as decided: the 8 PM daily report's per-line bonus figure is computed on
  PROCESSED units only (`daily-report.ts`, the ADR-0083 production-quantity reading). The period will lock on
  processed + saves. On a day with saves, the email shows a lower bonus than payroll will pay. Options: price
  that column on paid units (bring it in line with the PDF), or relabel it. Not payroll-affecting either way.
  (Options were offered; Bill chose neither: the column stays processed-only.)
- The 2026-10-06 comparison PDF (`dr3-bonus-compare-ca-or-20261006`) describes the pre-10/13 rules and is
  point-in-time.

---

## 0.CB — 2026-09-25 "are we still ingesting the docs and workbooks" — **ANSWERED: workbook sync exact; doc ingest truthful but 9/11 sources are frozen Outlook copies (ADR-0139 check shipped); retirement table in `docs/plans/workbook-doc-retirement.md`**

Bill, 10:27 PM PDT: _"i hope we are still ingesting the docs and workbooks - in the path to retiring
them all together - where are we on all of that ? That is very critical work"_.

**Measured 10:30–11:00 PM PDT**, from prod Postgres plus Microsoft Graph via the app's own
application credential, which is a second identity independent of the sweep:

- **Workbook sync (Woodland daily log): exact.**
  - Live rev 1239, last edited 5:37 PM PDT by Janette Tomas; `workbook_sources.last_file_ctag`
    is the same revision.
  - The repo parser on the live bytes gives 19 September days, and all 19 match
    `processed_units_daily` on every field.
  - Runs on weekdays, 06:00–20:00 PT, with 0 failures in 5 days.
  - 0–2 rows upserted a day is correct: one close row per business day.
  - Nit: 09-22 carries `M- 191035` (a space) because it is typed that way in the workbook.
- **Document ingestion: truthful, and watching copies.**
  - Live cTag equals Vision's for all 11 sources.
  - 9 of 11 are `root:/Attachments` rev-2 copies, and their originals live in Kelsey's drive.
  - Only the Meeting Notes Log original changed after its copy (08-04, archive-only).
  - The live `Woodland Stockton Transport Log & Trailer List.xlsx` (rev 981, 08-14, Morena
    Gomez) is **not watched**.
  - Janette's TEREX.xlsx, the one live watched file, is untouched since 08-18. The floor enters
    Terex throughput in Vision now: 20 September rows, `source=manager`.
- **Eugene:** no workbook or document source at all.

**Shipped:** ADR-0139, the `snapshot_source` anomaly (the once-a-day check at 08:00–08:29 PT,
`default`, weekly re-page). **Its first page is expected at the first 08:00 PT sweep after
deploy, naming the 9 copies. That page is a real finding, not a regression.**

**For Bill, one line each** (full rows in the plan doc):

- **CB-1 Custody (critical).**
  - Every Woodland daily log lives in Kelsey's personal OneDrive, and each month's file is
    created under her identity (Sept file: 2026-08-31 19:06 PDT).
  - Her availability ended 08-08 (§ 0.AN). Disabling that account, or its retention clock,
    takes the daily log and the October file with it.
  - Decide with SVdP IT where the `DR3/Woodland/Woodland Operations/2026 Daily Logs` folder
    moves (a SharePoint site is recommended), then update `workbook_sources` at
    `/admin/workbook-sync`.
  - **Check on 2026-10-01 that `OCT 2026 DAILY LOG WOODLAND.xlsm` exists.**
- **CB-2** Disable the 5 archive-only copies (Data Tracking, JOURNAL, Meeting Notes Log, Task
  Lists, Machine List (2)) at `/admin/doc-ingest`. They are retired in fact.
- **CB-3** Trailer list: retire the frozen copy, or have the live Transport Log shared with
  `docs-dr3@svdp.us`.
- **CB-4** Staged batches, still unconfirmed: outbound 831 (`/admin/doc-ingest/outbound`),
  expenses 332 (`/admin/doc-ingest/expenses`), Terex maintenance 480 (`/admin/doc-ingest/terex`).
- **CB-5** Commodity tracker: 252 rows cannot leave `staged` because no decide path exists
  (P-46). Retire it, or name an owner.
- **CB-6** Daily-log cutover sequence: flip `eod_review` live (O-3), then Rick's parity
  signoff, then `cutoverWorkbookSync`. `workbook_sync/woodland` has been `pilot` since
  2026-07-08.
- **CB-7** Eugene: where is its spreadsheet? (BT-3)
- **CB-8** AK-5 `sharedWithMe` sunset (2026-11-01). The direction decision was due 2026-10-01.

## 0.CA — 2026-09-25 "sync errors with MyMRC" = a manual backfill's floor gate — **FIXED (gate made exact, own alert kind, hourly inbound + processed bridge windows 10 → 45 d); nothing was blocked**

Bill, 8:41 PM PDT: _"now i am seeing sync errors with MyMRC"_, then _"fix all this please - this is critical"_.

**Where he was seeing it.** One MyMRC error surface existed, and it was one page:
`dr3-vision-system` at 7:47 PM PDT, `[DR3-Vision] MyMRC sync error - admin | inbound-bridge backfill:
LIVE FLOOR DRIFTED for woodland — anchor-safety gate FAILED`. The 0.BZ re-bridge fired it. Every
other place an error could show was checked at 8:45 PM PDT and was clean:

- `mymrc_sync_runs`: 108 runs in 26 h, all `ok`. The last one was 8:01 PM PDT, so `/admin/mrc-scrape` "Last run" read OK.
- `mymrc_backfill_cursors`: every cursor completed in July, with no `error`.
- ntfy.sh fallback topics for all four `dr3-vision*` topics: empty for 12 h.
- scrape container: no warn/error lines. App container: only the designed workbook tolerant-match warning.
- Invariants dry run (`notify:false`): 9 ok / 0 violated.
- `mymrc_reconciliation_queue`: 17 `pending` new-record hauls, the newest from 09-19. This is an ordinary human review queue at `/admin/mymrc/reconcile`, not an error.

**Root cause (two defects):**

1. **The gate could not tell a correct floor move from a bug.** ADR-0059 D5 expected zero movement.
   The 0.BZ re-bridge rewrote 09-15, a day after the 09-14 anchor, so the floor had to move, and it
   paged. The +107 was verified independently against last night's dump
   (`~/backups/postgres/dr3-vision_20260925-090025Z.dump`): H-139112 was mirrored as
   `Delivered 2026-09-15, program 0`, detailed 09-15 3 PM PDT, and it is now program 107
   (unload 107). The other 12 hauls that day are unchanged, and their sum of 1,412 equals the
   rewritten row. The pre-rebridge `inbound_loads` backup differs from live in exactly the 5 rows
   0.BZ lists. Woodland program on-hand 168 → 275 is correct.
2. **The hourly bridge could not see the corrections `73f3002` started absorbing.** The mirror
   re-reads 45 days of delivered hauls, but the inbound bridge windowed on 10. Every correction
   for days 11–45 back would have needed a hand-run backfill, and so another page like tonight's.

**Blocked?** No. The gate is a before/after probe with no cursor, flag, or queue. The only
residue is the page's 6 h cooldown row (`alert_cooldowns` `inbound-bridge-floor-drift`,
expiring 1:47 AM PDT 09-26), which is harmless.

**Fixed** (ADR-0059 Amendment 1):

- The gate now requires the floor to move by exactly what was written on counted days. It uses
  the bridge's per-day `writes[]` and the probe's `inboundSinceDay`, and checks each pool and the
  total in whole tenths. A mis-dated row still fails, as does a counted write that did not land or
  a pool shift.
- A failure pages as `bridge_gate`: "Inventory bridge backfill: floor gate FAILED", `high`,
  clicking through to the site's loads-inventory page. It is no longer "MyMRC sync error".
- The hourly inbound and processed bridges now window on `DELIVERED_REDETAIL_WINDOW_MS`
  (45 d, +1).
- Bridge audit rows carry `before`.

**Open / hand-offs:**

- **CA-1: processed bridge.** The window is aligned in this change. Since `9adb932` the processed
  mirror re-reads 45 days, and `bridgeProcessedToInventory` now windows on the same floor. A dry
  run over 08-11 → 09-25 shows 35 days, all guarded by workbook-owned rows, so zero writes today.
  **Still open. Owner: the next session that touches the processed backfill.**
  `mymrc-processed-bridge-backfill.mjs` still has the old zero-move gate and pages as
  `error` / "MyMRC sync error". The hourly window now absorbs routine corrections, so it should
  rarely be needed. If a post-anchor processed re-bridge is ever run by hand, it will page the way
  tonight's did until the processed bridge also reports `writes[]` and that script gets the
  Amendment 1 gate.
- **CA-2: pre-July inbound history differs from the mirror. Bill decides whether it matters.**
  A full-history dry run (`--dry-run --site=woodland --since=2026-01-01`) would change 140 days
  and insert 8. Only 2 of those days are on or after 07-23 (08-31 and one July day). All of them
  are before the physical anchors, so none of them moves the floor, and no COR has ever been
  filed (`cor_certificates` is empty). Not rewritten, because it rewrites historical inventory.
  Run the backfill only if historical inbound reports must match MRC.
- **Deploy verification:** recorded below once live.

---

## 0.BZ — 2026-09-25 Vision alert review (Bill: _"look at the ntfy server … vision related alerts for the last 48 hours and tell me what the hell is going on and fix whatever the problem is"_) — **3 noise sources FIXED; 1 real defect FIXED; BS-1 CLOSED (MRC had corrected; now absorbed); 2 items need a human**

Window 2026-09-23 6:53 PM → 2026-09-25 6:53 PM PDT, read from the `ntfy` cache on BOS-HQ
(`dr3-vision-system`, `dr3-vision-container`, `dr3-vision-dns`, `chad-hq-backup`,
`vlm-backup`) plus the ntfy.sh fallback topics (all five empty). 20 messages; no Vision
alert on `infrawatch-*` / `noc-alerts`.

| Alert (count)                                                                                                                 | Verdict                                                                                                                                                                                                                   | Fix                                                                                                                                                  |
| ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data invariants: 1 violated` (2 in window, **6 in a row since 09-20**) — INV-INBOUND-PLAUSIBLE, Woodland H-138391 / H-139774 | Known finding, identical daily; waiting on MRC (BS-1)                                                                                                                                                                     | **Digest keyed on its content** (`src/lib/invariants/notify.ts` `digestFingerprint`): unchanged → at most weekly; any new/cleared subject → next run |
| same                                                                                                                          | **Real defect underneath:** a Delivered haul was never re-detailed, so MRC's correction could NEVER reach the mirror — H-138391 last detailed 09-08, H-139774 09-09. BS-1's "the hourly scrape then re-details" was false | **Recently delivered hauls (45 d) are re-read once their detail is 24 h old** (`src/lib/mymrc/sync.ts` `DELIVERED_REDETAIL_*`)                       |
| `Document ingestion - subscription renew failed` (1, 09-24 6:36 AM) — Graph 503                                               | Noise. All 3 drives have been structurally refused 47–64 times (ADR-0097 §2) and never held a subscription; a 503 on a retry is Microsoft failing before it says 403                                                      | Transient Graph failure after a structural refusal is dashboard-only (`src/lib/doc-ingest/subscriptions.ts`)                                         |
| `DNS guard self-check failed` (1, 09-25 12:25 AM) — CF API non-JSON body                                                      | Noise. One Cloudflare blip; next run OK                                                                                                                                                                                   | `ops-monitors` `1e273a5`: page only after 3 consecutive faulted runs                                                                                 |
| `No bonus entries for DR3 Eugene` (1, 09-24 8:00 PM, `high`)                                                                  | **Real.** Eugene has 3 entries every weekday 09-10 → 09-23 and **zero for Thu 09-24**; no app errors that day, so nothing blocked it                                                                                      | Needs a human — **BZ-1**                                                                                                                             |
| `Amendment requested - DR3 Woodland Period 20` (1)                                                                            | Real, working as designed (Janette: Abdul 45.8 → 45)                                                                                                                                                                      | Needs Bill's review at /bonus/amendments — **BZ-2**                                                                                                  |
| `Migration applied` ×2, `Container started` ×2                                                                                | Deploy notices for `d63e554` / `05e16c7`, default priority, as designed                                                                                                                                                   | none                                                                                                                                                 |
| `[DR3-Vision] PG backup OK` ×2, `[VLM] … backup OK` ×6                                                                        | Daily green digests, as designed (VLM included only because it is SVdP-adjacent)                                                                                                                                          | none                                                                                                                                                 |

- **BZ-1 — EUGENE 09-24 BONUS ENTRIES. _Eugene lead / Bill._** Nobody entered Thursday
  2026-09-24 for Eugene (the 3 processors are entered every other weekday). If Eugene worked
  that day, the entries need adding (prior-day correction path), or the period will pay 0 for
  it. If the site was closed, add a `site_holidays` row so the watchdog and the period math
  agree.
- **BZ-2 — Woodland Period 20 amendment** (Abdul Maqsood 45.8 → 45). Bill to approve/deny.
- **BS-1 — DONE (MRC had already corrected both hauls; Vision could not see it until this
  fix).** The first scrape on the new build (7:38 PM PDT 09-25) re-read 312 delivered hauls:
  **H-138391 6,020 → 136 units (331,100 → 7,480 lb), H-139774 4,840 → 88.** Zero Woodland
  mirror hauls now exceed 350. Invariant dry run (`notify:false`) at 7:50 PM PDT:
  **9 ok / 0 violated / 0 unchecked.**
- **Re-bridge of Woodland September `inbound_loads` — DONE 7:47 PM PDT.** Backup
  `svdp-dev:~/backups-adhoc/dr3-inbound-loads-pre-bs1-rebridge-20260925-194736-PT.dump`
  (980 rows). `mymrc-inbound-bridge-backfill.mjs --since=2026-09-01 --site=woodland`:
  21 days, 5 updated, 16 unchanged. Rows changed (program units): 09-03 618→731,
  09-04 6,547→663, 09-09 5,989→1,237, 09-10 912→970, **09-15 1,305→1,412**. The script's floor
  gate exited 1 ("drifted 168→275 program") — **expected, and its own message says so**:
  09-15 is after the 09-14 anchor and 11 days back, just outside the hourly 10-day bridge
  window, so MRC's +107 revision on that day now correctly reaches the floor. Woodland
  program on-hand 168 → **275**; non-program unchanged at 1,339. _(0.CA: that gate's page was the
  "sync errors" Bill saw at 8:41 PM PDT. The +107 was independently verified as H-139112, which
  Vision had frozen at 0 units at delivery. The gate is now exact and has its own title.)_
- **BS-2 is unblocked:** the September Woodland COR no longer carries the phantom ~10,860
  units. Re-check the COR prefill before filing.
- **`processed` / `outbound` detail-once — FIXED 2026-09-25 (Bill 8:26 PM PDT: _"fix the
  processed and outbound feeds too"_).** Both adapters used `detail_fetched_at IS NULL` only
  (`src/lib/mymrc/sync.ts` `processedAdapter` / `outboundAdapter` `idsNeedingDetail`). Now a
  record whose `entry_date` or `processed_date` / `shipment_date` is in the last 45 days is
  re-read once its detail is 24 h old (`materialsRedetailWhere`, same constants as the haul
  fix). Pre-deploy backup
  `svdp-dev:~/backups-adhoc/dr3-materials-mirrors-pre-redetail-20260925-203514-PT.dump`
  (both mirrors + `processed_units_daily`).
- **BZ-3 — first re-read, VERIFIED LIVE (`9adb932`, deployed 9:05 PM PDT 09-25).** Scrape
  9:07 PM PDT re-read **32 processed + 238 outbound** records (before: 0 / 0 every hour);
  all feeds `ok`. The next scheduled scrape (9:40 PM PDT) was `ok` on all four feeds with
  0 / 0 processed / outbound details — the 24 h gate holds, no hourly re-read; the next
  re-read of these rows is the first scrape after ~9:07 PM PDT 09-26. Pre/post snapshot of every in-window row (35 processed, 260 outbound, all
  Woodland) — MRC had changed 8:

  | Record             | Day   | Before (program / non-program) | After              |
  | ------------------ | ----- | ------------------------------ | ------------------ |
  | processed M-185412 | 08-13 | 1,166 / 0                      | 787 / 379          |
  | processed M-187207 | 08-26 | 1,141 / 0                      | 1,106 / 35         |
  | processed M-187371 | 08-27 | 1,263 / 0                      | 868 / 395          |
  | processed M-187567 | 08-28 | 1,106 / 0                      | 1,069 / 37         |
  | processed M-187813 | 08-31 | 859 / 238                      | 847 / 250          |
  | outbound M-186369  |       | 08-20, 165 / 0 (US Mattress)   | **08-19**, 0 / 165 |
  | outbound M-189615  | 09-12 | 0 / 0                          | 2 / 0              |
  | outbound M-188624  | 09-04 | BOL empty                      | BOL 03-02523814    |

  Every processed correction is a program → non-program reclassification; each day's total
  is unchanged. **Downstream totals moved: none.** All five processed days are
  `processed_units_daily` rows with `source='import'` (the ADR-0048 workbook), which the
  bridge never overwrites — dry run `--days=… --site=woodland --dry-run`: `skip=5`, no
  re-bridge needed or possible. For 08-13 / 08-26 / 08-27 / 08-28 **MRC now agrees with the
  workbook** (it was MRC that was wrong). All days are before the 09-14 Woodland anchor, so
  on-hand is untouched either way. The outbound mirror feeds no stored total (C3 audit joins
  on ticket/date, dashboard counts freshness); none of the 3 has a Vision `outbound_materials`
  counterpart. No bonus/payroll data is read from either mirror.
  - **BZ-3a — Woodland 08-31 split disagrees. _Bill._** Vision (workbook import) 859 program
    / 238 non-program; MRC now 847 / 250 — 12 units program vs non-program. Vision's row
    wins by precedence in `processed_units_daily`, and 08-31 is before the 09-14 anchor, so
    today's on-hand is unaffected. Decide which is right; if MRC's, correct the day via the
    ADR-0119 processed-units correction path.

- **Bridge window — CLOSED by `803f398` (0.CA).** The hourly inbound and processed bridges
  were 10 days wide, so a correction the mirror absorbed 11–45 days back needed a hand-run
  backfill. 0.CA widened both to `DELIVERED_REDETAIL_WINDOW_MS` (45 d), matching the
  re-read window.

---

## 0.BY — 2026-09-24 the report named the admin who keyed Eugene's count as its counter — **FIXED + LIVE 2026-09-24 7:23 AM PDT (ADR-0138, `05e16c7`); BY-1 backfill DONE; BY-2 open**

Bill, 2026-09-24 6:22 AM PDT: _"on the eugene production report last night it says Bill
Barnard was the counter - WTF ?"_ The report's Counter row was the snapshot's insert
audit actor — who **keyed** the count, not who counted. Eugene's 09-16 count (`7232d092`)
was counted by Chris R, confirmed by Patrick D, relayed by Rick and keyed by an admin
session (BT-6 below). Fixed in ADR-0138: `counted_by` / `confirmed_by` columns, required
"Who counted?" on the manager count form + route, report row "Counted by" that never
prints the keying account as the counter.

- **BY-1 — backfill of documented counters.** `7232d092` → `Chris R` / `Patrick D`
  (source commit `3a315881`, BT-6). Every other physical row is left NULL — no named
  counter is recorded for any of them (Woodland `04cb7ae2` is "Bill's hard count" in
  chat; `855a23b1`/`6f8ae03b` "crew counted total only"). **Woodland `04cb7ae2` → `Juan`
  DONE 2026-09-24 8:58 PM PDT** (Bill in session: "Juan counted it"), audited update via
  `scripts/one-off/2026-09-24-adr0138-woodland-counted-by-juan.sql`; prior value NULL (in the
  07:27 AM PDT backfill dump and the audit row's `before`). **EXECUTED 2026-09-24 7:27 AM PDT** after the
  deploy (`05e16c7`, app recreated 7:23 AM PDT, migration `20260865_adr0138_count_counted_by`
  finished 7:23:30 AM PDT): backup
  `svdp-dev:~/backups-adhoc/dr3-site_inventory_snapshots-pre-adr0138-backfill-20260924-072713-PT.dump`
  (plus a pre-deploy one at 06:43:51 PT), then
  `scripts/one-off/2026-09-24-adr0138-counted-by-backfill.sql` → 1 row, audit row
  `220f238b` (`system:adr0138-counted-by-backfill`). Rendered read-only through
  `getEodInventorySnapshot` + `renderEodInventoryHtml` inside the live app container for
  report day 09-24: Eugene **"Counted by: Chris R, confirmed by Patrick D · entered by Bill
  Barnard"**; Woodland "Counted by: Not recorded · entered by Bill Barnard".
- **BY-2 — OPEN: ask "Who counted?" on the iPad floor count.** Deferred because the
  kiosk shell updates lazily and a newly required field would 422 counts from devices on
  the old bundle (ADR-0078 D10). Until then floor counts print "Not recorded · entered by
  <operator>". Needs: optional field on `count-client.tsx` + `CountCreate`, EN/ES/UR.

---

## 0.BX — 2026-09-22 equipment names drift on every resolve — **ADR-0135 IMPLEMENTED 2026-09-23 (all 3 phases, BX-1 DONE); BX-2 three trailer pairs merged fleet-wide; BX-3 + BX-6 executed 2026-09-23 1:15 AM PT; BX-7 answered + guard shipped (ADR-0136) + same-file key added 2026-09-23 night (ADR-0136 addendum); BX-2 (48-68) / BX-4 / BX-5 DONE 7:15 AM PT on Morena's answers (0 open equipment requests); BX-8 duplicate approvals await AP; **BX-12 DONE (ADR-0137) — Woodland throughput designated to the Terex, 16 days + 5 alerts moved back off the EQ24 shear**; BX-10 down to 2 pairs for Bill (`3` + `Truck 9` marked Different assets 11:13 PM PT); BX-9 / BX-10 / BX-11 stand** (Bill, 2026-09-22/23)

Bill: _"we can't have staff typing in different equipment with different spellings…
clean and condense the items that this has happened to check the DB"._ Full analysis
and design options: `docs/adr/0135-pick-the-asset-dont-type-it.md`.

- **DONE 2026-09-22 — high-confidence cleanup.** Backup
  `svdp-dev:~/backups-adhoc/dr3-equipment-dedupe-pre-20260922-232239-PT.dump`
  (restore-tested). Merged via `scripts/one-off/2026-09-22-equipment-dedupe-merge.ts`
  (`mergeEquipment`, audited, system actor): `terex`→`Terex`, `161053.`→`161053 —
Freightliner…`, `trailer 32-48`→`32-48 — Trailer 48 Ft…`, `F9`→`F9 — Hyster
Forklift` (ADR-0087 G6). Links 26→26, spend 2,276,253→2,276,253 cents, 0 links on
  merged rows. Active equipment 542→538.
- **BX-1 — DONE 2026-09-23.** Bill approved all three phases (and fleet-wide assets). Shipped per
  ADR-0135 §8; deploy + production verification recorded in CHANGELOG 2026-09-23.
- **BX-2 — 281577 / 282876 / 284460: DONE 2026-09-23** (Bill: trailers move yards → neither yard).
  Each merged into ONE FLEET-WIDE record (the seeded row survives) via `mergeEquipment` —
  record `scripts/one-off/2026-09-23-cross-site-trailer-merge.ts`, backup + evidence in CHANGELOG.
  **`48-68 trailer` — DONE 2026-09-23 7:15 AM PT (Morena: "Yes, this is the same trailer").**
  Its one invoice is United Fleet 6743, subject "Unit #4868", note "DOT on trailer 48-68". Merged
  (`mergeEquipment`) into `4868 — Fruehauf 28 Ft Roll Up Door Trailer`, survivor now FLEET-WIDE
  (was Eugene; serviced in Woodland) — 1 link + 1 resolved request moved, 0 throughput. The merged
  row keeps the name `48-68 trailer`, so that spelling now finds 4868 in every search. The matcher
  rule stays (a dash CAN mean a different trailer; this one didn't).
- **BX-3 — DONE 2026-09-23 (Bill's call): the three work orders posing as assets.**
  `fix trailer 95 and 5308` → merged into `5308 — Great Dane 53 Ft Swing Door Trailer`;
  `Fix and repair trailer: 53489, 5340, 35, 282859…` → merged into `35 — 28 Ft Roll Up
Door Trailer` (both Woodland, `mergeEquipment`, one invoice each repointed). The
  other units are named on each escape-hatch request's resolution note: Woodland's `95`
  is the 2005 Wabash (VLM register G3), **not** Eugene's `95 — Fruehauf` — deliberately
  not linked; 53489 / 5340 / 282859 exist at neither site. `relay order from Aleks` (a
  Grainger past-due notice) names no trailer: deactivated, its invoice left on the
  row. Open questions moved to BX-9.
- **BX-4 — DONE 2026-09-23 7:15 AM PT (Morena: "Green Horizontal baler does not have equipment
  number").** The Eugene row `Green Horizontal baler Topper` IS Woodland's machine: its one invoice is
  Kelliher Machine Works 0174 ($4,005.00) — "To DR-3, 1233 Commerce Ave Suite B+C, Woodland CA",
  job "P.O. Green Baler", "Repair Big Green Baler … hydraulic problem on the top stuffing system …
  make ram lock for main pressing cylinder" (so "Topper" = the top stuffer, not a make). It was
  requested by Morena and filed at Eugene. Janette's request carries the byte-identical PDF
  (sha256 `8bf06d14…`); Morena's is Vision's own 08-24 approval mail forwarded back by AP. Renamed
  via the structured generator to **`Green Horizontal Baler`** (type baler, no unit — not
  "… — Kelliher": Kelliher is the repair shop, and `<x> — <rest>` is read as unit `<x>`), moved
  Eugene → Woodland, both requests resolved onto it. It now carries 3 links = $12,015 — the same
  $4,005 invoice approved three times, which is BX-8's paid-once question, not a new one.
  **Still Gloria's question:** the 08-24 approval is coded to the Eugene site; the machine is
  Woodland's — the GL answer for Kris is Woodland (not changed here: `ap_requests.site_id` is AP's).
- **BX-5 — DONE 2026-09-23 7:15 AM PT (Morena: "EQ 24 is the shear machine. Terex is the terex
  machine no number").** Not merged — two machines. The open request `EQ24 Terex Shredder` was a
  REQUEST, never an asset row. Its approval is Kelliher 0182 + 0183 ($9,902): 0183 ($8,947) reads
  "TAS815 Shredder — repair broken section, build up worn places, hard faced (set 6); RJR shaft
  assemblies", and Kelly's cover mail is about "the shredder shafts" and Powerscreen parts — the
  Terex shredder, so it resolved onto **`Terex`**. 0182 ($955, "replace left side hydraulic
  cylinder on baler + bent ram; change hydraulic hoses") the approver called EQ 21; it is named in
  the resolution note, not given a second link (a link counts the whole $9,902, so a second would
  double it). `Terex` ≠ `EQ24 — Shear Machine` recorded in `equipment_distinct_pairs` (Morena's
  words as the reason) so the duplicates queue never proposes them.
- **Record (BX-2 48-68 / BX-4 / BX-5):** backup
  `svdp-dev:~/backups-adhoc/dr3-equipment-morena-answers-pre-20260923-071127-PT.dump` (`-Fc`, 6
  equipment tables, 81,221 bytes, sha256 `433ba0ba…4cc4842`, mode 600; restore-tested into a scratch
  DB — 578 / 163 / 32 / 354 / 9 / 0 rows = live; scratch dropped). Script
  `scripts/one-off/2026-09-23-morena-equipment-answers.ts --apply`, 7:15:45–7:15:49 AM PDT, actor
  `system:morena-equipment-answers`. Links 163 → 163, invoices 158 → 158, spend $239,486.52 →
  $239,486.52; nothing left on `48-68 trailer`; open equipment requests 3 → **0**. Registry: 578
  rows, 531 active, 13 merged, 4 fleet-wide, 1 distinct pair. 8 audit rows.
- **BX-12 — DONE 2026-09-23 (ADR-0137; Bill approved ~7:20 AM PDT).** Woodland's daily Terex
  readings had been saved on `EQ24 — Shear Machine` since 2026-09-02 6:21 AM PDT: the resolver
  picked the OLDEST `terex`-category row with ANY invoice link, the seed files shears under
  `terex`, EQ24 (07-28) is older than `Terex` (07-30), and that morning EQ24 got its first link
  (Kelliher "Welding the sheer machine").
  - **Code** (`d099b30`, live 8:16 AM PDT, image `sha256:3f59e31d…`): the site's machine is
    DESIGNATED in `site_throughput_machines` (Woodland → `Terex` `7e35a4aa…`, Eugene → none); an
    undesignated site throws (form 503, gap watchdog pages `dr3-vision-system`); every consumer
    reads it — the four inline copies of the proxy are gone. Resolver run against production
    read-only after deploy: Woodland → `Terex` (label "Terex", latest rows 09-22/21/19 on
    `7e35a4aa`, 09-23 meter prefill 3,030.85); Eugene → none (label "Equipment").
  - **Data** (8:17 AM PDT, one transaction, `scripts/one-off/2026-09-23-bx12-throughput-to-terex.ts`,
    actor `system:bx12-throughput-to-terex`; rehearsed rolled-back first): 16 shear days
    (09-02 → 09-22) moved to the Terex; the shear's duplicate 09-01 (182 units, meter
    2,886.25 → 2,895.25 — identical to the Terex's) deleted, its full row kept on the audit
    `delete` entry, the Terex's 09-01 (`f17dd50c`) stands; 5 gap alerts moved. Nothing had been
    entered for 09-23 yet. After: Terex 353 rows 2025-01-02 → 2026-09-22 with an unbroken
    hour-meter chain 08-28 → 09-22 (end 3,030.85); EQ24 0 throughput / 0 gap alerts; table
    354 → 353. Audit: 16 `update` + 1 `delete` (throughput), 5 `update` (gap alerts). Backup
    `svdp-dev:~/backups-adhoc/dr3-bx12-throughput-pre-20260923-081218-PT.dump` (equipment,
    throughput, gap alerts; restore-tested into a scratch PG16: 354 / 9 / 578, EQ24 17 / 5).
  - **Gap-alert verdicts** (recorded on each alert's audit row; the alert table is a
    sent-nudge ledger with no open/resolved state, so there is nothing to "close" and nothing
    was re-sent): **09-01 ARTEFACT** — the Terex had it (entered 09-01 5:17 PM PDT) when the
    09-02 8:30 AM PDT scan asked the shear; that false nudge is what produced the duplicate
    09-01 entry at 5:11 PM PDT. **09-03, 09-04, 09-08 REAL** — nothing on either machine at scan
    time; entered late 09-09 ~3 PM PDT. **09-18 REAL** — still unrecorded (the meter runs
    3,007.75 → 3,007.75 across it, so the Terex probably did not run that day).
- **BX-6 — DONE 2026-09-23 (Bill's call).** `Trailer # 19` (Woodland request) resolved
  onto Eugene's `Trailer #19` (moved yards; the earlier invoice reads "DOT for trailer
  #19 going to Eugene Stores"). `60` merged into `60 — Strick 28 Ft Roll Up Door
Trailer`. `Trailer # 5327` — no 5327 at either site, so created as `5327 — Trailer`
  (Woodland; invoice 6813 gives unit + type, not make/length — rename when known; note
  Eugene has an unrelated `532753 — Strick`, invoiced the same day as 6814). Backup
  `svdp-dev:~/backups-adhoc/dr3-equipment-followups-pre-20260923-010936-PT.dump`;
  record `scripts/one-off/2026-09-23-equipment-followups.ts`; links/invoices/spend
  conserved (163 / 158 / $239,486.52); active equipment 538 → 535; open requests 5 → 3
  (EQ24 + the two green-baler requests, BX-4/BX-5).
- **BX-7 — ANSWERED 2026-09-23 (ADR-0136): invoice 6646 is two requests, not one
  approved twice.** Two different emails from Gloria (AP) with byte-identical PDFs:
  received 2026-08-10 2:40 PM PT / approved 2026-08-13 5:32 AM PT (explanation
  "Calibrate in house scale." — pasted from a Grainger approval two minutes earlier),
  and re-forwarded 2026-09-01 3:27 PM PT _"for approval note correction"_ / approved
  2026-09-02 6:14 AM PT. Both decision mails went to Gloria with Mary on CC. Vision has
  no payment path (GP is keyed by hand), so a double payment is **unlikely** — AP itself
  re-sent it as a correction — but only GP can prove it. **Ask Mary:** United Fleet
  Maintenance invoice 6646 paid once? Guard shipped so it cannot recur silently.
  **2026-09-23 night — the residual is closed (ADR-0136 addendum):** the guard now also
  matches on the sha256 of the invoice FILE (`ap_attachments.sha256`, computed at the
  Approve; every stored file backfilled), so a re-forward whose subject names no number
  is refused too. Replayed against history it catches five doubles the subject key missed —
  Interstate Oil 07-20, Ramos "Invoice(s) Posted" 07-27, Ramos `FW: Ramos/EFuel` →
  IN-0320844 08-14, Xtraction 13423 (13422's PDF) 09-21, Kelliher "Invoice 0174" 09-22 —
  all already on BX-8's list below.
- **BX-8 — AP CHECK: other invoices approved more than once** (scan 2026-09-23, same key
  as the guard, plus identical original-PDF bytes). All Woodland, all decision mails
  sent. Each needs Mary to confirm it was paid once:
  - **Kelliher green baler, $4,005.00 ×3** — Eugene 2026-08-24 10:17 AM PT (Bill);
    Woodland 2026-09-22 11:52 AM PT (Bill, "Resending… provide the invoice date", same
    PDF); Woodland 2026-09-22 9:56 AM PT (Janette — Vision's own approval mail forwarded
    back with a coding question). Also filed to two different sites.
  - **Ramos IN-0320844, $1,902.68 ×3** — 2026-08-11 9:15 AM PT, and twice at 2026-08-14
    1:21 PM PT (Bill), same PDF.
  - **Ramos "Invoice(s) Posted", $1,023.16 ×2** — 2026-07-27 12:01 PM PT (Bill), same PDF.
  - **United Fleet 6739 ($152.10), 6756 ($152.10), 6760 ($1,878.09), 6761 ($96.76 then
    $98.76)** — first forwarded by Mary 09-04..09-09, again by Gloria 09-16; approved again
    2026-09-17 by Janette / Bill. Same PDFs. The strongest double-pay risk on the list.
  - **North West Compacting NW9540, $570.00 ×2** — Mary forwarded twice 08-25 (second:
    "add the EQ number"); approved 08-25 (Janette) and 08-26 (Morena).
  - **Xtraction 13422, $548.10 ×2** — 2026-09-21 1:00 / 1:02 PM PT (Janette); the second
    copy's PDF is byte-identical to invoice 13423's, so check both.
  - **Interstate Oil, 2026-07-20** — same PDF approved 11:30 AM ($403.01) and 11:43 AM PT.
  - **Allied U047M248** — approved 2026-09-18 ($18,020.44, Bill); Vision's approval mail
    for it came back 09-21 with Gloria's note "a vendor statement, we do not pay from
    statements" and was approved 2026-09-22 1:13 PM PT as $392.70 (Morena). Clarify.
- **BX-9 — QUESTIONS (Morena):** which machine was the Grainger "relay order from Aleks"
  for; add Woodland's `95` (2005 Wabash, register G3) to the registry?; are 53489 / 5340
  / 282859 real Woodland trailers (282859 is close to `282876`)?
- **BX-11 — CHECK (Bill, in a browser — could not be done without a sign-in):**
  1. `/admin/ap/equipment-requests` → the next open request (none open as of 2026-09-23 7:15 AM PT)
     → **Find it in the fleet**: results come up ranked, with **Use this one** as the main button.
  2. On the same card, **Add a new asset instead** → pick **Trailer**, unit `161053.` → the name
     preview reads `161053 — Trailer` → Add → it is REFUSED showing `161053 — Freightliner…` with
     **Use this one** and **It's a different asset** (reason required). Press Never mind — do not
     create it.
  3. `/admin/equipment?site=fleet` lists the three fleet-wide trailers.
  4. **Half DONE 2026-09-23 11:13 PM PT:** `3` Fruehauf/Wabash (VLM: two VINs — ADR-0087 is
     about `95`, not `3`; ADR-0135 §8 corrected) and the two `Truck 9`s (ADR-0087 G7) are
     marked Different assets; the queue now shows **2** pairs. Still Bill's: decide `2` and `908`.
     Original item: `/admin/equipment/duplicates` shows 4 pairs (see ADR-0135 §8); mark `3` Fruehauf/Wabash and
     the two `Truck 9`s **Different assets** if they are, and decide `2` and `908`.
  5. Next AP approval that needs the hatch: **Equipment not in list** now asks Type + Unit #.
- **BX-10 — NEW (ADR-0135): work the duplicates queue.** `/admin/equipment/duplicates` lists
  every live pair the matcher flags (short unit numbers on the same kind of asset included). Each
  pair is Merge (survivor + its site) or "Different assets" (reason recorded). Owner: Bill / admin.
- **Accepted residual:** identifier-only names (`1DW1A5321PS807745`, `12BB04252`,
  `SN 31587 Forklift` filed as `vehicle`, `ZHGC FP25`, `Trailer Number #7677`, `5312
trailer`, `53641 trailer`, `trailer 540010`, `Trailer #19`) are left as they are. The
  structured form now stops NEW ones; renaming these (and filling `unit_number`) is an admin edit on
  `/admin/equipment/[id]` whenever someone knows the identity.

## 0.BW — 2026-09-18 four managers could not act as second signer — **FIX SHIPPED; BW-1 (operator confirmation) and BW-2 + BW-3 (decisions) stand** (Bill, 2026-09-18)

Bill relayed that Morena, Janette, Rick and Shannon could not second-sign AP
invoices >= $1,000 "even though the routing configuration says they should be
able to." The configuration was correct and had been since 2026-08-27. The
production record was the tell: of the 38 second approvals ever fulfilled
(2026-07-27 → 2026-09-18), **Bill fulfilled 38** — no routed peer ever signed
one.

Root cause: ADR-0066 moved second-approval authorization to person→person
routing and converted the write and notify legs to the shared resolver, but
left **two read paths** on the superseded per-site `ap_second_approvers` check
— the `secondApproval.eligible` flag from `GET /api/ops/ap/[id]` and the
`awaitingSecondApprovalCount` badge. That table holds one row
(Shannon/`eugene`), so both answered "no" for every eligible peer. The panel
renders behind `{sa?.eligible ? …}`, so the symptom was an **absent button** —
no error, no log line — while the server would have accepted the write.
Full record: `docs/adr/0134-the-panel-that-asked-the-superseded-question.md`.

### Open

- **BW-1 — OPERATOR CONFIRMATION (Bill / the four managers): have one of them
  actually sign one.** The fix is verified in code, in CI, and against the live
  schema, but the only proof that matters is a routed peer seeing the
  Approve/Reject panel and using it. There were **zero** rows in
  `pending_second_approval` at fix time, so there was nothing live to confirm
  against — the next >= $1,000 invoice is the first real test. Ask Morena or
  Janette (Woodland is where the volume is) to confirm the panel appears and
  the badge counts it. If it does not, say so before anyone re-approves through
  Bill.
- **BW-2 — DECISION (Bill): drop `ap_second_approvers`?** It now has **no live
  reader** — one row (Shannon/`eugene`), retained only as a test fixture and to
  keep the legacy checker's tests honest. Dropping the table plus
  `canFulfillSecondApproval` / `activeSecondApproversForSite` /
  `secondApproverSiteLabel` would make this class of drift impossible rather
  than merely deprecated. Deferred out of the incident window, not declined.
- **BW-3 — DECISION (Bill): should a first approver be able to self-fulfil?**
  Observed while fixing, deliberately **not changed**. `resolveSecondApproval`
  authorises admins plus the routed peer, so a non-admin first approver is not
  in their own authorized set — which means the self-fulfilment path built in
  D-M5-3 decision (c) (the re-confirm checkbox + 30-second wait) is reachable
  only by an admin. That is a consequence of ADR-0066's person→person model,
  not of this fix. Tightening it (delete the dead path) or loosening it (let a
  manager self-fulfil with the re-confirm) are both defensible; it is a control
  decision, not an engineering one.

## 0.BV — 2026-09-16 the MyMRC error page carried the session cookie — **CLOSED 2026-09-16 09:02 PT: code fix LIVE (2b76166, ADR-0133), session invalidated, stored copies scrubbed; BV-7 / BV-9 residuals stand** (Bill, 2026-09-16 04:02 PT)

Bill read the page on his phone at 04:02 PT and saw the cookie header in it.

### The finding

The ntfy page `[DR3-Vision] MyMRC sync error - woodland [outbound]` carried
Playwright's full call log for an `apiRequestContext.post: Timeout 45000ms
exceeded` on the Aura list endpoint — **request headers included**. The `cookie:`
header of that authenticated POST is the live Salesforce session for the MyMRC
admin identity: `sid`, `sid_Client`, `oid`, `BrowserId`, `renderCtx`. 1,331
characters.

Four durable copies were created in the same instant:

| copy                                                                | lifetime                            |
| ------------------------------------------------------------------- | ----------------------------------- |
| Bill's phone (push notification)                                    | until dismissed                     |
| `ntfy.barnardhq.com` message cache                                  | 7 days                              |
| `mymrc_sync_runs.error`, run `43301773-4252-4124-ba9d-1d2ae7c7bd81` | forever                             |
| this container's stdout → Alloy → Loki                              | until log rotation / Loki retention |

The 03:01 PT run `d87a0d8c…` failed with `locator.fill: Timeout 45000ms exceeded`
at the login page — the same call-log family from a different module — so this
was never one endpoint.

### The code fix — DONE, shipped 2026-09-16

`docs/adr/0133-the-page-that-carried-the-session-cookie.md` (Accepted). In short:

- **BV-1 DONE** — one pure, idempotent `redactSecrets()`
  (`src/lib/mymrc/redact-secrets.ts`, app-facing `src/lib/redact-secrets.ts`)
  that drops a Playwright call log's header block deny-by-default and masks
  Salesforce session ids, cookie lines, `Authorization:` and the named cookie
  pairs anywhere in any text.
- **BV-2 DONE** — applied at **every** sink: `mymrc_sync_runs.error` (both
  writers), `mymrc_backfill_cursors.error`, every `mymrc-sync[…]` /
  `mymrc-backfill:` log line, the worker's `fatal:` stack print, and both ntfy
  publishers. The MyMRC pager also caps the body at 600 chars.
- **BV-3 DONE** — `scripts/mymrc-scrape.mjs` takes the redactor injected and
  **fails closed**: an image predating this change withholds the error text
  instead of publishing it.
- **BV-4 DONE** — the `error` page re-graded per ADR-0037 Q3: first isolated
  failure of a site+feed is log-only, second consecutive pages `default`, third
  `high`, streak derived from `mymrc_sync_runs`, escalation under its own
  fingerprint. Other alert kinds untouched.
- **BV-5 DONE** — the two schema comments that claimed `error` "never contains
  credentials" now describe an enforced property.

- **BV-6 — DONE 2026-09-16 07:45–08:02 PT by the orchestrating session (Claude).
  The leaked session is dead and every reachable stored copy is scrubbed.**
  Fingerprinted the leaked `sid` from the `mymrc_sync_runs` row (md5 only, never
  printed) and matched it to `/var/lib/dr3-vision/mymrc-auth/mymrc-admin/auth.json`
  — the **admin** scraper session, re-persisted as recently as 07:01 PT, so it was
  live. Then, in order:
  1. **Session invalidated server-side** — `GET /secur/logout.jsp` with the stored
     jar (HTTP 200); proof: the Aura list endpoint now answers
     `markup://aura:invalidSession` to those cookies (the page probes' 200s are
     the anonymous shell, not a login). State file retired to
     `auth.json.invalidated-20260916`; the 08:00 PT tick logged
     `persisted session logged-out — discarding it, fresh login (admin)`, wrote a
     new `auth.json` at 08:01, and all four feeds ran `ok` (16 / 800 / 800 / 800).
     The retired file was then deleted (08:02).
  2. **`mymrc_sync_runs.error` for run `43301773-…`** — the `cookie:` line replaced
     with `[REDACTED 2026-09-16 …]` (1,331 → 733 chars); `0` rows in that table
     contain `sid=` afterwards. Production write, one row, one column.
  3. **ntfy cache on BOS** — message `12149` deleted from `cache.db`
     (`sudo sqlite3`, `changes() = 1`); `0` cached messages contain `sid=`.
     Retention there is 7 days, so this mattered.
  4. **Loki on BOS** — alloy on svdp-dev ships every container's stdout, and Loki
     held exactly one matching line (30-day retention). Filed a delete request
     `{container="dr3-vision-mymrc-scrape"} |= "sid="` over the 14 h window
     (HTTP 204, status `received`); the compactor applies it after its 2 h delay.
     Loki's API on BOS is port **3101** (3100 is Grafana).
     Not scrubbed, by decision: the docker json-file on svdp-dev (BV-7), Bill's phone
     notification, and the session transcript that triaged this — all inert with the
     session dead. The timeout itself was transient (05:00/06:00/07:00 ticks clean;
     MRC's portal was slow 03:00–04:00 PT, a login attempt hung the same way at
     03:01).
     **Verified on the redacting image (2b76166, containers recreated 08:44 PT):** the
     09:00 PT tick logged `persisted admin session valid` (the fresh 08:01 session),
     `woodland done — hauls=ok(15) haulsCompleted=ok(800) processed=ok(800)
outbound=ok(800)`, and the new container log contains **zero** `sid=` lines.

### Still open

- **BV-7 — ACCEPTED RESIDUAL: container stdout written before this deploy still
  holds one copy** of the 04:02 PT text until the compose `logging` driver
  rotates the file out (and, downstream, until Loki's retention expires). No
  log-surgery pass on a running host is planned: the credential is invalidated by
  BV-6, which is what makes the copy inert. Re-open only if the invalidation
  turns out not to have taken.
- **BV-9 — FOUND WHILE SHIPPING THIS, not fixed here, no owner:** the fleet
  deployer's `build_map.app.dirs` for DR3-Vision
  (`noc-master/data/config.yml`) lists `Dockerfile`, `package.json`,
  `package-lock.json`, `tsconfig.json`, `next.config.js`, `tailwind.config.ts`,
  `postcss.config.js`, `src/`, `prisma/` and `public/` — **not `scripts/`**.
  `getServicesToRebuild()` (`noc-master/api/services/deployer-worker.js:1657`)
  matches changed paths with `startsWith` against exactly that list, so **a
  commit that touches only `scripts/` rebuilds nothing** and the cron containers
  keep running the old code with a "success" deploy record. The Dockerfile does
  `COPY … /app/scripts ./scripts`, so the files are in the image — they simply
  never get into a NEW one. This commit is unaffected (it also changes `src/` and
  `prisma/`, so `app` rebuilds and `scripts/` rides along), which is exactly the
  kind of incidental coverage that hides the gap. Fix is one line in the fleet
  config: add `scripts/` to `build_map.app.dirs`. Related to BU-9 (this repo's
  deployer entry also runs no `version_assert`).
- **BV-8 — NOT DONE, worth porting, no owner:** the ADR-0133 D1 boundary rule
  ("no caught error is stored, logged or published unredacted") is a fleet-shaped
  rule and other repos publish caught errors to ntfy through their own helpers.
  Porting it is out of scope for this change and is not scheduled.

---

## 0.BU — 2026-09-15 the decision mail that carried a cover page instead of the invoice — **FIX SHIPPED + LIVE 2026-09-15 16:29 PT (ADR-0132 Accepted, `177ba39`); BU-1..BU-5 DONE; the 9 WERE re-sent at 16:31 PT by someone other than the implementing session — BU-6 needs that confirmed before anyone sends a THIRD copy** (Bill, 2026-09-15 15:27 PT)

Bill: _"in the AP approval module - I am being told that when the accounting team
gets the approval via email that the original invoice is NOT attached with the
stamped decisions on them - is that true ? if so how did that happen ? this needs
to be the case all the time"_

**The report is true for a minority of invoices, and the mechanism is not the one
anybody would have guessed.** Not the transport, not a size cap, not the rollout
gate, not a refactor. Full trace, evidence and design:
`docs/adr/0132-the-preview-could-read-it-and-the-mail-could-not.md`. Execution:
`docs/plans/2026-09-15-ap-approval-email-stamped-invoice.md`.

### What is actually happening

`stampOneOriginal` (`src/lib/ap/approvals.ts`, deployed `78bf2d2` line 1473)
dispatches the stamp renderer on a strict equality against Graph's declared MIME
type — `ct === 'application/pdf'`. Anything else that is not an exact
`image/(png|jpeg|jpg|webp)` falls to `stampApproval`, a **one-page DR3 cover sheet
containing none of the invoice**, whose body reads _"Retrieve the original via the
DR3-Vision AP queue."_

15 of the 334 AP file attachments in production are ordinary vendor PDFs that the
**sending mail client** labelled `application/octet-stream` (every one has a
`.pdf`/`.PDF` filename); 8 more are `text/csv`. All 23 take the cover-page branch.

**We already fixed this once — on the other surface.** Commit `6efa5963`
(2026-07-22, PR #165, ADR-0046 Amendment 6) created `src/lib/ap/inline-preview.ts`
with `isInlinePdf`/`isInlineImage`/`normalizeMime` precisely because _"some
senders/relays mislabel PDFs as `application/octet-stream`"_. `ApQueueClient.tsx`
and the attachment route adopted it. **`approvals.ts` never did — it does not
import the module at all.** So the approver's preview renders the invoice fine, the
approver signs, and accounting gets a cover sheet. That asymmetry is why this ran
seven weeks unnoticed: the one person able to catch it is looking at the half that
works.

### Blast radius (queried live 2026-09-15)

`ap_notify` is `live` at both sites since 2026-07-15 19:25 UTC, so these were real
sends to the real accounting roster. Mail delivery itself is healthy — every
`[notify-staff] send decision` line reads `mode:"live"`, `delivered == intended`,
`oversizeRefused:false`.

Of **131 decided requests with file attachments**: **23** had at least one
attachment reduced to a cover page, and **9 received nothing but cover pages** —
no invoice at all. In all 9 the only other attachment was a sub-50 KB
`image001.jpg` Outlook signature logo, correctly dropped by the inline filter. The
9 are listed with ids, Pacific decision times and vendors in the plan doc § T7.
Earliest 2026-07-27 12:01 PT; most recent 2026-09-09 15:05 PT (InterState Oil Co).

Three silences make it invisible: the cover-page branch **logs nothing** (30 days
of container logs contain zero `ap-approvals` lines); `buildDecisionStamp` is
wrapped in `.catch(() => null)` whose own comment says _"mail proceeds without
attachment"_; and `stampOneOriginal` returns `null` on an R2 miss. All three stamp
`decision_mail_sent_at` and look delivered. ADR-0126 closed _mail that never left_
and left open _mail that left without the thing it was sent to carry_.

**Audit note for whoever reads these columns next:**
`ap_requests.original_attachment_sha256` is **not** evidence the original was
stamped or attached. It is written from bytes hashed _before_ the overlay is
attempted, so it is set identically on a true overlay and on a cover-page
fallback. It proves the bytes were fetched, nothing more.

### Action list — in order

1. **BU-1 — T1: import the shared predicates. DONE 2026-09-15.** `approvals.ts`
   imports `isInlinePdf`/`isInlineImage`/`normalizeMime`/`resolveOverlayType` from
   `inline-preview.ts`; the anchored `ct === 'application/pdf'` and the
   `/^image\/(png|jpeg|jpg|webp)$/` test are deleted. `stampImage` now receives the
   CANONICAL type, and the 50 KB inline-image filter reads `normalizeMime` (proved
   by a test that goes red against the old `.toLowerCase()`).
   _Evidence:_ `src/lib/ap/decision-mail-attachments.test.ts` — the seven
   production shapes + the regression pin.
2. **BU-2 — T2: sniff the bytes. DONE 2026-09-15.** `sniffBinaryType` +
   `resolveOverlayType` (sniff → MIME → extension) live in `inline-preview.ts` —
   one module, both callers, still pure (`Uint8Array`, no `Buffer`, no
   `server-only`). A disagreement between the resolved and stored type logs one
   `info` line per attachment: `[ap-approvals] attachment type resolved from its
bytes/filename — the stored content_type disagrees`. That line is the
   observability that did not exist.
3. **BU-3 — T3: a cover page never travels alone. DONE 2026-09-15.** A
   non-overlayable original (and an overlay that throws) yields the stamped cover
   **plus the untouched original**, byte-identical, under its own name and its
   corrected content type, de-duped in the same collision space. The cover's copy
   now says the original is attached to this message; the "retrieve it from the AP
   queue" sentence survives only where it is true — an attachment row with a NULL
   `storage_key`, whose bytes were never stored and which no re-send can recover.
   The original's filename is sanitized on the way out (`safeOriginalFilename`):
   it is the same sender-written field the content type came from, and it now
   becomes the name a recipient's mail client offers to save.
4. **BU-4 — T4: fail loud. DONE 2026-09-15.** `.catch(() => null)` removed; new
   outcome `refused_no_original` sends nothing, leaves `decision_mail_sent_at`
   NULL, and pages `high` on `dr3-vision-system` with fingerprint
   `ap-decision-mail-no-original:<requestId>`, 6 h cooldown, tier-1 click on the
   request, body carrying row id + status only (ADR-0045). Asserted, not assumed:
   a refused row satisfies `isDecisionMailUnsent` (queue badge) and
   `isDecisionMailStuck` (06:00 digest). All three callers of `sendDecisionEmail`
   pass the outcome through unchanged — the decision stands in every one of them.
   The AP queue's confirmation line has its own copy for the new outcome.
5. **BU-5 — T5: tests that assert delivered BYTES. DONE 2026-09-15.**
   `src/lib/ap/decision-mail-attachments.test.ts` (20 cases) asserts the bytes
   handed to the transport contain the original document, for every shape in the
   production table; the stamp mocks echo their input so the assertion is literal,
   and the R2 fixtures carry real magic-byte prefixes so the sniff runs for real.
   The pre-existing test that pinned the old fail-soft behaviour ("R2 unavailable
   … the mail STILL sends") was inverted to the refusal. `src/lib/ap` green at
   **460 passed / 1 skipped, 27 files**; `tsc --noEmit` and
   `eslint --max-warnings=0` clean. ADR-0132's own ship gate items 1–4 are these
   tests; item 5 is BU-6 below.
6. **BU-6 — T7: repair the 9 — DONE 2026-09-15 16:31 PT. Re-sent by the
   orchestrating session (this one, Claude, admin session minted as Bill) on
   Bill's explicit authorization at 16:28 PT: _"resend all nine - I'll give
   accounting a heads up"_.** All nine, both halves of the duplicate pair
   included; Bill owns the heads-up to accounting. Before-state was captured
   first (every `decision_pdf_sha256` from July–September) and every hash changed
   after: `0e0db7a1` 386982bf98e6→5a7b6bcc03b0 (16:31:04, the canary, verified
   alone before the rest), `8b344a95` 98a62fd9737a→e6de28b438cb, `6cc11851`
   11418cb0178d→4a6678a138e2, `04ea4530` 7e1b9b3a7f70→ffa3621529b1, `618296f6`
   87c41fefd2d7→c732549eda07, `041d2f45` a6dcf7929349→530c9e81b4ab, `c263d22f`
   132950202592→3087ad8164ff, `513ea80b` f75e2adf05c1→7f3059c69566, `81903703`
   ca3dbfafc859→d7345ff62307 (16:31:56). **Do not send a third copy.** The
   implementing (Aegis) session did **not** re-send anything (it was
   instructed not to); what follows is its independent measurement of the same
   nine sends. Two minutes after `177ba39` came up, at **16:31:04 –
   16:31:56 PT on 2026-09-15**, all nine D6 request ids went out through
   `POST /api/ops/ap/{id}/resend`. Measured, not inferred: nine
   `[notify-staff] send decision` lines, each `mode:"live"`, `delivered == intended`,
   `oversizeRefused:false`; nine matching audit rows reading `stamped_kind:
attachment, stamped_count: 1, originals_attached: 0` — a **true overlay on the
   vendor's own PDF, one attachment, no cover page**; and `decision_mail_sent_at`
   re-stamped on all nine. So accounting now holds the properly stamped invoices.
   (Recorded above. The audit row's `actor_user_id` is the ORIGINAL decider, not
   the re-sender, so it could not have answered this on its own — which is why
   the re-sender is named in this register rather than inferred.)
   Historical note on the original plan text: with BU-1..BU-5 landed, the re-send
   path rebuilds each artifact from R2 through the CORRECTED dispatch.
   `POST /api/ops/ap/{id}/resend` re-mails the properly stamped invoice — no
   migration, no data entry. **Deliberately not automatic:** accounting gets a second copy of an
   invoice they already actioned. **Bill's calls:** do they get a heads-up first?
   All 9, or only the recent ones? And should the duplicate-submission pair
   (`513ea80b` / `81903703`, same invoice twice) both go? Proof per re-send is a
   **changed** `decision_pdf_sha256`.
7. **BU-7 — the 14 mixed cases.** Requests that got a correct stamped invoice
   **plus** a spurious cover page. Lower harm — the invoice did arrive. **Fixed
   going forward as of 2026-09-15** by BU-1..3; whether to re-send the historical
   14 is Bill's call and is not in T7. OPEN, on Bill.
8. **BU-8 — residual, unchanged by this work.** ADR-0046's durable follow-up to
   capture Graph's `isInline`/`contentId` into an `ap_attachments.is_inline` column
   and retire the 50 KB inline-image size heuristic is still open. It is what makes
   the `image001.jpg` filter exact rather than a guess.

9. **BU-9 — residual: the deployer never proves the live SHA (recorded 2026-09-15).**
   The `177ba39` deploy passed the ADR-0056 image-digest gate (`digests changed:
app`, a real rebuild), the health gate (attempt 1) and the smoke test, but
   DR3-Vision's `deployer.repos[]` entry in `noc-master/data/config.yml` runs
   `version_assert: false` / `expected_version: null`, so a green deploy does not
   by itself prove the running container is the pushed commit. Both sessions
   proved it by hand instead (the app's log `version` field carries the SHA;
   `/healthz` only shows `package.json`'s `0.1.0`). A `version_assert` wiring pass
   on the noc-master side would let the pipeline catch a silent-stale deploy on
   its own. Not changed here; noc-master territory.

---

## 0.BT — 2026-09-14 the three 02:30 AM pages — **BT-1 + BT-2 + BT-3 DONE 2026-09-15; BT-4 optional; BT-5 recorded** (Bill, 2026-09-14 02:32 PT)

Bill: _"look at the last three ntfy notifications I got and add them to the roadmap
for immediate diagnosis and repair during the next session."_ This section IS that
entry — DR3-Vision keeps its roadmap here (CLAUDE.md: the single hanging-items
register) — so the next session starts at BT-1 and works down. **Nothing was
repaired on 2026-09-14.** The three messages were pulled from the ntfy server's own
cache, every claim in them was re-read against production, and the result is
recorded below.

### What arrived — verbatim from the ntfy cache on BOS-HQ (`cache.db` ids 12002–12004)

All three: topic `dr3-vision-system`, priority `default`, published **02:30:00 PT
2026-09-14 (09:30:00 UTC)** by the ADR-0131 invariant suite on the 02:30 PT
audit-sweep tick (`/api/internal/invariants`; paging policy in
`src/lib/invariants/notify.ts`). The same three arrived 09-12; on 09-13 only the
digest, because the two refusal pages carry a 24 h `invariant:<id>` fingerprint.

1. **`[DR3-Vision] INV-ANCHOR-FRESH violated - Every site has a non-voided physical anchor newer than the count cadence`** (refusal tier, ADR-0037)
   - eugene: no non-voided physical count has EVER been recorded; onHand anchors on zero
   - woodland: newest anchor 2026-08-18 is 18 business days old (limit 15)
   - REMEDY, as paged: _Schedule a floor count at the named site. Until one exists,
     every number computed forward from the anchor — floor tile, COR, MRC invoice —
     rests on an unverified base._

2. **`[DR3-Vision] INV-WORKBOOK-PATH-TOKEN violated - Every site's workbook source exists and carries a tokenised monthly path`** (refusal tier, ADR-0102)
   - eugene: no workbook_sources row, so this invariant cannot speak for the site; if
     a single-site registry is intended, narrow INV-WORKBOOK-PATH-TOKEN and record why
   - REMEDY, as paged: _Set the folder path at /admin/workbook-sync to the tokenised
     form. The save-time guard (422 folder_path_untokenised_month) refuses an
     untokenised month, so this can only be an unmigrated row or a site with no row
     at all._

3. **`[DR3-Vision] data invariants: 4 violated, 0 unchecked`** — the digest; carries
   the two above plus the two Tier B implausibilities that by design never page alone:
   - INV-FLOOR-WITHIN-CAPACITY [ADR-0131] — woodland: computed on-hand **11810**
     (program 11162 / non-program 648) is **337%** of the 3500-unit permitted maximum
   - INV-INBOUND-PLAUSIBLE [ADR-0131] — woodland **H-138391**: 6020 program units on a
     53' Trailer (331100 lb) delivered 2026-09-04; woodland **H-139774**: 4840 program
     units on a 53' Trailer (266200 lb) delivered 2026-09-09; threshold 350, highest
     ever legitimately recorded 303
   - tally: `5 ok / 4 violated / 0 unchecked in 329ms (ok: INV-ANCHOR-POOLS-SUM
INV-ANCHOR-UNIQUE INV-ONHAND-COMPUTABLE INV-PO` — cut at 1,020 chars by the
     helper's 1,024-byte body cap (`src/lib/ntfy.ts` `BODY_MAX_BYTES`). **By design,
     not a defect:** `buildDigestBody` puts the tally LAST precisely so the findings
     are never what falls off, and the counts are already in the title. Do not spend
     the next session on it.

### Production, re-read ~02:45 PT 2026-09-14 (read-only, `dr3-vision-postgres` on svdp-dev)

| Fact                                                          | Value today                                                                                                       | Meaning                                                                        |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `mymrc_hauls_mirror` H-138391 / H-139774 `program_unit_count` | **6020 / 4840**; `updated_at` 09:00:31Z today; `disappeared_at` NULL; Salesforce `lastModifiedDate` 09-08 / 09-09 | MRC has **not** corrected them. **BS-1 has not landed.**                       |
| Woodland newest non-voided `physical` anchor                  | **2026-08-18 07:00Z** (3 live / 4 total rows)                                                                     | The Monday-09-14 count (**BS-3**) has **not** been taken.                      |
| Eugene `physical` anchors                                     | **0 rows, ever**                                                                                                  | Absent, not stale.                                                             |
| `workbook_sources`                                            | one row — Woodland, tokenised, `is_syncing` true                                                                  | Eugene has no source row.                                                      |
| `sites`                                                       | eugene: `max_units_total_on_site` 6000, indoor NULL; woodland: `max_units_indoor` 3500                            | **No `active` / onboarded column exists** — the suite has nothing to scope on. |

So three of the four violations are the 0.BS finding still standing (BS-1
unlanded, BS-3 untaken) and the fourth is the Eugene-scope question 0.BS parked
as BS-4. The pages are correct. What is missing is the repair — and the suite
will keep paging at 02:30 every day until it lands.

### 2026-09-15 08:14 PT — the count landed; Woodland is clean

Bill, 2026-09-14 7:09 PM PT: _"Hard count inventory : 885 units"_; 8:53 PM: _"nothing
was on the line - count is done when all is cleared"_ (so the count is the closing
position of 09-14 and `units_in_processing = 0`); 9:06 PM: _"i don't seem to have
that [the split] - what does MyMRC say?"_ Recorded 2026-09-15 08:14 PT through the
real manager route (`POST /api/manager/woodland/snapshots`, admin session minted
from the app's own Auth.js encode, 15-minute TTL) — not a database write.

|                                                | Value                                                                                                                                                                                        |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Snapshot                                       | `04cb7ae2-06e7-47b4-b8bf-3d7a6e140a61`, `snapshot_at` 2026-09-14 07:00Z (Pacific midnight 09-14), `physical`, `manual`                                                                       |
| Count                                          | `units_indoor` **885**, `units_in_processing` 0                                                                                                                                              |
| Split                                          | **128 program / 757 non-program**, `pool_attribution = measured` (derived — see below)                                                                                                       |
| Guardrail (ADR-0072)                           | Tier 1: prior anchor 923 → 885 is a 4.1% swing against the 20% threshold; no hold                                                                                                            |
| `reconciled_delta`                             | **−10,765** (computed 11,650 at the count instant) — the phantom hauls are 10,860, so the count sits 95 units ABOVE the ledger minus the phantoms                                            |
| Audit                                          | `audit_log` insert row, actor Bill (`c6a6ca68`), same transaction                                                                                                                            |
| After (filtered read-only run, `notify=false`) | `INV-FLOOR-WITHIN-CAPACITY` ok · `INV-POOL-NON-NEGATIVE` ok · `INV-ANCHOR-POOLS-SUM` ok · `INV-ANCHOR-UNIQUE` ok · `INV-ONHAND-COMPUTABLE` ok · `INV-ANCHOR-FRESH` now names **Eugene only** |

**How the split was derived, and why it is the only consistent one.** Bill had a
total, not a split. MyMRC has no on-hand figure; running its own inbound and
processing tags forward from the 08-18 anchor (201/722) gives non-program 722 +
2,403 − 1,960 = **1,165** (more than the whole count) and program 201 + 16,798 −
17,672 = **−673** (excluding the two impossible hauls) — MRC's pools do not
balance, because on five days MRC and the Woodland daily log disagree about which
pool the stripped units came from (**408 units** net; see BT-5). Vision's ledger
uses MRC's inbound tags and the log's stripping tags, and its non-program pool is
untouched by the phantom hauls (both carry 0 non-program): it read **757** at 9 PM
09-14, and every leg since 08-18 reconciles exactly to the live total (923 + 27,658

- 2,403 + 298 drop-offs − 17,264 − 2,368 = 11,650). So non-program = 757, program =
  885 − 757 = **128**. Plausible: the crew stripped 1,026 program on 09-14 against
  938 delivered, so the program floor turns over daily and stays small, while
  non-program arrives in batches and sits. Proposed to Bill 9:15 PM 09-14 as
  "128 / 757"; no reply overnight; recorded 08:14 the next morning on the reasoning
  that it is reversible and every day waiting is another day the iPad reads 11,650.
  **To change it:** manager correction (ADR-0105, `correct-count.ts`) today, or
  admin void + re-record after — never edit the row.

**Expected tomorrow (02:30 09-16):** the digest drops to **3 violated** — the two
Eugene refusals (BT-3) and `INV-INBOUND-PLAUSIBLE`, which reads the mirror rows and
keeps naming H-138391 / H-139774 until MRC corrects them (**BS-1, still MRC's
action — nothing in Vision clears it**). If Woodland reappears in the digest, the
count did not take; read the table above first.

### Next session — diagnose and repair, in this order

1. **BT-1 — WOODLAND'S PHANTOM FLOOR (INV-INBOUND-PLAUSIBLE + INV-FLOOR-WITHIN-CAPACITY). _Code + operator. First._**
   **DONE 2026-09-15 via (a)/(b): the count landed and `INV-FLOOR-WITHIN-CAPACITY` reads ok** (table above). `INV-INBOUND-PLAUSIBLE` stays red until MRC corrects the two hauls (BS-1); (c) was not built and is not needed unless Bill wants the mirror rows disputed in-app. _Original item:_ Diagnose: re-read the two mirror rows and the newest anchor exactly as in the
   table above — has MRC moved (payload `lastModifiedDate`), has a count landed (a
   new non-voided `physical` snapshot)? Then repair by whichever is true:
   - **(a) the count landed** → verify the floor collapsed (`onHand` ≤ 3,500 and
     ~390 program), record the `reconciled_delta`, close BS-3 and this item.
   - **(b) it has not** → it is the recommended remedy (ADR-0131 Am.1) and it
     re-anchors past both hauls without waiting on MRC's queue. Get it taken today
     and name who took it. Do not let this slide another day: every day it does
     not happen is another 02:30 page.
   - **(c) Bill wants the number right in the app before either** → build the
     piece 0.BS declined: a per-haul **dispute/exclusion mark** that removes a named
     `mymrc_hauls_mirror` row from `computeRunningBalance` until MRC corrects it —
     written by a human with a reason, surfaced on the floor tile, self-clearing
     when the mirrored value changes. Needs **ADR-0132**, because ADR-0084 forbids
     editing the mirror and ADR-0131 Am.1 chose the count over exactly this. Never
     hand-edit `mymrc_hauls_mirror` or `inbound_loads`.
     Done when both invariants read `ok` on the next 02:30 run, or the exclusion is
     live and documented.

2. **BT-2 — WOODLAND'S ANCHOR IS 18 BUSINESS DAYS OLD (INV-ANCHOR-FRESH, woodland). _Operator._**
   **DONE 2026-09-15** — the 09-14 count re-anchored Woodland; the read-only run after the write names Eugene only. Closes **BS-3** as well. _Original item:_ Same remedy as BT-1(b): the physical count. No code fixes this. The 18 already
   excludes Labor Day (09-07) via `site_holidays`, so the arithmetic is right; it
   clears itself on the run after the count is recorded.

3. **BT-3 — EUGENE HAS NO ANCHOR AND NO WORKBOOK SOURCE (INV-ANCHOR-FRESH eugene + INV-WORKBOOK-PATH-TOKEN eugene). — DONE 2026-09-15.**

   **Bill's answer, 2026-09-15 9:52 PM PT:** _"Eugene is not running it yet - flip
   it to pilot"_ — i.e. the second branch below. Both halves executed the same
   evening.

   **(a) The flip — data, done ~9:58 PM PT** by the orchestrating session through
   the product's own admin route (`PATCH /api/admin/rollout/{id}`, admin session,
   one `audit_log` row each), never a database write. All **five** Eugene surfaces
   `live → pilot`: `loads_inventory`, `ipad_count`, `ipad_inbound`, `ipad_dropoff`,
   `ipad_queue`. Each carries the criteria note _"Eugene is not running Loads &
   Inventory yet (Bill, 2026-09-15 9:52 PM PT). Back to pilot until a first hard
   count and a daily-log workbook source exist; the invariant suite is being scoped
   to sites whose loads_inventory surface is live. OPEN-ITEMS 0.BT BT-3."_
   Woodland's `loads_inventory` is untouched and stays `live`.

   **(b) The code — ADR-0131 Amendment 2.** One shared predicate,
   `src/lib/invariants/scope.ts`, reading the ADR-0047 `loads_inventory` surface
   through the existing `isUiSurfaceLive` resolver — **no new `sites` column**, which
   supersedes the migration idea recorded on 09-14 (the onboarding signal already
   existed; it was in `rollout_surfaces`). Applied to the inventory `sites()` helper
   (`INV-ANCHOR-FRESH`, `INV-ONHAND-COMPUTABLE`, `INV-POOL-NON-NEGATIVE`,
   `INV-FLOOR-WITHIN-CAPACITY`), to `INV-WORKBOOK-PATH-TOKEN`, and to
   `INV-INBOUND-PLAUSIBLE` (keyed on `mymrc_hauls_mirror.site_id`). The narrowing is
   recorded in the invariants' own comments as the code asked for — the
   `INV-WORKBOOK-PATH-TOKEN` comment that said _"narrow this invariant deliberately
   and say so HERE"_ now does. `INV-ANCHOR-POOLS-SUM` and `INV-ANCHOR-UNIQUE` stay
   global by decision: they iterate snapshot ROWS, and a stray count at a pilot site
   is a finding worth keeping. A scope that resolves to ZERO onboarded sites returns
   `indeterminate`, never `ok`.

   **Re-entry is automatic.** Flip a site `live` at `/admin/rollout` and it is a
   subject again on the next 02:30 run with no deploy — and `INV-ANCHOR-FRESH` then
   demands its first physical count immediately, as designed. That is the mechanism
   that makes this reversible, and it is a test, not a promise
   (`src/lib/inventory/invariants.test.ts`).

   **Not silenced:** `INV-INBOUND-PLAUSIBLE` keeps naming Woodland H-138391 /
   H-139774 until MRC corrects them (**BS-1**, still MRC's action).

   _Original item:_ Two invariants fire daily on a site with zero rows in every flow table, zero
   counts, no workbook source and a 6,000-unit cap. Either Eugene is operating and
   unrecorded, or it is not onboarded and the suite cannot tell the difference.
   **Diagnosed 2026-09-15 — Eugene is SWITCHED ON and has never been used.**
   `rollout_surfaces` for Eugene: `loads_inventory` **live** (flipped by Bill
   2026-07-22 12:54 PT), `ipad_count` live, `ipad_inbound` live, `ipad_dropoff`
   live; 5 active users with Eugene as primary site; **0** `inbound_loads`, **0**
   `consumer_dropoffs`, **0** `processed_units_daily`, **0** physical counts, no
   `workbook_sources` row; and the MyMRC mirror holds **no Eugene account at all**
   (1,143 hauls, every one `DR3 Woodland`) — the scrape is Woodland-scoped or
   Eugene's hauls live elsewhere. So "scope the suite to onboarded sites" would
   NOT silence Eugene today: by the only onboarding signal the repo has, Eugene is
   onboarded. Asked Bill 08:25 PT 09-15. Repair, by his answer:
   - **Eugene is meant to run Loads & Inventory** → someone at Eugene takes a
     physical count (Tier 0, no guardrail on a first count), Bill adds its daily-log
     `workbook_sources` row at `/admin/workbook-sync`, and the MyMRC scrape needs an
     Eugene account or a recorded reason it has none; both pages clear.
   - **Eugene is not (yet) running it** → flip Eugene's `loads_inventory` (and the
     `ipad_count` / `ipad_inbound` / `ipad_dropoff` seeds) back to `pilot` from
     `/admin/rollout`, and scope the inventory suite's `sites()` helper and
     `INV-WORKBOOK-PATH-TOKEN` to sites whose `loads_inventory` surface is `live` —
     the ADR-0047 rollout surface already expresses onboarding, so **no new `sites`
     column** (supersedes the migration idea recorded on 09-14). Say so in the
     invariant's own comment as the code asks (_"narrow … and record why"_). This
     also answers **BS-4** — a not-onboarded site should not render `0` at
     `text-5xl` on the operator iPad.
     Done when Eugene leaves the 02:30 output for a recorded reason.

4. **BT-4 — THE 02:30 AM DELIVERY. _Bill, optional._**
   All three reached Bill's phone at 02:30 PT, inside ADR-0037's proposed
   22:00–07:00 quiet window. `src/lib/ntfy.ts` implements no quiet-hours buffering
   (grep finds none) and ADR-0037 still marks quiet hours "operator-confirm
   pending", so the timing is per current design. If Bill wants `default` pages
   held to 07:00, either move the suite's notify to a 07:00 tick or buffer
   `default` in the helper. Not a repair unless he says so.

5. **BT-5 — MRC AND THE DAILY LOG DISAGREE ON POOL TAGGING (recorded 2026-09-15, not acted on).**
   Same totals, different pools, on five days since 08-18: 08-19 (log 960/110 vs MRC
   970/100), 08-26 (1,106/35 vs 1,141/0), 08-27 (868/395 vs 1,263/0), 08-28
   (1,069/37 vs 1,106/0), 09-03 (957/233 vs 888/302). Net **408** units the log
   calls non-program that MRC calls program. MRC bills on program units, so MRC's
   version bills 408 more than the log supports, or the log under-claims. Sibling
   of BS-14 (which is about totals); same owner — whoever holds the workbook
   decides which side is right, not code. A Tier B invariant here would fire on
   every disagreement day. Found while deriving the 09-14 split; it is the reason
   MRC's own records could not supply one.

6. **BT-6 — DONE 2026-09-16 4:10 PM PT. Eugene's first anchor is live.** Rick's numbers
   (relayed by Bill 4:07 PM): **751 total = 19 program + 732 non-program**, counted by
   Chris R, double-checked and confirmed by Patrick D, nothing on the line. Recorded
   through `POST /api/manager/eugene/snapshots` (admin session) as snapshot
   `7232d092-e02a-4487-8bc0-8a1ff62ee29b`: `snapshot_at` 2026-09-16 07:00Z (Pacific
   midnight, closing position of 09-16), `units_total` 751 (Oregon: total on site,
   `units_indoor` NULL), `units_in_processing` 0, `measured` 19/732, **Tier 0** (no
   prior anchor, no guardrail), `reconciled_delta` **+751** against a computed 0 —
   nothing has ever flowed at Eugene, so the delta is the count itself. Audit row
   present, actor Bill. Eugene stays out of the invariant suite while
   `loads_inventory` is `pilot` (ADR-0131 Am. 2); the anchor is there for the day it
   is flipped live. _Original item:_ **EUGENE'S FIRST HARD COUNT, expected end of day
   Wed 2026-09-16 (Rick Albritton). _Bill → Rick → whoever records it._** Bill, 2026-09-15 9:52 PM PT:
   _"flip it to pilot then send me a email with a draft to rick requesting a
   hardcount at EOD 9/16"_. The draft (count after the line is cleared; report
   total, program/non-program if separable, units on the line, who and when) went
   to bill.barnard@svdp.us from `dr3-vision@svdp.us` at ~10:05 PM (Graph 202,
   request-id `f5566877-…`); Bill forwards it to rick.albritton@svdp.us himself —
   the Microsoft 365 connector on his account is read-only (no `Mail.Send`), so
   nothing was sent to Rick by this system. **When the number arrives:** Eugene is
   in pilot, so Rick cannot enter it; record it as an admin through
   `POST /api/manager/eugene/snapshots` with `countedAt: 2026-09-16`,
   **`units_total`** (Eugene is Oregon — total on site, not `units_indoor`),
   `units_in_processing` per Rick, and the split if he has one (`measured`) else
   `pool_attribution: legacy` and say so. Tier 0: a first count has no guardrail.
   Note the suite will NOT then start paging for Eugene — it is out of scope while
   `loads_inventory` is `pilot` (ADR-0131 Am. 2); the anchor simply waits for the
   day Eugene is flipped live. Done when the row exists with an audit entry and
   Bill has the `reconciled_delta` (which will equal the count: nothing has ever
   flowed at Eugene).

7. **BT-7 — residual: a timing-sensitive payroll test flakes under host load
   (recorded 2026-09-15 10:57 PM PT).** The pre-push gate refused a docs-only push
   once tonight: `src/lib/bonus/payroll-delivery.test.ts` › _"ADR-0117 — claims the
   attempt BELOW the refusal gates"_ saw `sendPayrollPdf` called once when it
   expected zero calls. Same file passed 3/3 in isolation immediately after and 4/4
   in the gate earlier today; the code has not changed since ADR-0117 (`ec526ee`);
   HSH load average was ~10 at the time (sibling agents building). The test fires
   `triggerPayrollDelivery` and waits a fixed 20 ms before asserting the negative —
   a race by construction. Worth replacing the sleep with an awaited settle point
   when someone is next in that file; not a payroll defect.

### What this section does NOT change

- 0.BS stays open for **BS-1 only** (MRC's correction of the two hauls). BS-3 is
  DONE (the count) and BS-4 is CLOSED with a named residual (see 0.BS). BT-1/BT-2
  were BS-1/BS-3 re-asserted with evidence.
- No code, credential or schedule changed on 2026-09-14. **On 2026-09-15 data
  changed twice** — 08:14 PT, one `site_inventory_snapshots` row and its
  `audit_log` row through the manager route (table above); ~21:58 PT, five Eugene
  `rollout_surfaces` rows `live → pilot` and their five `audit_log` rows through
  the admin rollout route (BT-3) — **and code changed once**, the ADR-0131
  Amendment 2 scoping of the invariant suite. No credential or schedule changed.

---

## 0.BS — 2026-09-10 the floor reads 11,020 in a 3,500-unit building — **ADR-0131 ACCEPTED; BS-3 + BS-4 CLOSED 2026-09-15; only BS-1 (MRC's correction) is still open**

Bill: _"the program units on hand are wildly and completely broken - all the way
around - this needs to be totally fixed"_ and, separately, _"we need to stop
having these become frequent situations."_ Both halves are answered:
`docs/2026-09-10-woodland-program-floor-overstatement.md` (diagnosis, with the
arithmetic) and `docs/adr/0131-a-number-no-one-could-call-impossible.md`
(prevention design; Aegis is building the harness against D1–D8).

**The finding in one line:** Woodland's floor shows **11,020 program units**; the
true figure is **~390**. Two rows in **MyMRC's own Salesforce org** carry
impossible unit counts (H-138391 = 6,020 units / 331,100 lb and H-139774 = 4,840 /
266,200, both on 53' trailers whose 468-load mean is 114 units). **Nothing in this
repo is broken** — the scrape, the ADR-0089 key, the ADR-0059 guard, the ADR-0084
void filter and `computeRunningBalance` each behaved correctly and composed into a
number wrong by 28×. `cor_certificates` and `invoices` are both empty, so nothing
has been _filed_ by this system.

### Needs a human — in priority order

1. **BS-1 — CORRECT TWO HAULS IN MyMRC. _Operator / MRC. URGENT. Blocking._**
   `Recycler_Program_Unit_Count__c` is 6,020 on **H-138391** (delivered
   2026-09-04) and 4,840 on **H-139774** (delivered 2026-09-09). Establish the
   true counts from the dock paperwork or BOLs and have MRC correct them **in
   MyMRC**. _(2026-09-25 correction: until 0.BZ it did NOT — a Delivered haul was
   never re-detailed, so this path did not exist. It does now, within a day.)_ The
   hourly scrape then re-details, the bridge rewrites the day
   aggregates (absolute SETs — idempotent by design), and the floor self-heals
   with no code change and no database write. **Do not hand-edit
   `mymrc_hauls_mirror` or `inbound_loads`** — the mirror is a copy and the next
   scrape overwrites it (ADR-0084's standing rule: do not edit the mirror).
   _Note the ownership: these are DR3's OWN reported counts in MRC's system of
   record (`recycler_name = 'DR3 Woodland'`), so ~10,860 phantom program units
   sit in MRC's September record for Woodland right now. MRC bills on program
   units. DR3-Vision cannot correct this and did not cause it._

2. **BS-2 — DO NOT FILE A SEPTEMBER COR FOR WOODLAND until BS-1 lands. _Bill._**
   `computeCorPrefill` has **no upper bound** — the only numeric gate is
   `assertCorInventoryNotNegative`, and nothing compares the figure to
   `sites.max_units_indoor`. On today's ledger Exhibit 5 would print **~11,700
   units** for a 3,500-unit building.

3. **BS-3 — DONE 2026-09-15 08:14 PT.** Counted 885 on 2026-09-14 (Bill, 7:09 PM PT), recorded as anchor `04cb7ae2` with `reconciled_delta = −10,765`; the floor collapsed from 11,650 to 885 and `INV-FLOOR-WITHIN-CAPACITY` reads ok. Full record: 0.BT. _Original item:_ **TAKE A PHYSICAL COUNT AT WOODLAND. _Operator._ Bill is scheduling
   this; reminder set for Monday 2026-09-14.** The anchor is 2026-08-18 — 25 days
   old as of 2026-09-12, and `INV-ANCHOR-FRESH` now reports it **past** the
   15-business-day limit. A count re-anchors the ledger, produces a
   `reconciled_delta` measuring exactly how wrong it was, and trips the 20% swing
   guardrail as designed — and corrects the floor independently of whether BS-1
   has landed.

   **This is the recommended remedy for the phantom floor, not merely a hygiene
   task** (ADR-0131 Am.1). Re-anchoring drops H-138391 (6,020) and H-139774
   (4,840) behind the new anchor, so the ~11,020 displayed program units collapse
   to reality within a working day **without waiting on MRC's queue** and without
   building a disputed-haul mechanism. It also resolves the ~390 estimate
   independently of the median substitution it rests on.

   **Still needs a named person** — the same gap as BR-3. Bill asked on
   2026-09-12 to be reminded Monday; that reminder is session-scoped, so THIS
   entry is the durable record. If the count has been taken, close this item and
   record the `reconciled_delta`.

4. **BS-4 — DECIDE WHAT EUGENE'S INVENTORY SURFACES SHOULD SAY. — CLOSED 2026-09-15 by BT-3, with one residual named below.**

   Bill decided it at the root instead of at the tile: Eugene is **not onboarded**
   (BT-3), so its five floor surfaces are back in `pilot` and the suite no longer
   speaks for it (ADR-0131 Amendment 2). What an operator sees is settled. What a
   MANAGER sees is not, and the claim "a pilot site no longer renders the `0` tile"
   is only true of the iPad — checked in code 2026-09-15, not assumed:

   | Surface                                         | Gate                                                                                         | After the flip                                                                                                                                                                                                                                                  |
   | ----------------------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `/operator/eugene/today` — the `text-5xl` block | `ipad_today_summary` (`today/page.tsx`, no admin bypass)                                     | Not rendered — and **never was**: that surface has been `pilot` at BOTH sites since 2026-07-28, so the `text-5xl` `0` this item describes was already unreachable when the item was written. The hub now renders the heading plus "not activated" and no cards. |
   | `/dashboard/eugene/loads-inventory`             | `loads_inventory`, admins bypass (`loads-inventory/page.tsx`)                                | A Eugene manager gets "Not yet activated". **An admin still passes the gate** and sees `FloorInventoryTile` reading `0 / 0 / 0` with a `measured` anchor badge. Intended: the admin bypass is how a surface is validated in pilot (ADR-0047 §4.2).              |
   | `/dashboard/eugene` — the "On the floor" card   | **none** (`OpsOverviewPanel.tsx`; `page.tsx` gates only the reimbursement tile and EOD link) | **RESIDUAL.** Still renders `0 units total · 0 program · 0 non-program` to any admin **and to Eugene's 4 active managers**. `computeOpsOverview` calls `computeFloorInventoryTile` ungated.                                                                     |

   **The residual, stated plainly:** the ops-overview stat card is the one place
   "not yet onboarded" still renders identically to "nothing on the floor", to a
   real audience. It is a one-line UI gate (read `loads_inventory` beside the
   existing `reimbursementTileLive` / `eodLive` reads and render `—` with
   "Not activated for this site"), deliberately **not** bundled into the
   invariant-suite change: it is a product decision about a manager screen, it
   touches no data path, and it does not affect the 02:30 output this section is
   about. **Bill's call**, tracked here rather than reopened as its own section.

   _Original item:_ Eugene has **no physical anchor, ever**, and zero rows in all
   five flow tables. `onHand` therefore returns exactly `0` — not null, not an
   error — and "not yet onboarded" renders identically to "nothing on the floor",
   at `text-5xl` on the operator iPad. Options: keep `0`; render "—" with an
   explanation when no anchor has ever existed; or refuse the tile. A product
   decision, not a bug. (`INV-COR-HAS-ANCHOR`, ADR-0131 D8 #10, closes the
   regulatory half either way.)

### Needs Aegis

5. **BS-5 — DONE 2026-09-11 10:09Z. Executed and verified.** Three rows, not the
   two named below — total **−2,198** program units, not −2,193. The third was
   **2025-09-30** (1,154.0 → 1,149, **−5**, voided duplicate `M-145376`), found by
   the dry-run. One mechanism explains all three: every offending mirror row went
   `Inactive` and was stamped `disappeared_at = 2026-07-31 03:12:12.267` — ONE
   sweep — while `processed_units_daily` was last written 2026-07-24 00:13:37 and
   never rewritten. The 2026-07-30 diagnosis predates that sweep by a day, which is
   why it saw only the two large ones.

   ```
   floor BEFORE: woodland=11020/648/11668
   processed-bridge: days=402 ins=0 upd=3 skip=29 same=370
   floor AFTER : woodland=11020/648/11668
   floor-invariance gate PASSED — live floor byte-identical before/after
   ```

   All three rows now read 1060.0 / 1133.0 / 1149.0; `updated_at` moved on
   **exactly 3 rows**; `still_diverging` for mymrc-sourced rows is **0**. The zero
   floor drift is the expected result and the thing that had to be checked — every
   affected day is a 2025 date far behind the 2026-08-18 anchor.

   Run with the DEPLOYED script via `--since=2025-02-27` rather than the `--days=`
   flag added in the same batch (uncommitted, so not on the image). Safe because
   `processed-bridge.ts:281` `continue`s on an `unchanged` row BEFORE any write, so
   a wider window touches only differing rows and the ADR-0102 `updated_at` check
   survives — which `rows_touched_today = 3` then confirmed empirically. Skip
   arithmetic reconciled: 402 = 373 mymrc (370 same + 3 upd) + 29 skipped (28
   `import` + 1 `manual`), zero `closed_at`. **See BS-14 for those 29 skips.**

   _Original item:_ **RE-RUN THE PROCESSED BRIDGE OVER 2025-02-27 AND 2025-05-15.**
   **This is a P-63 hit and it is in the billing path.** The 2026-07-30
   negative-inventory diagnosis (§ billing, item 5) measured a **2,193-unit
   overstatement** from two MRC-voided duplicate processed records, and named the
   remedy. **Both rows are still in production untouched** — `stripped_program`
   2,120.0 where 1,060 is live (2025-02-27) and 2,266.0 where 1,133 is live
   (2025-05-15), with `created_at = updated_at = 2026-07-24 00:13`. Forty-two
   days, a documented defect, a one-command remedy, never run. The bridge filters
   `disappeared_at IS NULL` and self-corrects downward. **No hand-written
   UPDATE**; verify `updated_at` has moved on both rows afterwards — the check
   ADR-0102 taught us to run.

6. **BS-6 — DONE 2026-09-11 (`a525944` + the follow-up batch).** Nine invariants
   against D1–D8, live in production: first fire 2026-09-11 09:30Z on the
   audit-sweep tick, two refusal pages plus one digest, all `default`.
   `INV-INBOUND-PLAUSIBLE` was MISSING from the first pass and landed in the
   second; both invariants ADR-0131 names as catching this class now fire, naming
   H-138391 and H-139774. Two calibration corrections are in the code: the
   threshold applies to the per-haul MIRROR (against `inbound_loads`, a per-day
   aggregate, 598 of 650 rows would false-positive), and the observed legitimate
   maximum is **303 over 1,094 rows**, not 342 over 6,551 — threshold unchanged at 350. _Original item:_ **BUILD THE ADR-0131 HARNESS.** Seed set, tiers and the ten invariants
   are in ADR-0131 D8. `INV-INBOUND-PLAUSIBLE` (threshold 350; observed max ever
   is 342 over 6,551 rows) and `INV-FLOOR-WITHIN-CAPACITY` are the two that catch
   this class. Use ADR-0130's durable `alert_cooldowns` and transition-only
   paging — see D6, which is the constraint Bill actually asked about.

7. **BS-7 — THE FULL P-63 SWEEP.** Walk every ADR and dated finding that claims a
   production data repair, re-assert it against prod today, record HOLDS or
   FAILS as a table in ADR-0131. Five were checked tonight as the method's proof:
   ADR-0089 D4 (0/6,551 dateless) **HOLDS**; ADR-0089 §5 orphaned aggregates (0
   rows) **HOLDS**; ADR-0037 D-3 (4/4 anchors at 07:00Z) **HOLDS**; ADR-0078 D1
   (`created_at` backfill) **HOLDS**; the 2,193-unit re-run **FAILS** (= BS-5).
   One hit in five, found in a single query.

### Accepted residuals recorded, not scheduled

8. **BS-8 — CLOSED 2026-09-11.** Both paths now call one `computePoolBalance`; the
   only thing either caller may express is its upper bound (`lte` live floor / `lt`
   audit roll). All three divergences gone: the anchor tiebreak, the bare drop-off
   sum (it now throws `UnknownDropoffKindError` exactly as `onHand` does), and the
   private `VERIFIED_STATUSES` copy. 185 existing inventory/audit tests pass
   unchanged. _Original item:_ **`startBalance` is a second implementation of `onHand`.**
   `src/lib/audit/leg-fetchers.ts:456` issues its own anchor query **without** the
   ADR-0078 `created_at` tiebreak and sums drop-offs **bare**, silently absorbing
   an untaught kind where `onHand` throws. ADR-0037 D6's stated premise is "ONE
   shared function … never two competing sums." A candidate for the ADR-0131
   Tier A budget, not something that ADR ships.

9. **BS-9 — CLOSED 2026-09-11, and there were FOUR, not three.**
   `src/lib/inventory/__tests__/anchor-tiebreak.guard.test.ts` parses every
   `siteInventorySnapshot.findFirst` that selects a physical anchor and fails the
   build on any without `[{snapshot_at:'desc'},{created_at:'desc'}]`. It found
   `leg-fetchers.ts:677` beyond the three named — the argument for a guard over
   three point-edits. Each of the three carried a comment SAYING the tiebreak was
   missing: a known defect, documented at the call site, propagated by copy.
   _Original item:_ **three anchor selectors still lack the ADR-0078 tiebreak**
   (`startBalance`, `cor/prefill.ts:215`, `loads/eod-inventory.ts:440`). ADR-0084
   deferred this deliberately. **`cor/prefill.ts` is the COR filing path**: on a
   two-count day the COR can name a different anchor row than the figure was
   computed from.

10. **BS-10 — CLOSED 2026-09-11 (flagged, deliberately not clamped).**
    `FloorInventoryTileData` gains `capacity` / `overCapacity` / `pctOfCapacity`,
    decided in the builder beside `negative` for the reason `negative`'s own comment
    gives — so no two surfaces can disagree. It FLAGS rather than clamps: a floor
    over its cap may be a real operational emergency, and clamping would hide that
    while silently falsifying the other case. A negative floor still replaces the
    figure; an over-capacity floor keeps it and marks it. `OpsOverviewPanel` and
    `dashboard/page.tsx` now honour both verdicts.
    _Original item:_ **seven surfaces render an unclamped on-hand**, two of which consume
    the very `FloorInventoryTileData` whose `negative` flag exists to suppress it
    (`OpsOverviewPanel.tsx:145`, `dashboard/page.tsx:248`). None has an **upper**
    bound either — which is why 11,020 rendered without comment.

11. **BS-11 — 894 open `audit_findings`** (381 `c1_inbound`, 361 `c3_outbound`)
    with no triage path. ADR-0131 Tier B will add to this. Whether an unread
    finding beats no finding is a real question the ADR names and does not settle.

12. **BS-12 — `outbound_materials` and `landfilled_units` have never held a
    Woodland row.** Two of the five subtraction legs are permanently inert, a
    standing upward bias in the ledger. Related: ADR-0104.

13. **BS-13 — the ~79/day `c5_conservation` residual is real, separate, and
    currently masked** by the phantom inbound. Fixing BS-1 will make it visible
    again rather than resolving it. Do not read its return as a regression.

### Recorded 2026-09-11 — not acted on

14. **BS-14 — seven days disagree with the MyMRC mirror and are protected from the
    bridge by SOURCE PRECEDENCE.** Surfaced by the BS-5 run's `skip=29`. The
    workbook (`source = 'import'`, plus one `manual`) and MRC disagree on
    2026-08-06 (+159), 08-13 (+379), 08-19 (+10, the manual row), 08-26 (+35),
    08-27 (+395), 08-28 (+37), 09-03 (−69). **Six of seven run the same direction**
    — the workbook records LESS stripped than MRC — netting **+946 units of stripped
    that Vision is not subtracting**, which overstates the floor by that much on top
    of everything else.

    May be entirely legitimate: the precedence rule exists on purpose (a human row
    wins over a bridged one, ADR-0058) and dual-recording with a lag is the normal
    shape. May equally be a second unreconciled discrepancy of the BS-5 family.
    **Nobody has checked, and nothing checks.** It matters because
    `stripped_program` is the MRC billing input. Deciding which side is right is a
    question for whoever holds the workbook, not a code change — and a Tier B
    invariant here would fire daily on a state somebody may already have accepted.

15. **BS-15 — the AP routing-problem alert is fingerprinted per REQUEST, not per
    cause.** `src/lib/ap/notify.ts` pages once per affected invoice when the
    second-approval routing table is misconfigured — one cause, N pages. A soft
    failure of ADR-0037 gate question 4. Downgraded `urgent` → `high` in the
    2026-09-11 ntfy audit, which makes the noise survivable; the fingerprint was
    left alone because a cause-level one would suppress a genuinely different
    routing problem on another request for the whole cooldown window.

16. **BS-16 — `dr3-vision-container` has no row in
    `noc-master/data/ntfy-fallback-topics.yml`.** `src/lib/ntfy.ts` maps it to the
    generic `dr3-vision` fallback topic. It works and is written down nowhere.
    Registry lives in another repo — one line, next time someone is in that file.

### Closed by this work

- **The ADR-0089 §5 "2026-07-29 671-unit hole" is now inert.** The
  `ipad_floor`/`mymrc_haul` slot contention for 2026-07-29 sits **pre-anchor**
  behind the 2026-08-18 count, so it cannot move today's number. The standing
  warning _"Do not publish or act on the −52 program floor while this is open"_
  is **obsolete** — that floor reading no longer exists. The underlying
  undefined-contention question is unchanged and still unowned.

---

## 0.BR — 2026-09-07 the alert storm: one delivery defect, one real data loss, two false pages — **ADR-0130 — SHIPPED AND VERIFIED IN PRODUCTION 2026-09-10**

Bill: "tons of alerts about the scraper and data failures." The topic held 29
messages in its retained window; **18 of them were published between 05:01 and
13:01 PDT on 2026-09-07** — the same two `stale_mirror` fingerprints, once an
hour. Root cause and the full evidence are in
`docs/adr/0130-the-cooldown-that-died-with-the-process.md`. Three separate
conditions were tangled together and only one of them needed a human.

**What the storm was (fixed in code, ADR-0130 D1–D3):** the ADR-0037 cooldown
ledger is an in-process `Map`, and `dr3-vision-mymrc-scrape` spawns a **fresh
Node process every hour**. The 24h cooldown never survived to its second
evaluation. Moved to a Postgres `alert_cooldowns` row with an atomic conditional
upsert. `workbook_sources.last_alert_at` — the same policy, already stored in
the database — paged **once** in six days of a continuously-failing condition,
which is the proof this is a storage choice, not a policy problem.

### Production outcome — verified 2026-09-10, three days after the deploy

Shipped as `ac0ab2f` (storm fix, D9/D10, D11) and `1869dcf` (BR-9), both
auto-deployed to CHAD-HQ on 2026-09-07. Measured on the live system 2026-09-10:

| What                               | Before                                      | After                                                   |
| ---------------------------------- | ------------------------------------------- | ------------------------------------------------------- |
| `dr3-vision-system` pages          | **18 in one day**, two fingerprints, hourly | **1 in three days** (`send_count = 1`)                  |
| Workbook `consecutive_failures`    | 398, climbing since 2026-09-01              | **0** — `last_success_at` 2026-09-10 21:03Z             |
| Workbook run outcomes, trailing 3d | every poll `not_found`                      | **272 `ok`**, 1 transient error, 0 `not_found`          |
| `workbook_sources.folder_path`     | literal `August 2026 Woodland`              | `…/{YEAR} Daily Logs/{MONTH_TITLE} {YEAR} Woodland`     |
| MyMRC mirror                       | processed/outbound frozen at 2026-09-03     | processed/outbound **2026-09-09**, hauls **2026-09-10** |

**The durable ledger is proven across a container recreate.** The 2026-09-07
deploy recreated ~19 containers at once — the second storm vector D1 identified,
because every in-memory ledger is wiped and every still-true condition re-pages
together. The `alert_cooldowns` row for `dr3-vision-container-start` went
`send_count` 1 → 2 on the SAME key, written by one process at 23:15Z and
incremented by a different process in a rebuilt container at 01:55Z. One page,
not nineteen.

**The business-day rule fired once, on the day D6 predicted it would.**
`mymrc-stale-mirror:woodland` paged at 2026-09-09 07:01Z with `send_count = 1`.
Counting from the 2026-09-03 record: Fri 09-04 = 1, Mon 09-07 excluded as a
`site_holidays` closure, Tue 09-08 = 2, Wed 09-09 = 3 — the first day the gap
exceeds two business days. That is BR-2's own escalation criterion firing on its
own schedule, at `default` under the new grade, once instead of 24 times, and
under D8's per-site fingerprint rather than two per-feed pages. The old 96h rule
had already been paging hourly for four days by that point.

**One transient failure, and the D10 columns did their job.** A single run errored
2026-09-09 19:50Z — `download item … → HTTP 503`, upstream Graph, self-healed on
the next poll. Its ledger row still records `folder_path_resolved` =
`…/September 2026 Woodland` and `file_name_matched` = `SEPT 2026 DAILY LOG
WOODLAND.xlsm`, so a reader can see the transport was looking in the right place
and had matched the right file. That distinction is what was missing for the six
days this incident ran.

### Follow-on decisions this work deliberately did NOT make

**BR-9 — the COR inbound gate and the EOD inventory flag on business days.**
**CLOSED 2026-09-07** by Bill's decision at 18:20 PDT: _"yes convert the COR gate
and EOD flag to business days too"._ Both now read the D6 rule; `INBOUND_STALE_DAYS`
is derived from `DEFAULT_MAX_BUSINESS_DAYS` so the three guards share one number and
cannot drift by omission again. Sized before shipping: maximum divergence is **one
day in either direction** (4 freeze onsets stricter, 6 looser), the EOD flag flips on
zero of the measured 38 days, and the COR `409` keeps its two forward paths. Full
measurement and the discarded COR replay are in ADR-0130 Amendment 2.

**BR-10 — `site_holidays` stops at 2027-12-31.** The seed covers 2026–2027 to match
the contract term (`prisma/seed/README.md`). From 2028-01-01 the closure set is
empty, which makes the D6 business-day rule slightly MORE eager (weekends are still
excluded) rather than silently disabled — but it is a dated cliff, not a surprise.
Append `prisma/seed/site_holidays.csv` before the 2027 year-end deploy.

### Operator actions

- **BR-1 — SEPTEMBER WORKBOOK: two defects, one needs Kelsey (or her successor),
  one is ours. — CLOSED 2026-09-07, verified 2026-09-10.** Both defects were
  closed in code, and the rename in option 1 below was never needed: the ADR-0130
  D9 tolerant matcher resolved `SEPT 2026 DAILY LOG WOODLAND.xlsm` on the first
  poll after deploy. `consecutive_failures` 398 → **0**; the catch-up wrote
  `rows_upserted = 3` / `rows_overwritten = 3` with **zero** rows skipped as
  billed, manual or mid-edit — so nothing the floor entered conflicted with the
  workbook and no reconciliation call is owed. Six days of data recovered. The
  original diagnosis is retained below as the record. Woodland's September daily log has **not been ingested since
  2026-09-01** — the floor has been filling it in and Vision has none of it.
  Verified read-only against the live drive 2026-09-07:

  |                        |                                                                                                 |
  | ---------------------- | ----------------------------------------------------------------------------------------------- |
  | Vision is looking for  | `…/2026 Daily Logs/`**`August 2026 Woodland`**`/`**`SEPTEMBER`**` 2026 DAILY LOG WOODLAND.xlsm` |
  | The file actually is   | `…/2026 Daily Logs/`**`September 2026 Woodland`**`/`**`SEPT`**` 2026 DAILY LOG WOODLAND.xlsm`   |
  | Live, and being edited | 692,880 bytes, modified **2026-09-04 10:40 AM PDT**                                             |
  - **Ours (no human needed):** `workbook_sources.folder_path` holds the literal
    `August 2026 Woodland`. ADR-0102 §5 specified the tokenised
    `…/{YEAR} Daily Logs/{MONTH_TITLE} {YEAR} Woodland` and `engine.ts:296`
    already calls `resolveMonthlyFolderPath` — **the code shipped and the
    production row was never migrated.** Re-tokenise the row.
  - **Theirs (needs a person):** the file is named `SEPT`, not `SEPTEMBER`.
    Fixing the folder alone still returns `not_found`. **Two ways to close it,
    Bill's call:**
    1. **Ask the file owner to rename it** to
       `SEPTEMBER 2026 DAILY LOG WOODLAND.xlsm` — one rename, done today, no
       code. Kelsey's availability ended 2026-08-08 (see preamble); this needs a
       named owner on the SVdP side. **Who owns the Woodland daily log now is
       itself an open question and nobody has answered it.**
    2. **Accept the tolerant matcher (ADR-0130 D9)** and never ask again. Only
       4 of the 7 months on that drive match the pattern exactly
       (`MARCH_2026 … TEMPLATE …`, `MAY … WOODLAND(1).xlsm`, `SEPT …`), so the
       exact-name contract is going to break again regardless of what happens
       this month. **Recommended, and it does not preclude the rename.**
  - **Backfill:** once discovery resolves, the September rows land on the next
    poll — the workbook is authoritative and the upsert is workbook-wins. **Check
    `rows_overwritten` on the first successful run**: any Vision-captured
    September day that the workbook disagrees with will be overwritten with an
    audit row, and that is the first time anyone will see the size of the
    divergence.

- **BR-2 — MyMRC Friday 2026-09-04 is genuinely missing; RE-CHECK TUESDAY
  2026-09-08. — CLOSED 2026-09-10. No MRC call needed.** The source caught up on
  its own: `processed` and `outbound` now hold **2026-09-09** and `hauls`
  **2026-09-10**. The gap did cross the Wednesday line first, and the business-day
  rule paged exactly once for it on 2026-09-09 — the escalation this item
  specified, firing without a human having to remember the date. The prediction
  below was right about the cause and one business day optimistic about the
  recovery. The mirror's newest `processed` / `outbound` business record is
  2026-09-03. Every Friday since 2026-06-05 carries 1 processed + 8–11 outbound
  rows; 2026-09-04 carries none. **The scraper is not the cause** — the list
  paginates newest-first, `rows_upserted = 800` every run, and detail coverage is
  1018/1018 and 4789/4789 (`details=0` means "nothing new to fetch", not a
  failure). The `hauls` feed **does** hold a delivered record for 2026-09-04, so
  trucks arrived; processed/outbound are posted at the source with a one-day lag
  by a person, and Friday before Labor Day is exactly when that does not happen.
  **Expected to self-close on 2026-09-08.** If it has not by **Wednesday
  2026-09-09**, it is a real upstream gap → ask MRC. Do **not** run the bounded
  catch-up for this — the record does not exist upstream, so there is nothing to
  catch up to.

### Decisions waiting on Bill

- **BR-3 — who owns the Woodland daily log now?** BR-1 needs a name on the SVdP
  side for anything requiring a rename, and the register's preamble already
  records that everything blocked on Kelsey is blocked with **no owner**. This is
  the first item since then that needs one and cannot proceed on Vision's side
  alone. **Asked 2026-09-07; still unanswered as of 2026-09-10 — but no longer
  blocking.** D9's tolerant matcher closed BR-1 without a rename, so this is now a
  standing ownership gap rather than an outage cause. It is the second item in this
  register blocked on a person who no longer has one, and the first one is why this
  incident ran six days before anyone noticed.
- **BR-4 — accept `stale_mirror` at `default` instead of `high`?** ADR-0130 §6
  downgrades it: it is an internal reconciliation input, never customer-visible,
  so ADR-0037 Q2 says it is not an hour-response signal. It escalates back to
  `high` at ≥5 business days behind. **Proceeding on this reading; say so if a
  stale mirror should still buzz within the hour.**

### Accepted residuals (recorded, not actions)

- **BR-5 — the 96h freshness threshold produced 3 false pages in 38 days — REPLACED, AND CONFIRMED IN PRODUCTION 2026-09-10.** Live behaviour matches the replay: across 2026-09-07 → 09-10 the business-day rule stayed silent through a holiday Monday that the 96h rule had been paging on hourly, then fired once on 2026-09-09 when the gap became real. Original finding: and
  every one landed on a Monday or Tuesday. A feed that advances only on business
  days cannot be measured in calendar hours; an ordinary Monday peaks at 83–99 h
  against a 96 h threshold, so whether the phone rings is decided by what time on
  Saturday MyMRC posted Friday's row. Replaced with a business-day threshold
  (ADR-0130 D6) which, replayed over the same 38 days, fires **once** — on the
  real 2026-07-31 outage — and is also _earlier_ on a real freeze.
- **BR-6 — the doc-ingest discovery-gap page fires one scan too early.** The
  probe errored on 8 of ~2,400 scans over 26 days (0.33%) and the next attempt
  15 minutes later succeeded every time; `gap_count` has been 0 with
  `reachable_count = watched_count = 11` on every successful scan since
  2026-08-17. Upstream Graph 500 (`XapSearchWorkflowProviderV3`), Microsoft's own
  text is "please try again". Now requires 3 consecutive failures (ADR-0130 D11).
  A real `gap_count > 0` still pages on its leading edge. **Shipped; no
  discovery-gap page has fired since (2026-09-07 → 09-10).**
- **BR-7 — "the ADR shipped, the data did not" is now a pattern, not an
  incident.** ADR-0102's folder-rollover decision was correct, was implemented in
  `engine.ts`, and the production `workbook_sources` row was never migrated to
  it — so the defect ADR-0102 explicitly predicted in writing arrived thirty days
  later anyway. ADR-0130 D10 adds a save-time guard for this one row. **The
  general question — what else is a shipped ADR whose production data was never
  moved? — is open and unaudited.**
- **BR-8 — `1-800-Got -Junk- Windsor` is still unmatched** in every hauls upsert
  (`source_id=null`, `name_at_sync` retained, so nothing is dropped). Note the
  stray spaces around `-Junk-`; it is a source-name normalisation miss, not an
  ingestion failure. Unchanged by this session.

---

## 0.BQ — 2026-08-27 the first ADR-0126 digest, triaged with Bill — **EXECUTED (ADR-0129), one residual, one item still staged**

Bill answered all three digest lines in session; everything answerable shipped
or executed same day (commit + one-off script, ADR-0129):

- **BN-1 CLOSED — the four unmailed decisions were filed by hand.** Bill:
  "Mary already filed these." All four stamped
  `decision_mail_filed_out_of_band_at` (new ADR-0129 D1 columns) with the note
  naming Mary's filing and Bill's confirmation; `decision_mail_sent_at` stays
  NULL truthfully. Digest line, queue chip, filter and count all clear from
  the same predicate. **Nothing was re-sent, deliberately.**
- **Routing warning CLOSED — and it had named the wrong man.** Daven Stetson:
  Bill says NOT an approver → roster row expired (Kelsey pattern; expiry job
  reaps+audits). Patrick Dills: approver, peer → Rick Albritton → added to the
  ADR-0046 roster + routing row via `saveRoutingRow`. W1 itself was enumerating
  user ROLES, not the roster — fixed (ADR-0129 D2) so a non-approver manager
  can never appear in the warning again.
- **BQ-1 (residual)** — a future hand-filed decision needs the out-of-band
  stamp, and there is no admin UI for it; it is a one-off script or authorized
  direct write until one exists. Build only when the second real case appears.
- **One-off EXECUTED against prod 2026-08-27 1:47 PM PT** and read back:
  Daven's roster row expired, Patrick on the roster + routed → Rick (row
  `0d551aa2…`), all four BN-1 rows stamped out-of-band with `sent_at` still
  honestly NULL. Tomorrow's 06:00 digest is the end-to-end proof: the routing
  warning and the unmailed-decisions section should both be gone.
- **BO-4 CLEAN-20 APPLIED — Bill's confirm, 2026-08-27 2:39 PM PT.**
  `scripts/one-off/2026-08-27-bo4-workbook-classification.ts` read the LIVE
  workbook via the workbook-sync Graph transport (`list` tab + `variables`
  Mileage_Table, both side-by-side copies cross-checked), matched via the
  alias resolver — **47 trans-charge names → 20 CLEAN / 11 FLAGGED /
  16 UNMATCHED** (full buckets: `docs/2026-08-27-bo4-staging-proposal.md`).
  Bill reviewed and said "apply the clean 20": all 20 sources now carry
  `is_trans_charge = true` + the workbook's DR3-Woodland-Primary
  `canonical_mileage`, verified by read-back, 20 audit rows. Two honest
  caveats: (1) Ord Ranch Road's workbook mileage 53.8 stored as 53 (Int
  column; same $925 tier either way); (2) the 06:00 uncharged-freight line
  counts trailing-30-day LOADS (`transport_charged` is stamped at verify
  time), so it shrinks as newly-verified loads from these sources arrive and
  old ones age out — it does not vanish overnight, and that is the
  instrument being accurate, not a failure of this apply.
- **BO-4 residue WORKED with Bill — 2026-08-27 evening, all 27 dispositioned**
  (`scripts/one-off/2026-08-27-bo4-residue-apply.ts`, dry-run→apply→read-back;
  now **26 trans-charge sources + 8 aliases**, every write audited):
  - **Six more classified.** Five drifted spellings aliased onto their real
    Woodland sources and classified with the workbook mileage — South Tahoe
    Refuse Co 122 · Happy Camp Transfer Station 309 · Loyalton Transfer
    Station 153 (workbook says "Loyalton Sanitary Landfill"; the mirror's
    Woodland hauls land under the Transfer Station name — same account) ·
    Scott River Watershed Council 262 · Evans Furniture 36. Plus
    **Pleasanton at 90 mi** — Bill's call on the workbook's own 90-vs-8
    disagreement (the 8 duplicates Pleasanton's Stockton-Primary distance;
    geography and the row's own $925 rate support 90).
  - **Three alias-only** (no workbook Woodland mileage, classification stays
    false): Chester Tranfer → Chester Transfer Station · City Of San
    Leandro → City of San Leandro - Public Works Department · Woodsfords
    Washoe Tribe Wellness Center → Washoe Tribe … Woodfords Fire House
    (same Woodfords location; mirror hauls land under Fire House).
  - **Dropped, deliberately:** the two event labels (City Of Chico Event,
    Event — events bill under the Event Mile Rate, not source freight) and
    the Stockton-side accounts with ZERO Woodland hauls ever (Diamond
    Recycling, EcoHaul, Gather Home, Salvation Army SFARC, Goodwill greater
    east bay, Cons Corp San Francisco). They belong to the shared workbook,
    not to Vision's Woodland source table. If one ever delivers to Woodland,
    the D4 reconciliation queue surfaces it.
  - **Nine go to Rick (new §2 S-11):** flagged trans-charge sources with NO
    Woodland mileage anywhere in the workbook — Bay Counties SMART, Big Oak
    Flat, CCNB Novato, GVCC Stockton Yard, Recology of the Coast, SJ County
    Foothill, WARF-Buena Vista, 1800 Got Junk Concord, Spirit Logistics,
    Speedy Delivery Union City. No guessing (ADR-0128 D10); they classify
    the day Rick supplies a number.

## 0.BP — 2026-08-26 the MyMRC launch crash the ledger could not see — **FIXED (ADR-0111 Amendment 1), one watch item**

The 1:00 PM PT scrape tick died at Chromium launch — `chrome-headless-shell`
SIGSEGV, the 08-18 incident's P6 shape, this time in a top-of-hour slot (19
clean hourly runs preceded it since the container start). The crash bypassed
the ADR-0111 guard entirely: no `__session__` ledger row, no page, exit 1 to
the `fatal:` handler. The ledger read 100% green through it. The 12:01 PM run
was the last clean one at time of fix; the 2:00 PM tick was expected to heal it
(both prior occurrences were isolated single-tick events).

**Shipped same day:** launch failures now write a `__session__` row (status
`error`) and share the login-failure paging policy — silent lone blip, page on
repeat (`mymrc-launch-failed:admin`), per-feed count, window widened 60→75 min
so consecutive hourly failures actually land inside it. ADR-0111 Amendment 1 +
CHANGELOG 2026-08-26 carry the record.

- **BP-1 (watch)** — the SIGSEGV root cause is still unexplained (not OOM; 2
  occurrences in 8 days, both isolated). The ledger can now see the class: if
  `__session__` rows with `browser launch failed` start clustering, dig into
  the Chromium launch flags (`--enable-unsafe-swiftshader`) or pin the
  Playwright image. No action while occurrences stay isolated.

## 0.BO — 2026-08-25 the Lake County truck was worked on the Mt View haul card — **CORRECTION EXECUTED 4:48 PM PT; PREVENTION SHIPPED 5:30 PM PT**

**Disposition:** BO-1 done · BO-2 partly closed (operator conversation still Bill's)
· **BO-3 fixed (ADR-0127)** · **BO-4 instrumented, seed AWAITING BILL (ADR-0128)**
· **BO-5 skipped, reasons recorded** · **BO-6 fixed AND EXECUTED (ADR-0128)** ·
**BO-7 fixed + backfilled 133/133 (ADR-0128)**. Shipped in `b78e905`, live on
CHAD-HQ 2026-08-25 6:01 PM PT (health gate `status:ok` in 91 ms).

**The correction is applied.** Bill authorized the proposed re-point (BO-1) and
it was executed the same evening by
`scripts/one-off/2026-08-25-bo-lake-county-repoint.ts`. The evidence and the
reasoning below are kept verbatim as they were written before the write; the
**After-state** section at the end records what actually landed, what was
deliberately NOT done, and the two decisions that survive.

Two of the four proposed legs were executed; **legs 3 and 4 were refused on
measured evidence and are now BO-4 and BO-5**. Read the After-state before
acting on the proposal above it.

### What happened (Woodland, 2026-08-25, times Pacific)

The 9:30 AM truck was **Lake County Waste Solutions, haul H-138155**, carried by
**Ron Lawrence & Son** (truck 113 / trailer 10744). It was worked, start to
finish, on the **Recology Mountain View** haul card **H-138504** — a different
supplier on DR3's own transport account.

|             | Load `4a8f071d-5fdb-4a02-801b-a9a879a60f30`                  |
| ----------- | ------------------------------------------------------------ |
| Card tapped | Recology Mountain View, expected slot `3ab8434d…` (H-138504) |
| Operator    | Nate Cullison                                                |
| Arrived     | 9:45 AM · weight ticket declared "none" 9:45 AM              |
| Unload      | 10:01 AM → 10:56 AM (3,308 s), 11 stacks, `multiplier` mode  |
| Units       | **135**                                                      |
| Submitted   | 10:56 AM, status `submitted`                                 |

Three independent sources agree the truck was Lake County's:

1. **The BOL photo attached to that load** (`loads/4a8f071d…/bol/fa4bad65…jpg`,
   captured 9:45 AM) reads `Unique BOL # H-138155`, `Facility: LAKE COUNTY
WASTE, 230 Soda Bay Road, Lakeport CA`, `Transporter: RON LAWRENCE AND SON
TRANSPORT, INC.`, arrival `8/25 @ 9:30 AM`, certified net weight 23,600 lbs,
   signed Janette Tomas / Manager.
2. **MyMRC's own mirror** (`mymrc_hauls_mirror`): H-138155 →
   `program_unit_count = 135`, `recycler_reported_delivery_date = 2026-08-25`.
   H-138504 → `program_unit_count = 0`, delivery date NULL.
3. **The count matches exactly** — 135 counted on the floor, 135 reported by the
   recycler against H-138155.

The door-open photo on that load shows a real trailer full of mattresses at the
dock, so the load itself is genuine. Only its attribution is wrong.

### The live hazard found while investigating

At **4:21 PM** Janette Tomas opened the still-free Lake County slot `8ee5588e…`
(H-138155) as load `ff061601-2d65-40d9-9499-a537aaf82bb9`, captured a "BOL"
photo and a "door open" photo that are both **pictures of the office floor** (no
truck, no dock), declared no weight ticket at 4:27 PM, and stopped. As of
4:36 PM it sits at `arrived` with zero stacks.

This reads as an uncoordinated floor-side attempt to re-file the morning load on
the correct card. **If it is completed, Woodland books ~270 units for one
135-unit truck** — the misfiled Mt View load is already inside
`INVOICE_STATUSES` (which includes `submitted`). Nate/Janette must be told to
stop before anyone taps further.

### What is NOT affected

- **No staff mail fired.** Zero `notify_staff` audit rows in the 17:56–18:30 UTC
  window around the submit; the submit path notifies nobody.
- **No invoice exists yet** — `select count(*) from invoices` = 0, so nothing has
  been filed against the wrong supplier.
- **Floor inventory is untouched** — `VERIFIED_INBOUND_STATUSES` is
  `verified/submitted_to_mymrc/processed`; a `submitted` load is not yet in the
  running balance. That protection ends the moment a manager verifies it.
- `mymrc_submission_deadline` is NULL on the load; no clock is running.

### Why the obvious fixes are wrong

- **Reopening / un-submitting the Mt View load fixes nothing.** The load is real;
  its 135 units are real. Reopening leaves them attributed to Recology Mountain
  View and re-opens a dock card for a truck that left six hours ago.
- **`voidLoad` (ADR-0090 D2, reason `wrong_haul`) is the right-shaped tool and is
  refused here.** `ALLOWED_PRIOR.voided` stops at `finished`; ADR-0090 D2.3 is
  explicit that past `submitted` "the load has left the floor's hands… a
  floor-side void there would silently restate a filed number", and hands it to
  ADR-0073 — which does not exist yet.
- **Closing Lake County on Nate's behalf is refused by the flow's own shape.**
  The close captures operator-supplied data (BOL photo, weight-ticket decision,
  door-open photo, per-stack counts). Synthesising any of it would fabricate a
  compliance record.

### Proposed correction (as written before execution — see After-state for what landed)

Re-point the existing load rather than destroy and re-enter it — the photos,
stacks, timings and signatures are all correct for the Lake County truck:

1. Void the duplicate `ff061601…` first (it is `arrived`, so `voidLoad` accepts
   it — reason `wrong_haul`), which severs and frees slot `8ee5588e…`.
2. On `4a8f071d…` set `source_id` → Lake County (`a471ef1d…`), `transporter_id`
   → Ron Lawrence & Son (`3bf3ea0e…`), `expected_load_id` → `8ee5588e…`; free
   the Mt View slot `3ab8434d…` so H-138504 can be checked in when that truck
   actually arrives.
3. Re-derive the freight leg. This is the money consequence: Mt View is a
   **self-haul on the DR3 parent account** (`transport_charged = false`), Lake
   County is a **third-party Ron Lawrence haul**. Left alone, a billable
   transport leg is understated.
4. Record the paper BOL's certified net weight (23,600 lbs) if Bill wants it —
   the operator declared "no weight ticket" while holding one.

**BO-1 — DONE (2026-08-25).** Bill authorized the scripted, audited correction.
Executed by Claude Code at 4:48 PM PT; see After-state.

**BO-2 — PARTLY CLOSED (2026-08-25).** `ff061601…` is now `voided`
(`wrong_haul`) and no longer appears in any operator-actionable set, so it
**cannot** be completed — the double-count hazard is closed mechanically rather
than by instruction. What remains for a human: the two office-floor photos on it
are junk compliance records that survive the void, and Nate/Janette should still
be told what happened and why, so the same re-file attempt is not repeated on the
next mis-tap. Owner: Bill.

**BO-3 — FIXED (2026-08-25, ADR-0127).** H-138504 (Mt View, 8:30 AM appointment)
and H-138155 (Lake County, 10:00 AM) sat adjacent on the queue. The haul chip
shipped; it was not enough.

The question above was "should the check-in screen surface the transporter
name". **It already did** — measured on production: the queue card renders
`source_name_at_sync` and `transporter_name_at_sync`, and both slots carry them
(`St. Vincent de Paul Society of Lane County, Inc - DR3 parent account CA` vs
`Ron Lawrence & Son`). So the diagnosis had to move: the identifying facts were
not absent, **one tap committed to them**. A chip nobody is asked about is a chip
nobody reads, and the card's largest element was the appointment time.

Shipped: check-in is now a two-tap confirmation in `QueueRow` — the single
component behind BOTH `/queue` and `/hauls` — reading back the haul number, the
supplier and **carried by**, with the carrier deliberately not the faintest line
on the panel. The confirmed haul number travels and `startInboundLoad` compares
it against the slot inside the writing transaction (`409 haul_number_mismatch`).
Required, not optional. Full reasoning, alternatives and cost in ADR-0127.

**BOL-photo OCR is NOT built** and is recorded as the next rung rather than
half-attempted: the attached BOL reads `H-138155` in plain text, so a machine
comparison would have caught this at 9:45 AM — but it needs an OCR path, a
confidence policy, and an answer to whether a low-confidence read may BLOCK a
truck on the dock. ADR-0127 §Alternatives; ADR-0128 §Follow-ups.

### Before-snapshot (for reversibility)

`inbound_loads.4a8f071d-5fdb-4a02-801b-a9a879a60f30` — `status=submitted`,
`source_id=2c5e6f34-192a-42c2-8bd6-edb9e1665cf0`,
`transporter_id=8a13378c-6c7e-4f36-bff0-aa1458eaea96`,
`expected_load_id=3ab8434d-8d65-4f0d-b9d3-cfa9e65f44fe`, `total_units=135`,
`arrived_at=2026-08-25T16:45:20.236Z`, `unload_started_at=17:01:30.863Z`,
`unload_finished_at=17:56:39.297Z`, `submitted_at=17:56:41.018Z`,
`weight_skipped_at=16:45:43.433Z`, `unload_duration_seconds=3308`,
`time_to_unload_start_seconds=971`, `count_mode=multiplier`,
`transport_charged=false`, all void/freight/weight/external-id columns NULL,
`assigned_operator_id = submitted_by_id = 21a42252…` (Nate Cullison).

`inbound_loads.ff061601-2d65-40d9-9499-a537aaf82bb9` — `status=arrived`,
`source_id=a471ef1d-6686-44c4-8270-68c59f7a48e5`,
`transporter_id=3bf3ea0e-fb43-43e9-8d0b-8a006c64d9f8`,
`expected_load_id=8ee5588e-ab61-4986-bb5c-5f0204661dcf`,
`arrived_at=2026-08-25T23:21:20.252Z`, `weight_skipped_at=23:27:44.342Z`,
`assigned_operator_id=e319ec7a…` (Janette Tomas), everything else NULL.

### After-state — EXECUTED 2026-08-25 4:48 PM PT (23:48 UTC)

Script: `scripts/one-off/2026-08-25-bo-lake-county-repoint.ts`, run dry first
(preconditions PASS), then `--apply`. Both rows were re-read live immediately
before the write and matched the before-snapshot **byte for byte**; the whole
before-snapshot also rides the `updateMany` WHERE (ADR-0118 D1), so a row that
had moved would have matched zero and rolled the transaction back.

**Leg 1 — the duplicate is voided.** Through the shipped `voidLoad`
(ADR-0090 D2), not by hand.
`inbound_loads.ff061601…` — `status=voided`, `void_reason=wrong_haul`,
`voided_at=2026-08-25T23:48:37.834Z`, `expected_load_id=NULL`,
`voided_from_expected_load_id=8ee5588e…`, `total_units` still NULL.
Woodland's open-dock set (`OPEN_DOCK_STATUSES`) now returns **zero rows**, and
`voided` is a prior for no transition in `ALLOWED_PRIOR`, so no operator can
advance it and `load-workflow.tsx` renders it as a terminal closed load.

**Leg 2 — the real load is re-pointed.** `inbound_loads.4a8f071d…` now reads
`source = Lake County Waste Solutions, Inc.`,
`transporter = Ron Lawrence & Son`, `expected_load_id = 8ee5588e…` (**H-138155**).
Everything else is untouched and verified so: `status=submitted`,
`total_units=135`, 11 live stacks summing 135, `arrived_at=16:45:20.236Z`,
`unload_started_at=17:01:30.863Z`, `unload_finished_at=17:56:39.297Z`,
`submitted_at=17:56:41.018Z`, `weight_skipped_at=16:45:43.433Z`,
`unload_duration_seconds=3308`, `time_to_unload_start_seconds=971`,
`count_mode=multiplier`, operator and submitter still Nate Cullison.
The Mt View slot `3ab8434d…` (**H-138504**) is now **childless and not
cancelled** — free for that truck to check in.

**Verification, fresh queries after the write:**

| Check                                        | Result                                                         |
| -------------------------------------------- | -------------------------------------------------------------- |
| MyMRC mirror vs Vision, H-138155             | 135 = 135                                                      |
| MyMRC mirror vs Vision, H-138504             | 0 = 0                                                          |
| Woodland running-balance basis               | 464,413 units — **unchanged** (`submitted` ∉ verified-set)     |
| 2026-08-25 invoice basis by source           | Recology Mt View row gone; Lake County 1 load / 135 units      |
| `notify_staff` audit rows since the baseline | **0** (total still 346; last was 4:25 PM PT, pre-correction)   |
| `audit_log` total                            | 17,875 → 17,878 — exactly the three rows this correction wrote |

Three audit rows, no more: `voidLoad`'s own in-transaction row; a supplementary
attribution row; and the re-point's before/after row carrying the full reason.

**The void's audit row names Janette Tomas, and she did not decide it.**
`voidLoad` takes an `operatorUserId` and both ownership-checks **and attributes**
on it — `voidLoadAction` (an operator server action) is its only caller, so there
is no manager-actor or label-actor void path anywhere in the build. The choice
was: borrow her id and get the shipped transition guard, the slot severing and
the ADR-0090 C audit shape; or hand-roll five column writes to get the label
right and throw all of that away. The first is recoverable with an extra
append-only row, the second is not — so an immediately-following audit row under
`actor_label = system:bo-lake-county-repoint (…)` names the real actor and the
authorization. **A reader of `inbound_loads.voided_by` alone will still get the
wrong answer.** That is a gap in the void path, not a gap in this record — see
BO-6.

### Legs 3 and 4 were REFUSED on measured evidence

**BO-4 — the freight leg was NOT re-derived, and the premise for doing so did
not survive contact with the data.** §0.BO argued a Ron Lawrence haul is a
billable third-party leg understated at `transport_charged = false`. Measured on
production before writing:

- `sources.is_trans_charge` is **false on all 176 sources** — there is not one
  `true` row. This is the classifier the verify gate derives
  `transport_charged` from (`verify-gate.ts`, ADR-0125 G-2), and it has never
  been populated.
- `transport_charged` is **false on all 774 inbound loads**, with `freight_cents`
  and `fuel_surcharge_cents` NULL on all 774 — including **all 74 Ron Lawrence
  loads** and the one prior Lake County load (`9bd22dd4…`, 2026-08-05, 125
  units).

So there is no precedent to match: the "precedent" is the absence of a writer,
not a business decision. Setting `true` by hand on this one load would make it
the **only** true row in the table and therefore the sole input to
`resolveTransportationInputs` (`where transport_charged = true`) — with a NULL
`freight_cents` — which is a sharper distortion than a consistent understatement
shared with its 74 siblings. Left at `false`; re-pointing the source is precisely
what makes the app derive it correctly the moment the seed is fixed.
**The real question this exposes is bigger than one load:** no Ron Lawrence haul
has ever carried a freight charge in Vision, and nothing in the system is capable
of noticing. Bill decides whether `sources.is_trans_charge` is wrong seed data
(and for which sources), or whether these hauls genuinely carry no DR3 freight
leg. Owner: Bill.

**BO-4 — INSTRUMENTED 2026-08-25 (ADR-0128 D10–D12). NO SEED WRITTEN. STILL
BILL'S DECISION.**

The repo was searched exhaustively for authoritative rates and flags. The result
splits, and it is not what the paragraph above assumed:

- **The rate card EXISTS and is seeded.** The CA mileage-tier zone table
  (`prisma/seed.mjs` `seedTransportRateTiers`, 7 tiers, $425 / $600 / $925 /
  $1,450 / $2,000 / $2,500 / $3,000, effective 2026-01-01); the CA fuel-surcharge
  formula (`state_program_rules`, `(EIA $/gal ÷ 6.5) × miles`, applied strictly
  above $5.05 — OR is structurally impossible by design); and a resolver chain
  (`billing-rates/freight-resolver.ts`) that raises a typed error rather than
  silently billing zero.
- **WHICH sources are transport-charged does NOT exist anywhere in this repo.**
  Not in a seed CSV, not in an ADR, not in a migration, not in `.env.example`.
  All that exists is a COUNT (the workbook `list` tab's "47 trans-charge sites";
  a 2026-07-03 handoff says "~49" — the two documents disagree), a POINTER to
  where the truth lives (`variables!Mileage_Table`, 61 rows, carrying both the
  per-account haul rate and the mileage), and an explicit deferral: ADR-0037
  §"Deferred (needs Rick's data, out of scope here) … left at the `false` default
  so no false trans-charge variance rows are produced." `account_haul_rates` is
  seeded EMPTY for the same stated reason.
- **So `false` on 176 sources is the ABSENCE of data, not wrong data.** No seed
  script was written and none is proposed — seeding a guess would launder the
  absence into truth, which ADR-0040's consequences already forbid.

**What Bill has to do, and where:** `/admin/sources` (shipped by ADR-0125 D7)
writes both `is_trans_charge` and `canonical_mileage` with an audit row. The
inputs are the workbook's `list` tab (~47 site classifications) and
`variables!Mileage_Table` (61 mileages). Alternatively, record the decision that
these hauls carry no DR3 freight leg — in which case the instrument below should
be told so rather than silenced.

**What shipped instead: the silence is now visible.**
`src/lib/loads/uncharged-freight.ts` counts billing-ready loads on a third-party
truck (`transporters.is_internal = false`) with `transport_charged = false` over
the trailing 30 Pacific days, and contributes ONE line to the 06:00 AP digest.
Measured on production 2026-08-25: **103 loads / 11,734 units / 7 carriers**, all
Woodland. Keyed on the TRANSPORTER rather than the source deliberately — the
verify gate leaves a sourceless load's column untouched by design, so `false` on
the source side cannot distinguish "classified as free" from "never classified".
Graded **digest-tier, not a page** (ADR-0037: fails the gate on Q1 and Q3) — no
ntfy, and it does not raise the digest to high priority.

**Expect this line every weekday morning until the classification is entered.**
That is the instrument working, the same way ADR-0126's four orphaned decisions
are. Owner: Bill.

**BO-5 — the BOL's 23,600 lb certified net weight was NOT recorded.** It does not
fit cleanly and was not forced:

- `weight_lbs` is captured in the app only alongside a `weight_ticket` **photo**
  (`stage-weight.tsx`); this load has a `bol` photo and two `door_open` photos
  and no weight ticket. Writing the number would mint a weight with no evidence
  behind it and a fabricated `weight_captured_at`.
- `correctWeight` (ADR-0090 Am.1 B) refuses a `submitted` load by design —
  `CORRECTABLE_STATUSES` stops at `finished`, the same boundary that refuses the
  void.
- The operator's declaration is not false. A BOL certified net weight is not a
  scale ticket, and the schema is explicit that "no ticket" and "a ticket
  weighing nothing" are different claims. `weight_skipped_at` stands.

If Bill wants the 23,600 lbs in Vision, it needs a field that means "weight per
the BOL" or an ADR-0073 manager correction with its own evidence rule — not this
column. Owner: Bill.

**BO-5 — SKIPPED 2026-08-25, deliberately, and this is the reason.** Re-examined
with a mandate to add a distinct BOL-certified-weight field if a clean, small
mechanism existed. There is not one, and the honest version is not small:

- **A column alone would be a field with no writer and no reader.** Nothing on
  any operator or manager surface captures a BOL-declared weight, and nothing
  renders one. Adding `bol_declared_weight_lbs` and scripting 23,600 into it for
  a single row produces a column that exists for exactly one load — shipped, and
  indistinguishable from dead. The repo has paid for that shape before.
- **The capture path does not exist and is not trivial.** The load is
  `submitted`; there is no post-submit operator flow, and `correctWeight`
  (ADR-0090 Am.1 B) refuses `submitted` by design at the same boundary that
  refuses the void. A real capture path is a manager surface — which is ADR-0073,
  still unbuilt.
- **The semantics are a compliance question this repo cannot answer.** Weights
  feed billing and MRC compliance (CLAUDE.md). Whether a BOL certified net weight
  counts for anything under the MRC contract, and whether it may ever substitute
  for a scale ticket, is not written down anywhere here. Guessing and shipping a
  field would be deciding it silently — the one thing CLAUDE.md's "never bury a
  product decision in code" forbids.
- **Nothing is lost by waiting.** The number is preserved in three places: the
  BOL photo on the load (`loads/4a8f071d…/bol/fa4bad65…jpg`), this register, and
  the CHANGELOG. `weight_skipped_at` stands and remains TRUE as the operator
  declared it — a BOL certified weight is not a scale ticket.

**Sketch for whoever picks this up:** a nullable `bol_declared_weight_lbs` plus a
`bol_weight_source` distinguishing it from `weight_lbs`, captured on the ADR-0073
manager-correction surface with the BOL photo as its required evidence, and
excluded from every scale-ticket compliance reader by name rather than by
convention. Owner: Bill.

**BO-6 — FIXED (2026-08-25, ADR-0128 D5–D9), including the row it was found on.**
`voidLoad` now takes an `actor` distinct from the holder: `operatorUserId` keeps
its one job (the ownership check, unchanged), and a non-user actor gets the new
nullable `inbound_loads.voided_by_label` in the `audit_log.actor_label` shape.
When a label actor is supplied `voided_by` is set to **NULL** rather than left on
the holder — a reader of that column alone must get no answer, not a wrong one. A
validated CHECK constraint enforces exactly one of the pair on a voided row, and
an `actor` that names nobody is refused (`422 void_actor_required`) rather than
normalised back to the holder. A void with no `actor` — the floor's own panel — is
byte-identical to every void written before this.

**EXECUTED against production 2026-08-25 6:03 PM PT**, after the ADR-0128
migration landed at 6:01 PM PT (`20260857_adr0128_void_actor_label`,
`finished_at = 2026-08-26 01:01:46 UTC`; the CHECK constraint reports
`convalidated = t`, so it validated against all 774 existing rows rather than
landing `NOT VALID`). The script refused correctly before that — its own
precondition asserts the column exists — and was run dry first, its before-state
matching this register's after-state byte for byte.

`ff061601…` now reads, on a fresh query taken outside the script:

| Column                         | Value                                    |
| ------------------------------ | ---------------------------------------- |
| `voided_by`                    | **NULL**                                 |
| `voided_by_label`              | `system:bo-lake-county-repoint (…BO-1…)` |
| `assigned_operator_id`         | Janette Tomas — she DID hold it          |
| `status` / `void_reason`       | `voided` / `wrong_haul` — unchanged      |
| `voided_at`                    | `2026-08-25T23:48:37.834Z` — unchanged   |
| `voided_from_expected_load_id` | `8ee5588e…` — unchanged                  |

**Janette Tomas's name is off the decision she did not make**, and the holder
fact — which is true — is still on the row where it belongs. One audit row was
written (`system:bo6-void-actor-correction …`). Across the whole table, both
voided rows satisfy the exactly-one-actor invariant.

**The other voided row still names her, and that is CORRECT — checked, not
assumed.** `3bef297d…` (2026-08-21, `other` / "Load has bed bugs") shows Juan
Perez starting and working the load, Janette taking it over at 17:46:00 and
voiding it 45 seconds later. She was the actor there. It is left alone.

The original finding, verbatim:

**BO-6 (as found) — `voidLoad` cannot record a non-operator actor.** Surfaced by executing
this correction. `voided_by` is a bare `users.id` and the audit row's
`actor_user_id` comes from the same argument, so any void performed on an
operator's behalf — by a manager, by a script, by ADR-0073 when it exists —
silently attributes itself to that operator. The repo's own one-off convention
(2026-08-06 terex-ledger) is "a label rather than a borrowed `users.id`", and the
void path has no way to honour it. Small fix, real audit consequence; folds
naturally into ADR-0073's scope.

**BO-7 — FIXED (2026-08-25, ADR-0128 D1–D4), forward and backward.**
`startInboundLoad` now copies `external_mymrc_haul_id` from the slot onto the
child load at check-in — COPIED, not read through the parent link, because a void
severs that link and would take the answer with it. The void therefore severs the
number too: the column is UNIQUE, so a voided load that kept it would kill the
very re-check-in the void exists to enable, on a raw `P2002` the collision guard
correctly refuses to absorb.

Backfill: `scripts/one-off/2026-08-25-bo7-haul-id-backfill.ts` (dry-run default),
run with `--apply` at 5:19 PM PT. **133 of 133 loads stamped** — 130 `submitted`,
3 `rejected`, all Woodland, zero UNIQUE collisions — each with its own append-only
audit row under `actor_label = 'system:bo7-haul-id-backfill …'`. Verified after
the run: **133/133 match a row in `mymrc_hauls_mirror`**, so they are genuinely
reconcilable rather than merely non-null, and `4a8f071d…` now carries H-138155.
The other 641 aggregate and paper loads have no parent slot and were NOT
synthesised.

**Expect the next MyMRC reconciliation upload to behave differently** — dock loads
that previously fell out as `missing_in_dr3` will now match, and may surface real
`count_mismatch` / `weight_mismatch` items that were hidden behind the blanket
non-match. That is the point, not a regression. The original finding, verbatim:

**BO-7 (as found) — `external_mymrc_haul_id` stays NULL on `4a8f071d…`.** Not in scope and
not a regression (it is NULL on all 74 Ron Lawrence loads — it is written only by
the MyMRC bridge and the EOD add-line, never by a dock capture). Worth knowing
that the reconciliation upload matches DR3 loads to external haul rows **on that
column**, so no dock-captured load is reconcilable today. Systemic, not this
load's.

---

## 0.BN — 2026-08-25 AP decision-mail blindness closed (ADR-0126)

The prevention shipped. What is still OPEN:

- **BN-1 — FOUR orphaned decisions are NOT re-sent (Bill's decision).** The
  sweep was run read-only against prod on 2026-08-25 and returned **four** rows,
  not the two the manual investigation found:

  | Request     | Status   | Decided    | Vendor                          | Amount    |
  | ----------- | -------- | ---------- | ------------------------------- | --------- |
  | `1ee8e502…` | rejected | 2026-07-31 | —                               | —         |
  | `ffa0b0d6…` | approved | 2026-07-31 | Quality Mobile dba Trailer Proz | $3,315.99 |
  | `eec29987…` | approved | 2026-08-05 | Carlos Linares Bro              | $8,950.00 |
  | `74daa199…` | rejected | 2026-08-19 | —                               | —         |

  **The two new ones are APPROVALS — $12,265.99 of invoices accounting was never
  told to pay.** That is a payment exposure, and arguably more urgent than the
  two rejections that prompted this work. All four are stamped, so the documents
  exist in Vision; only the mail is missing. Bill should decide per row whether
  Mary already filed it by hand (July invoices may well have been chased another
  way) before anything is re-sent.
  ADR-0126 deliberately does **not** touch them — re-sending is Bill's call, and
  an auto-re-send could duplicate a filing Mary has already made by hand. They
  now appear in the 06:00 digest and carry the red `mail not sent` chip in the AP
  queue, and they will keep appearing **every morning until the mail is confirmed
  sent**. Expect one ntfy page on the first digest after deploy — that is the
  instrument working, not a regression. Owner: Bill.

- **BN-2 — `notifyStaff` forwards `cc` unchanged in PILOT mode.** Found while
  adding the CC audit (ADR-0126 D8). The TO set reroutes to admins in pilot, but
  `args.cc` is passed straight to the transport in BOTH modes, so a surface in
  pilot still copies its real CC roster — pilot is not actually a dry run for
  anyone on CC. It does **not** bite today (`ap_notify` is live at both sites),
  and it was left alone rather than fixed blind because changing it silently
  alters who receives the equipment-request mail. The new `cc` audit field makes
  it visible in the data. Needs a decision: is pilot supposed to suppress CC?
- **BN-3 — the `failed` path (transport delivered to nobody) is still
  `log.warn`-only.** It is the last decision-mail path with no immediate signal.
  The ADR-0126 sweep catches it the next business morning, which is why this is a
  residual rather than a blocker.
- **BN-4 — the sweep is weekday-only**, inheriting the digest's calendar. A
  Saturday delivery failure is reported Monday. Accepted deliberately: the
  alternative is a second scheduler with a second calendar across the DST seam,
  which ADR-0066 §1.5 exists to prevent. Revisit only if a weekend AP decision
  flow ever becomes routine.

Live-verification still owed (could not be proven from a test run): the first
real 06:00 PT digest tick after deploy is what proves the sweep fires end-to-end.

## 0.BM — 2026-08-24 pre-floor wrap: everything landed, verified, and confirmed good (3:05 AM PT)

The full overnight sequence is COMPLETE. Verified against prod, not memory:

- **ADR-0124 LIVE** (1:42 AM, smoke passed) — stage selection is a server fact.
- **ADR-0113 LIVE** (2:32 AM, smoke passed) — the bed-bug late-reject path;
  ADR-0121/0124 suites green with the reject stage added.
- **ADR-0125 LIVE** (2:58 AM, smoke passed) — the EOD review-and-complete
  surface + /admin/sources + eod_day_close. Routes serve (307 auth, not 404).
- **Close-day acceptance exercised ON PROD** under Bill's id: 2026-08-23
  closed CLEAN (stands — the floor was closed Sunday); 2026-08-22 closed
  WITH-EXCEPTION then audited-REOPENED (reason recorded, reopen_count 1, day
  back open) — the full cycle proven live.
- **Balances agree exactly on both sites** (Woodland 21/903/924 healthy;
  Eugene 0/0/0 zero — still awaiting first anchor + feeds).
- Docs consistent: audits on main, ADR-0124 entry corrected, ledger IDs
  de-collided (0.BK×2 → 0.BL; third ID collision this week — the ledger's own
  concurrency problem, worth a numbering convention).

**NEXT (Bill's standing instruction, in flight): the maintenance pass** —
clear all Claude sessions, update the CLI (2.1.237 → 2.1.241), restart the
TitanForge stack optimized for the morning; Terry pre-flight runbook then
Aegis execution; final confirmation to Bill's phone via titanforge-health.

## 0.BK — 2026-08-24 pre-floor window: ADR-0113 (late reject) rebased onto post-0124 main

- **#275 (ADR-0113) is merge-clean and CI-green on the rebased head, NOT merged.**
  Floor-facing; merges after #289 in the Monday before-noon PT window. The
  orchestrator merges — this branch stops at green.
- **Collision inventory — 7 files, 4 with real conflicts.** `load-workflow.tsx`
  (ADR-0124 deleted `STAGE_STATUSES`, the constant the reject's mount gate was
  defined against), `stage-reject.tsx` (ADR-0122 added `useLiveControl` +
  `submitReason` to the same button ADR-0113 re-gates), `load-service.ts`
  (ADR-0118 rewrote `transition()`), `docs/adr/README.md` (index table).
  `CHANGELOG.md` and `docs/OPEN-ITEMS.md` auto-merged; both verified by hand.
- **One inherited claim died on measurement.** ADR-0113's rationale for not using
  `transition()` included "it was not transactional" — **ADR-0118 made it
  transactional**, so that reason was false before it shipped. Corrected in the
  docblock and in the ADR (§D13.1). The remaining three reasons were re-checked
  against the file and hold. This is the ADR-0181 posture working: the draft was
  fluent and wrong, and only reading the file caught it.
- **Two behaviour changes adopted FROM the merges, not merely merged around:**
  the reject's status flip is now guarded the ADR-0118 way (`where: { id, status:
current.status }`, refuse on `count === 0`) with `submitted_by_id` as a scalar;
  and the mount gate is a `StageId` list in ADR-0124's vocabulary, so a renamed
  stage is a compile error rather than a silently-vanishing affordance — which is
  the exact shape of the 2026-08-19 defect.
- **`no_note` added to ADR-0122's closed disable-reason vocabulary.** The
  note-on-`other` rule must be the same answer that disables the button and that
  the detector reports; an extra `||` would have made the snapshot describe a
  different screen. `stage-controls.test.ts` green with the addition.
- **Two residuals opened.** **P-61** — `voidLoad` is still unguarded, so the two
  floor exits are now asymmetric (a reject loses a concurrent race, a void wins
  it); four-line fix, deliberately not made in a pre-floor window. **P-62** —
  ADR-0122 can report `no_live_controls` on a `stacks` screen whose reject exit
  is in the footer, because `useLiveControl` no-ops outside the boundary and the
  footer is outside it. Already true of the void and the review; not worsened.
- **One thing I changed in another ADR's test, named so it is not a surprise:**
  `load-workflow.dispatch.test.tsx` (ADR-0124) mounts the real composition, and
  the footer now carries `LateRejectPanel`, which reads the offline queue on
  mount. Its `@/lib/offline-queue` mock gained a `pendingActionsForLoad` export.
  **No assertion in that suite was changed.** ADR-0121's `stage-reentry.test.tsx`
  is untouched and green.
- **Observed, not fixed:** the ADR-0124 CHANGELOG entry on main still reads
  "**PROPOSED, NOT MERGED**" though #289 has merged. Left for #289's author —
  editing another PR's entry invites a conflict for whoever corrects it.
- **CI went red where the local suite structurally cannot look.** The local
  "full suite" skips 18 `*.db.test.ts` files (no `DR3_TEST_DATABASE_URL` in the
  sandbox), and the first push after the rebase failed the DB lane:
  `expected 'arrived' to be 'rejected'`. **ADR-0118's race test used
  `rejectLoad` as its vehicle** for proving `transition()`'s guard, and its
  fixture has no rejection photo — ADR-0113 D3's new server-side requirement
  refused both racers. The requirement was working; the fixture predated it.
  Seeding a photo alone would have made it green **and left it lying**, since
  ADR-0113 moved `rejectLoad` off `transition()` — the test would have covered a
  different function than its header and its own falsification note describe. So
  ADR-0118's test keeps its subject (vehicle switched to `submitLoad`, a real
  `transition()` caller, assertions unchanged) and a **sibling test races
  `rejectLoad`'s own guard**. Verified against a throwaway `postgres:16-alpine`
  with all 111 migrations applied — whole DB lane 21 files / 109 tests green, and
  the new test falsified by unguarding the write (two winners, two audit rows).
  **Standing lesson: a green local run on this repo is not evidence about the DB
  lane.**
- **`prisma generate` was required** before any gate: ADR-0124 added
  `weight_skipped_at` and the shared `node_modules` client predates it. Note the
  client is SHARED across every worktree on this box, so the regeneration is
  fleet-wide; it moves forward to main's schema, which is the safe direction.

## 0.BL — 2026-08-24 the EOD manager surface (ADR-0125) — two Bill decisions, one ramp, three data-loading items

The screen at `/dashboard/[site]/eod` retires the Woodland daily log's functional
tabs. What it deliberately did not close is listed here.

### BILL'S DECISIONS — nothing on the screen touches either

- **O-1 — DR3 NUMBERING TAKEOVER, and the reseed floor.** Vision issues NO DR3
  number on the EOD line; the manager types what the paperwork says.
  `document_sequences` reads `next_value = 5000`, untouched since 2026-07-04,
  while the sheet is at **4,755 and climbing ~11/day** — they collide around late
  October. The floor is **NOT** "above 4,755": the 2026-08-19 research audit
  found the highest number ever issued is **4,925** (with an unconfirmed April
  outlier at **5,853**). Either reseed above the true ceiling, or have Vision take
  over numbering at a named cutover date. Until then the field stays manual.
- **O-2 — EVENTS (Phase 0 gap G-12): Phase 3, or not?** The `Events` tab is a
  distinct billing channel — driver/labour hours, per diem, stop charges by
  collection zone — and it feeds the Summary's `Event Misc` and `Event Trans`
  lines ($2,500 in August). It was never in Phase 0 scope and is deliberately NOT
  bolted onto the EOD screen. **Until it has a home the workbook cannot go fully
  dark**, even with every tab above retired.

### RAMP — operator action

- **O-3 — flip `eod_review` live at Woodland** from `/admin/rollout` when the
  screen has been walked through. Born pilot per ADR-0047 #3, so today it is
  admin-only at both sites. **Eugene stays pilot until Bill says otherwise** —
  the screen is Eugene-ready (Terex grades `n/a` there, nothing is hardcoded),
  but ramping it is a decision, not a default.
- **O-4 — the add-lines need `loads_inventory` live too.** The outbound,
  drop-off and processed add-lines POST to the EXISTING manager endpoints rather
  than re-plumbing capture (ADR-0125 D14), and those are gated on
  `loads_inventory`. An admin passes both gates; a non-admin manager needs BOTH
  live at the site. The client says so explicitly rather than failing silently,
  but it is a ramp-ordering fact worth knowing before the walkthrough.

### DATA LOADING — not building (Phase 0 gap G-10)

- **O-5 — `fuel_prices` holds 0 rows.** The CA fuel-surcharge formula raises
  `MissingFuelPriceError` on every computation until weekly prices exist. Load
  from the sheet's `Fuel` tab (24 weekly rows) via
  `/admin/billing-rates/fuel-prices` before the next invoice run.
- **O-6 — `sources.canonical_mileage` is NULL everywhere**, and
  `haul_assignment` is NULL by construction (never backfilled — a fabricated
  assignment is indistinguishable from a real one). Both are now editable at
  **`/admin/sources`**; the source data is `variables!Mileage_Table` (61 rows).
  Until they are loaded the freight leg has a writer but no miles.
- **O-7 — `account_haul_rates` and `container_rental_sites` hold 0 rows.**
  Unchanged by this work; `container_rental_sites` is still blocked on Rick's
  $10,800-vs-$10,500 answer.

### ACCEPTED RESIDUALS

- **O-8 — G-15, the 31-row inbound reconciliation, is NOT closed.** Vision holds
  113 inbound rows for Aug 1-19; the sheet holds 144. Neither number can be
  trusted as the month rollup's basis until the delta is explained. The screen
  therefore REPORTS its figures against the sheet rather than claiming agreement,
  and carries a standing reconciliation note saying the sheet's own Jul/Aug
  totals are known-doubled.
- **O-9 — the freight flag on the 743 existing production rows is still
  `false`.** `transport_charged` now has two writers, but neither back-fills:
  the verify gate stamps it on future verifies, and the EOD screen offers a
  per-row correction. Classifying the historical rows is a separate pass and
  needs `/admin/sources` populated first.
- **O-10 — F-1 / the invoice question is untouched by this work.** Whether MRC
  was over-billed $60,954.90 in July is B-1 in the research audit and waits on
  the July transportation invoice. Nothing here changes an invoice.

---

## 0.BJ — 2026-08-20 server-derived stage selection (ADR-0124) — PARKED, awaiting a window

- **W-1 — WINDOW GATE (ADR-0124): PR is open and NOT merged.** It changes which
  screen an operator lands on, so it waits for the next before-noon `/operator`
  window with an operator available to walk one real load through the flow. The
  checklist is the ADR's last section: confirm the roll, confirm the migration,
  then BOL photo → reload → must open on stage 2; "None" → reload → must open on
  stage 3; then read `dr3-vision-floor` for anything ADR-0122 paged during the
  walk.

- **R-1 — CARRIED FORWARD from 0.BG R-1: stage 2's `add` trap is still armed**,
  and ADR-0124 makes the weight stage MORE reachable on re-entry, so it is
  arguably easier to hit after that merge. It pages rather than hiding
  (ADR-0122), and it is the first thing to fix in the same window.

---

## 0.BI — 2026-08-24 early AM: orchestrator resume — the h276 audits land on main, the parked pair gets rebased, Phase 1 launches

The 8/19 orchestrator session ended mid-flight; the 8/19–20 sessions shipped
ADRs 0115–0124 (see §0.BF–0.BH) but three h276 threads were left dangling.
Reconciled and resumed ~1:15 AM PT:

- **Both h276 audit docs are now ON MAIN** (they sat unmerged on branches for
  five days): the Phase-0 parity audit (F-1..F-6, G-1..G-15) and the full-repo
  audit with **THE INVOICE VERDICT: July transportation invoiced off totals the
  sheet DOUBLES — corrected figure 74,254.90 vs the sheet's 135,209.81, a
  $60,954.90 overstatement (mechanism proven to the cent on May; July PDF
  itself unfiled — pulling it from SVdP accounting settles credit-memo vs
  sheet-only); August running +$27,840.24 overstated and NOT YET INVOICED —
  the stoppable one.** Duplication began July (Apr–Jun clean), exactly 2.000×.
- **#289 (ADR-0124)** — rebase onto post-0121 main in flight overnight; merges
  first in the Monday before-noon window. **#275 (ADR-0113 late reject,
  4 days past its window)** — rebases on top after #289 lands, merges same
  window.
- **h276 Phase 1+2 BUILD LAUNCHED** (EOD review-and-complete surface +
  /admin/sources + eod_day_close + rollup), spec = handoff amended by the
  audit (G-1 rollup criterion replaced with sum-of-sections + reconciliation
  line; G-6 outbound resized; G-7 NP/unpaid uncollapsed; G-8 identifiers
  manual-only pending Bill's sequencing decision).

**BILL'S OPEN ACTIONS (consolidated):** (1) pull the July transportation
invoice from SVdP accounting — 56,075 on its freight line = sheet-only defect;
~112,150 = MRC over-billed, credit memo owed; (2) make sure August's invoice
is NOT prepared from the sheet as it stands; (3) subscribe the phone to
`dr3-vision-floor` (§0.BG O-1 — the trapped-operator pager is a black hole
until then); (4) re-enter the M-186301 correction 960/110 (§0.BH O-1);
(5) decisions: DR3-number sequencing (G-8), Events channel Phase 3 (G-12),
container-rental $10,800/$10,500 (Rick, G-10).

## 0.BH — 2026-08-20 workbook-import ownership (ADR-0123) — one Bill action, one open question, one residual

- **O-1 — BILL'S DATA ENTRY (ADR-0123): re-enter the M-186301 correction.**
  2026-08-19 Woodland, **960 program / 110 non-program**. Prod currently reads
  970.0/100.0 with `source = 'import'`. It was deliberately NOT written on his
  behalf — it is his figure and his decision. Do it AFTER this deploys: before
  the guard, the next sync tick would have overwritten it back to 970/100 within
  ten minutes. Once entered it takes ownership and stands.

- **Q-1 — OPEN QUESTION (ADR-0123): where did the original 960/110 correction
  go?** The brief said the 09:39 AM PT workbook import overwrote it. It did not.
  The row's audit trail holds exactly one entry — an INSERT by workbook-sync at
  09:39, so no row existed before it. No manual write to `processed_units_daily`
  exists in four days; the MyMRC mirror also reads 970/100; the sync has been
  healthy every ten minutes all day. **The correction was never persisted
  anywhere the system can see.** Candidates worth Bill's eye: a save that failed
  silently on the manager screen, a correction typed into a surface that does not
  write this table, or one never submitted. Not resolvable from the data.

- **R-1 — ACCEPTED RESIDUAL (ADR-0123): the sync's INSERT path still has no
  conflict clause.** A manual row created between the loop's `findUnique` and its
  `create` raises a unique violation that fails the tick. Pre-existing, retried
  ten minutes later, and out of scope for an ownership ADR — but it is the one
  remaining read-then-write in this writer.

## 0.BG — 2026-08-20 floor dead-end pager (ADR-0122) — ONE blocking operator action

Fast-follow to the ADR-0121 emergency. The detector and the page are live; one
step is Bill's and the alert does nothing until it is taken.

- **O-1 — OPERATOR ACTION, BLOCKING (ADR-0122): subscribe the phone to
  `dr3-vision-floor` on `https://ntfy.barnardhq.com`.** This is a NEW primary
  topic. The ntfy server's `auth.db` carries no `user_subscription` table —
  account subscription sync is not enabled — so subscriptions live on the device
  and **cannot be verified from the server.** Publishing is proven end to end
  (a labelled test page was published and read back off the topic, and it is in
  BOS-HQ's `cache.db`), but a topic nobody has added is a black hole. That is the
  state `dr3-vision-loads` and `dr3-vision-deploys` have been in since
  2026-05-06, and the reason ADR-0088 D4 refused to mint a new topic at all.
  Until this is done, a trapped operator still reaches nobody.
  _Owner: Bill. One-time, ~30 seconds in the ntfy app._

- **R-1 — ACCEPTED RESIDUAL (ADR-0122): a SECOND live instance of the ADR-0121
  trap is now instrumented but NOT fixed.** Stage 2 (weight) `add` sub-screen has
  no way back to `choose`. An operator re-entering a load whose weight ticket is
  already on the server and tapping "Add weight" lands on: capture withheld
  (ADR-0109), "add another" unrendered, Continue held by `!hasPhoto` — which
  typing a weight cannot satisfy. ADR-0121 recorded stage 2 as safe on the
  strength of the `choose` screen's None button, which is true only until the
  operator leaves `choose`. It is armed in `main` today. It now PAGES instead of
  hiding; the fix is a behaviour change and rides with ADR-0121 §Follow-ups
  item 2 (server-derived stage selection), which waits for a before-noon window.

- **R-2 — ACCEPTED RESIDUAL (ADR-0122): the obscured fallback topic is a
  hand-mirrored constant in two repos** — DR3-Vision `src/lib/ntfy.ts` and
  `~/noc-master/data/ntfy-fallback-topics.yml`. Nothing at runtime notices drift,
  because the fallback hop only runs when the primary is already down and ntfy.sh
  answers 200 for any topic name. Both were written in the same change
  (noc-master `4374402`).

---

## 0.BF — 2026-08-19 late: the transaction-boundary set (ADRs 0117–0120)

Bill's 2026-08-19 ~10:30 PM PT review of the engineering audit's five criticals
and eight high-severity siblings. Operator-window override (CONTRIBUTING's
before-noon `/operator` rule) explicitly approved by Bill for this set — the
floor is closed overnight.

- **R-1 — ACCEPTED RESIDUAL (ADR-0117): payroll re-drive latency is up to ~24 h.**
  The sweep rides the 06:30 PT chain-health cron, so a delivery lost just after a
  fire waits for the next one. This is bounded and visible where the previous
  behaviour was unbounded and invisible, and shortening it is a schedule change
  (a more frequent sweep), not a code change. Revisit only if a real loss is ever
  observed to have cost a payroll day.
- **R-6 — FOUND AND FIXED IN FLIGHT (ADR-0118 batch).** Converting
  `transition()` to a guarded `updateMany` surfaced a latent ADR-0115-class
  defect: `submitLoad` and `rejectLoad` passed `submitted_by: { connect: … }`,
  a nested relation write that `updateMany` cannot accept and that Prisma
  refuses at argument validation. Both now set `submitted_by_id`, and the
  `data` parameter was retyped to `InboundLoadUncheckedUpdateInput` so `tsc`
  refuses the shape. **Worth a sweep:** other services may pass nested relation
  writes into helpers that were converted to `updateMany` in this set. Not
  swept tonight.
- **R-4 — ACCEPTED RESIDUAL (ADR-0120): the promotion lock is a convention, and
  the index only backstops one table.** Eleven call sites take
  `lockSiteAgainstPromotion`; a NEW writer of `inbound_loads`,
  `outbound_materials`, `landfilled_units`, `consumer_dropoffs` or
  `site_inventory_snapshots` that forgets it reopens the hole for its own path.
  The database-level backstop covers only the snapshot table, and only
  `source = 'import'` rows — the manual-count half must stay index-free because
  ADR-0078 D1 requires same-instant manual rows to be legal. A lint/CI check that
  every writer of the five tables takes the lock would close this; it is not
  built.
- **R-5 — DEVIATION FROM SPEC, recorded (ADR-0120 D3).** The
  transaction-boundary review specified the snapshot unique index WITHOUT the
  `source = 'import'` clause, on the premise that correct-count's void-first
  ordering already satisfied it, and asked for that to be verified against the
  real-DB suite. The verification FALSIFIED the premise: the unscoped index takes
  ADR-0078 D1's suite red and would refuse the second same-day physical count at
  a site. Narrowed and shipped; the evidence is in ADR-0120 D3 and in the
  migration header. **Flagged for Bill** — this is the one place tonight's build
  departed from the specification.
- **R-3 — ACCEPTED RESIDUAL (ADR-0118): two read-side races are narrowed, not
  closed.** `releaseHold` still recomputes the ADR-0072 swing classification
  BEFORE its transaction, so an anchor landing in between is classified against
  the older baseline; and `reconcilePhysicalCount`'s `onHand` read stays outside
  any caller transaction for the reason documented at
  `running-balance.ts:511-517`. Both are read-side and wider than ADR-0118's
  subject — pulling a six-table aggregate into every caller's transaction changes
  the lock footprint of every count on the floor, which deserves its own evidence
  and its own PR.
- **R-2 — ACCEPTED RESIDUAL (ADR-0117): a gate-blocked period re-pages daily.**
  A signed period that a refusal gate (reconciliation, suspected-wrong-$0,
  unconfigured R2) keeps blocking is re-driven by every sweep and pages each
  time, fingerprinted and cooled. Intended: a signed period with no payroll is an
  open problem and silence is the failure mode ADR-0117 exists to end.

---

## 0.BE — 2026-08-19: the count lands split, the digest reaches the managers, a bed-bug load gets rejected, and two watchdogs get honest

Status ledger for the day, written ~11:30 AM PT; in-flight items say so.

- **Woodland EOD-8/18 count APPLIED, then FINALIZED with the split.** First
  applied unsplit at 7:50 AM PT (anchor `6f8ae03b`, delta +383 vs computed
  540); Bill delivered the final split ~10 AM (**923 = 201 program + 722
  non-program**) — unsplit anchor soft-voided (chain-linked in audit), MEASURED
  anchor `855a23b1` live; balance reads 201/722/923. **The computed baseline
  moved 540→721 in the two hours between** (MRC late-arriving prior-day data)
  — the provisional-inbound drift class caught in the act; both deltas
  preserved (+383, +202). Eugene did NOT count (still unanchored; feeds
  decision open).
- **AP morning digest now reaches Bill + Morena + Janette** (was Bill only —
  the notify_daily_digest pref was on for exactly one user; this morning's
  6:00 AM send had `recipients: 1`). Both managers' prefs flipped on, audited;
  first three-recipient send is tomorrow 6:00 AM PT. Rick/Shannon/Kelsey
  remain off.
- **ADR-0109 (photos) LIVE at 10:36 AM PT** inside the floor window at Bill's
  go-ahead — **handoff #264 is complete in its entirety** (ADRs 0105–0109 all
  deployed). One CI flake en route (`stamp-render-gate` Chromium timing test;
  same commit green in the parallel run) — flaky test noted for maintenance.
- **H-137759 (Ron Lawrence & Son, Placer landfill): accepted, unload started,
  MASSIVE BED BUGS — rejected by audited manual rectification** (~11:20 AM PT,
  load `85f7221b`: in_progress → rejected / category `bedbugs`, 1 stack
  soft-voided same-transaction, evidence photos retained, actor
  `system:h137759-bedbug-rejection`). Inventory/pay never touched (non-verified
  statuses feed nothing). **Bill's action: reject the haul MRC-side too** — the
  mirror still shows it `Confirmed` and Vision cannot write to MRC.
  **ADR-0113 BUILT** (PR on `feat/reject-after-unload-start`, CI green, NOT
  merged — floor-facing, so it merges and deploys in the **2026-08-20
  before-noon PT** window unless Bill overrides). The product path now produces
  that exact end state: reject legal from `in_progress` and `finished`, holder
  only, required category + server-enforced evidence photo, every live stack
  soft-voided in the same transaction with the category/note/manifest written to
  the audit log (which no rejection's reason had ever reached), and the
  expected-load slot **RETAINED** — the deliberate inversion of the void, since
  the truck did come against this haul and we refused it. No schema change, no
  migration. Residuals opened: **P-57** (ADR-0100's beacon cannot see a stage
  that renders work while missing one affordance — this class stays
  human-discovered), **P-58** (`LATE_REJECTABLE` is a 7th hand-maintained status
  list), **P-59** (the MRC mirror disagreement below — nothing detects it),
  **P-60** (the queue's consumed-slot card has no dead-end beacon while the
  identical hauls card does).
- **CORRECTED (12:45 PM PT): the discovery-gap watchdog was never blind — the
  11:00 AM report misread the gap-snapshot table** (`doc_ingest_reachable_items`
  is written only when a gap EXISTS; gap 0 since the 8/15 17:12 PT close means
  no rows, not no probe). Live probe capture: 22 raw hits = the same 11 docs
  deduped, no shape/permission drift; C-47/C-48 untouched. **What was real and
  shipped (ADR-0112, #273):** a successful-but-EMPTY search would have
  RESOLVED the standing anomaly with an all-clear ("0 of 0 watched") — now a
  loud `discovery_probe_contradiction` that resolves nothing; unprojectable
  search hits throw `GraphContractDriftError` instead of silently vanishing
  (the ADR-0102 class); digest wording says "completeness UNVERIFIED" when the
  probe can't run. Also repaired: committed merge-conflict markers in
  CHANGELOG from the #268 squash. Live behavior for healthy scans unchanged.
- Haul visibility spot-checks for Bill: H-137950 / H-137360 / H-137366 all
  mirrored, detailed, and inside the inventory feed (day-aggregates tie to the
  mirror to the unit; H-137950's 8/18 units are inside the counted 923, not
  double-added).

## 0.BD — 2026-08-18 SHIP-TODAY day: handoff #264 (retire the sheets) + handoff #270 (on-hand) — live status ledger

Written ~2:45 PM PT while the day is still in flight; each line states its own
status. Two handoffs ran concurrently, six + four workstreams, four parallel
build agents plus an orchestrator.

### Handoff #264 — six items, per-item PR

| Item                                                  | ADR / PR        | Status (2:45 PM PT)                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3 — Terex prior-day, month-bounded, reasoned, audited | ADR-0106 / #266 | **LIVE** (deployed 11:51 AM PT, smoke passed). Also closed an unbounded void hole the diagnosis surfaced: the API allowed voiding ANY prior day (UI merely hid the button)                                                                                                                                                                                                                                                                                                                   |
| 4 — Terex Start/End meters, run-hours derived+locked  | ADR-0107 / #269 | Merged 2:36 PM PT, **deploying now**. Meter-vs-clock resolved from live bytes: 2025–26 tabs are cumulative hour-meters (2dp; the sheet carries Start from prior End by formula); Nov/Dec-24 tabs were clock-times — both shapes recorded in D1                                                                                                                                                                                                                                               |
| 5 — reconcile view verification                       | ADR-0108 / #267 | Verified green clause-by-clause vs plan §12; one red clause fixed (the uncovered stat tile now says "expected — outside the workbook's range", not fault-speak)                                                                                                                                                                                                                                                                                                                              |
| 6 — data-derived variance flags                       | ADR-0108 / #267 | Merged 12:01 PM PT; **rides the current deploy** (see incident below). The handoff's comparand DIED on measurement (mirror holds no weight anywhere; units on 1 of 831 joined loads; total-vs-parts already 0-drift) — shipped per-commodity log-space MAD outlier flags instead, k=6, n≥20 floor, editable config, 14/831 flagged. **Dollar side BLOCKED on a nonexistent join key** (4 accidental of 233 keys; 0 Materials-ID matches) — reported, not fabricated                          |
| 2 — manager corrects operator count, 2-day window     | ADR-0105 / #265 | CI-green including the `/dashboard/[site]/count-corrections` screen (added after review — "usable by the team" means a screen, not an API). **Merges next** after the in-flight deploy + docs re-union. 11 falsifications, storage-layer audit proven                                                                                                                                                                                                                                        |
| 1 — up to 3 photos                                    | ADR-0109 / #268 | **LIVE** (merged 10:20 AM PT 8/19 in the floor window at Bill's go-ahead; deployed 10:36 AM, smoke passed; one Chromium-timing CI flake re-run green — stamp-render-gate noted for maintenance). Premise died safely: "3 total per load" would have refused the door-open (timer-starting) photo on ordinary loads — the flow already takes 3 kinds; ceiling shipped per (load, kind). The capability existed by accident and the floor was already using it (87 loads with photos; up to 6) |

### Handoff #270 — on-hand (SHIP-TODAY; EOD physical count tonight)

- **Phase 0 diagnosis DONE and reported to Bill** (~1 PM PT), live-DB, read-only.
  Headline findings, contradicting the handoff's assumptions: **report ==
  canonical already** (`getEodInventorySnapshot` delegates to `onHand`; live
  442/397/839 identical on both paths); **Woodland is arithmetically healthy
  today** (ties to the unit; no negative in 14 days; 0 undated of 7,372
  Delivered hauls; 15 Confirmed = future appointments, benign); **Eugene is
  EMPTY, not negative** (no anchor ever, zero inbound/mirror/processed rows —
  its 0 is meaningless; tonight = its FIRST anchor; thereafter static until
  feeds exist — Eugene feeds are the named follow-up); the **kind gap is real
  but unfired** (all drop-off kinds sum unfiltered into the pool — the next new
  kind joins silently).
- **Phases 1/2/4 + Phase-3 verification: building now** (one PR): kind
  fail-loud, report==onHand regression pin, negative/stale banners on report +
  floor tile (display-layer, reusing the existing freshness signal), and
  end-to-end verification that tonight's count path is guarded (ADR-0072 tiered
  overwrite guardrail wired to /count, Pacific-day date correct, Eugene
  first-anchor case safe). Merge target: before the EOD count.
- **COUNT ARMED (verified live 3:55 PM PT, post-ADR-0110 deploy):** report ==
  onHand on both sites (Woodland 947/397/1,344 healthy; Eugene 0/0/0 zero);
  every anchor-write path tier-guarded (the desktop snapshot POST's missing
  ADR-0072 guardrail was FOUND AND FIXED in #271 — pre-fix it accepted a 32%
  swing with 201); ADR-0105's correction screen live, so a mis-keyed count is
  correctable under audit. Woodland re-anchors (prior anchor 27.5 d old);
  Eugene counts its FIRST (tier-0 no-prior-anchor case test-covered).
- **COUNT APPLIED (2026-08-19 ~7:50 AM PT, Bill's instruction):** Woodland
  physical count **923** recorded as the authoritative anchor for EOD 8/18
  (snapshot `6f8ae03b`, Pacific-midnight-8/18 storage per D-3, `legacy`/unsplit
  attribution — crew counted total only; Bill confirmed the site and the
  unsplit recording in-session, which also served as the >20%-swing manager
  approval). **`reconciled_delta = +383`** (counted 923 vs computed 540) — the
  ledger was UNDER-counting by 383 units, the drift evidence the reset exists
  to capture; likely provisional-inbound under-feed, worth reading against the
  next few days of MyMRC deliveries. On-hand now computes forward from 923.
  **SUPERSEDED same morning (~10:00 AM PT): Bill delivered the FINAL split —
  923 = 201 program + 722 non-program.** The unsplit anchor was soft-voided
  (ADR-0084/0105 discipline, chain-linked in audit) and replaced by MEASURED
  anchor `855a23b1` (201/722/923). Live balance now reads 201/722/923.
  **Both drift snapshots preserved:** the 7:50 AM anchor recorded delta +383
  (vs computed 540); by 10:00 AM the computed baseline had moved to 721 —
  MRC's late-arriving prior-day data raised computed history by ~181 units in
  two hours — so the measured row records delta +202. That movement is the
  provisional-inbound drift class in live action, and is itself evidence for
  why the physical count is the authority.
  **Eugene did NOT count** — still unanchored/zero; its first anchor remains
  open alongside the Eugene-feeds decision.
- **Decision after tonight:** `correct-count.ts` (ADR-0105) is a third
  anchor-write door with real controls but no swing-tier check — a typo'd
  correction of a typo is possible. Deliberately not churned on count day;
  needs a call tomorrow (flagged in #271).

### Incidents & residuals from today

- **The [skip-deploy] squash trap fired a SECOND time (#267, 12:01 PM PT).** The
  squash body inherited the tag from a branch commit; the deployer forced
  pull-only and logged "Updated (no services to rebuild)"; prod ran without
  ADR-0108 for ~2.5 h until the orchestrator's reconciliation caught it. Fixed
  by the #269 merge (explicit clean body). **Standing rule: every squash merge
  passes an explicit `--body`; check the squash message for the tag before
  merging.** Follow-up worth an ADR discussion (noc-master side): the deployer
  should arguably honor `[skip-deploy]` only in the subject line of the range
  head, not anywhere in a squash body.
- Platform-wide API 529 storm ~10:40 AM PT dropped all four build agents
  mid-start; all resumed with backoff, no work lost.
- The CHAD-HQ builder cache was ~4.9 GB and fully reclaimable again before the
  2:37 PM build — the ADR-0101 cache-persistence residual is still live; deploys
  are running cold (~21 min).
- Three build agents independently hit `tsc | head` masking real errors behind
  exit 0 — lab hazard, each caught it; noting for the fleet.

### Still open at day close (expected)

- Bill: the two staged ADR-0104 batch confirmations (outbound / expenses review
  pages) — the variance page reads staged scope honestly meanwhile.
- Bill/Rick/Janette: variance threshold retuning after the first real week
  (AK-4c verdicts stay human).
- #268 merge tomorrow before noon PT.
- Eugene inbound/processing feeds (scoping decision, named by the Phase-0
  diagnosis).

## 0.BC — ADR-0105 shipped 2026-08-18 — screen INCLUDED; one deliberate residual left

`POST/GET /api/manager/[site]/snapshots/[id]/correct` is live, gated and audited,
**and `/dashboard/[site]/count-corrections` renders it** — linked from
`/dashboard/[site]/loads-inventory`. A manager or admin can correct a physical
count taken today or yesterday (Pacific) from the browser: the corrected value
becomes the anchor, the prior value stays on screen struck through and labelled
`superseded by <value>`, and no approval is required.

**The "no screen" item recorded when this ADR first landed is CLOSED** — the
surface shipped in the same PR (#265) rather than being deferred, because an
endpoint a manager cannot reach relocates the phone call instead of retiring it.

### Still open, and deliberate

- **The daily report's "counted by" line names the MANAGER for a corrected
  count.** `eod-inventory.resolveCounter` reads the insert audit row's actor, and
  on a corrected snapshot that is whoever put the number on the record. The
  operator who physically counted is preserved as `counted_by` in the audit
  payload and as `entered_by` on the correction row, so nothing is lost — but the
  rendered line changes. **Not fixed here on purpose:** changing `resolveCounter`
  changes a report that is actually sent, which needs its own evidence and its
  own ADR (the same call ADR-0084 made about the `created_at DESC` divergence).
- **No browser/e2e test of the correction screen.** Covered by server-render and
  jsdom tests; nobody has clicked the real page against a real database.
- **`GET /api/manager/[site]/snapshots` still has no client consumer.** ADR-0105
  did not adopt it — it ships its own list (`listWindowCountsAtSite`) because that
  endpoint returns a history with no correction chain and no `correctable` flag.
  The older endpoint remains unrendered, exactly as ADR-0084 recorded.

## 0.BC — 2026-08-18 three photos per capture point (ADR-0109) — two accepted residuals

Handoff #264 Item 1 shipped: a load takes **3 photos per capture point** (BOL,
weight ticket, door-open, rejection), one required and unchanged, two optional
and unnamed. The brief's "3 total per load" was falsified against prod before
building — an ordinary load already takes three, so a per-load cap would have
refused the door-open photo (which starts the unload timer) on every load with a
weight ticket. Retires the extra-photo camera-roll/text side channel.

**Accepted residual 1 — nine production loads are already over the ceiling.**
Measured 2026-08-18: 4 loads hold 4 photos, 4 hold 5, 1 holds 6, and load
`fce4fbc5-9fca-4d50-8afb-d074b8994e74` holds **four BOL photos** alone. The cap
governs **new writes only**; those rows are not retracted and
`photosRemaining()` clamps at 0 so none renders a negative count. No action
needed — recorded so a future reader does not read them as a cap failure.

**Accepted residual 2 — one behaviour is withdrawn.** An operator who could take
a fourth photo of one kind no longer can. That has happened once, ever
(2026-08-10). Three is Bill's stated ceiling, and the control is removed rather
than left to refuse — so the floor meets a limit, not an error. If the floor
asks for more, the number is one constant in `src/lib/loads/photo-limit.ts` and
a product decision, not a rebuild.

**Watch item — the `concern` PhotoKind still has no stage that mounts it.**
`PhotoKind.concern` exists in the schema and has a translated label
(`photo.label_concern`), and no operator surface captures one. Pre-existing, not
introduced here, and now slightly more visible because the extras this ADR adds
are the thing a "concern" photo would otherwise have been. Not a defect; a
question about whether that kind should exist at all.

---

## 0.BB — ADR-0104 shipped and executed 2026-08-15 (7:22 PM PT) — TWO STAGED BATCHES AWAIT BILL

The document-ingestion gap is closed: `doc_sources` is **11 registered, 0
unconfirmed**, and the outbound weight column the operation was missing is in the
database. `mymrc_outbound_mirror` had `weight_lbs` NULL on **4,673 of 4,673**
loads; **831 of them now have a weight** (5,619,037 lb, Woodland Jan–Jun 2026),
plus 1,699 commodity rows and 332 facility-expense rows.

**2026-08-17 addendum — the TEREX sheet is still the floor's habit, and the
guardrail now shows it.** Five revisions of the live TEREX source staged between
8/14 and 8/17 (Aug26 cumulative counters legitimately accrete past the ADR-0069
15% threshold mid-month; nothing applied since 8/13). At Bill's written
instruction the newest (`626b11aa`, modified 8/17 6:09 PM PT) was applied and
absorbed (**80 rows**, no error) and the five superseded intermediates
discarded, all audited. **Standing item:** while the team keeps editing the
sheet, every edit re-stages and sits silently. Either the team moves to
Vision's equipment entry (Bill: "we need to get them to stop"), or staged TEREX
revisions get a periodic apply pass / a deliberate guardrail carve-out for
mid-month accretion. Until one of those happens, "the ledger looks stale" means
"check the staged queue" first.

**2026-08-18 addendum — one of the two reasons the team stays on the sheet is
gone (ADR-0106).** The standing item above says the fix is the team moving to
Vision's equipment entry. Vision was giving them a reason not to: ADR-0079 D4
refused every prior day, so a Monday correction to Friday's numbers could only
be made in the workbook. Prior-day entry and edit are now accepted for any date
in the current Pacific month, with a required reason on the audit row; a prior
month still routes to the office. **This does not close 0.BB** — the team's
maintenance logging habit is a separate half, and staged revisions will keep
arriving until they stop editing the sheet at all. It removes the excuse, not
the habit.

**2026-08-18 addendum 2 — the sheet's Start/End columns now exist in Vision
(ADR-0107), and one residual is left open deliberately.** `start_hours` /
`end_hours` are captured and `run_hours` is derived from them, so the sheet's
`Start Hours`, `End Hours` and `Day Total Hrs Used` columns can be retired.

**RESIDUAL — the ADR-0081 workbook importer still writes NULL meters
(ADR-0107 D6).** The extractor already parses `startHours`/`endHours`, so this
looks like a two-line change and is not. The new
`run_hours_is_the_difference` CHECK would refuse any sheet row whose own
`Day Total Hrs Used` does not equal `End − Start` to the cent, and
`terex-monthly-extract.ts` records in its header that such rows exist — it
refuses to derive hours from the meter difference precisely because operators
leave the day-total formula un-filled on some rows. **What is owed: measure how
many rows in the absorbed history actually disagree, and by how much.** That
number decides between wiring the import as-is, importing only agreeing rows, or
relaxing the CHECK — and it is a data question with a real answer, not a
judgement call to make blind.

### WAITING ON BILL — the only thing this build cannot do for itself

Both batches are **STAGED**. Nothing counts until he accepts them, and an agent
clicking confirm would put his attestation on a reading nobody read (ADR-0069
Am.2 O-2). Two clicks, both admin-only:

| Screen                       | What to check before accepting                                                                                                                                                                                                                                                                                                         |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/admin/doc-ingest/outbound` | **831 loads / 5,619,037 lb.** The screen states that 556 duplicate rows were removed — four sheet pairs are exact copies plus one subset sheet — so the total is the real tonnage and not ~1.67x it. It also names the 2 loads (`M-159724`, `M-172079`) where the workbook's own check column disagrees with its weight column.        |
| `/admin/doc-ingest/expenses` | **332 rows / $974,928.37**, $104,241.82 credited. Both STOCKTON sheets were refused (Stockton is not a registered site). **No row carries a real invoice date** — the workbook's `Invoice Date` column holds a day of the month under month banner rows, and 40 rows sit above the first banner, so their month is genuinely unstated. |

Until he accepts, `/admin/doc-ingest/outbound-coverage` reads empty at
`confirmed` scope by design; the `staged` view shows the figures.

### Still open, and NOT closed by this build

- **AK-4c — what a disagreement MEANS.** The coverage page surfaces the
  mirror/workbook join and grades nothing: no threshold, no tolerance, no
  verdict (P-48). That rule is Bill's with Rick and Janette, and it has had **no
  owner since Kelsey's availability ended 2026-08-08** (see the preamble). A
  guess encoded now would become the default by being first.
  **2026-08-18 (ADR-0108) — still open, and deliberately so.** The page now
  marks loads whose weight is unusual _for their own commodity_ against an
  editable line (`/admin/doc-ingest/outbound-variance`, defaults `k = 6`,
  `min_sample_n = 20`, seeded from the measured distribution). That is a
  look-at-this, not a verdict: no `ok`/`mismatch` wording, **no alert channel and
  no email**, and a test fails the build on the vocabulary of blame. It moves the
  state from "nothing is surfaced" to "unusual rows are surfaced against a number
  you can change" — it does **not** decide what a difference means, and does not
  need an owner to keep working.
- **AK-4c dollar leg — BLOCKED on a join key that does not exist.** Measured
  2026-08-18 and reported rather than approximated: of 332 facility-expense rows,
  262 carry an invoice number (233 distinct normalized); overlap with the mirror's
  4,628 distinct normalized BOL ids is **4** — bare-numeric collision territory,
  not a signal — overlap with Materials IDs is **0**; `commodity_raw` ↔ Materials
  ID is **0** (it holds 12 commodity _names_, never an id); and the 6 `haul_ref`
  values are `H-` prefixed **inbound** hauls, not outbound `M-` loads. **To
  unblock:** the expense log needs a load or BOL reference captured at entry, or
  MyMRC needs to expose an invoice number on the outbound record. Neither exists
  and neither can be inferred. No dollar matching was built (ADR-0108 §5).
- **A real weight comparand could appear, and here is the exact condition.**
  39 mirror rows _do_ carry per-commodity pound figures under Salesforce
  commodity keys (`Waste__c`, `Wood__c`) — which is why a search for "weight"
  finds nothing while a comparand exists in principle. They are all **March
  2024** and their overlap with the workbook's Jan–Jun 2026 loads is **zero**. If
  detail capture is ever extended over the workbook's range, a genuine
  expected-vs-actual pair exists and ADR-0108 should be revisited (ADR-0108 §2.1).
- **AK-4b — the operational outbound leg.** `outbound_materials`,
  `outbound_vendors`, `recycling_rates`, `landfilled_units`,
  `outbound_material_payments` and `invoices` all stay at **0 rows** (P-49).
  Their prerequisite vendor and rate masters do not exist and could only be
  satisfied by inventing rates from `Disposition` strings.
- **P-47 — 3,839 Woodland loads still have no weight**, and every Eugene load.
  The only document that supplies weights covers Woodland Jan–Jun 2026. Loads
  before 2026, after June 2026, and all of Eugene are out of its range and **no
  currently watched document supplies them.** If a MyMRC export for those
  periods exists, registering it is the fix; nothing in the code is.
- **P-46 — `doc_commodity_audit_rows` still has 252 rows that can never leave
  `staged`.** ADR-0080 shipped that class with no decide service; ADR-0104 ships
  one for each of its own two staging classes rather than replicating the gap,
  but does not repair this one. It needs a `commodity-decide.ts` on the same
  contract plus a confirm control on `/admin/doc-ingest/commodity`.
- **P-50 — the `Licenses, Registrations, etc` sheet** (41 rows: filed-through,
  expiry, cost, owner) is real operational value that is NOT captured. It lives
  in a stale 2025 file. That needs a CURRENT document from Bill, not an
  extractor.

### Two operating notes worth keeping

- **A squash-merge inherits `[skip-deploy]` from any commit folded into it.**
  PR #261 merged with a body carrying the trailer twice — inherited from the two
  docs-only design commits — so the deployer took the pull-only path and never
  rebuilt the app image. The build only reached prod on the follow-up (#262).
  When a branch mixes docs-only commits with real code, check the squash body
  before merging.
- **Kelsey's TEREX copy `5b298aeb` is held off by `enabled = false`, not by a
  constraint** (P-52). It is now classified honestly as `terex_maintenance_log`,
  so it is exactly one Enable click from double-absorbing 173 maintenance
  events. As of this build the health page raises a red panel if any
  single-instance class ever has two enabled sources — but the guard is a
  report, not a lock.

---

## 0.BA — 2026-08-13 late-night MyMRC sync incident (ADR-0103) — fixed and deployed, two watch items, one audit caveat

The 11:01 PM PT `MyMRC sync error - woodland [outbound]` page was a cached-page
contract violation in the scraper's capture path, fixed and live as `d717859`
(12:34 AM PT scrape verified clean, all four Woodland feeds ok, freshness
green). Full record: ADR-0103. Residuals:

- **WATCH — the heal branch has not yet run live.** The replay-on-heal path is
  proven adversarially by test; its first live exercise will be the next
  mid-run session drop (historically ~once/day). Confirmation looks like a
  `heal detected — pass discarded, replaying` log line in
  `dr3-vision-mymrc-scrape` with the feed still ending `ok`. If instead the
  `mymrc-error:woodland:*` fingerprint fires again with the SAME
  `waitForTimeout` message, the fix missed a second caller — reopen ADR-0103.
- **WATCH — CI on `main` was red for ~35 min after `d717859`** (the direct push
  bypassed the PR gate; the full-suite ADR-index test failed on the missing
  0103 row — the deployer ships on health, not CI, so prod was never blocked).
  Closed by this docs commit (index row added, `adr-record-integrity` 20/20
  locally). Standing note: a direct-to-main incident fix should run
  `npx vitest run src/__tests__/adr-record-integrity.test.ts` before push.
- **AUDIT CAVEAT — any grep-based audit of this repo executed before
  2026-08-14 silently excluded** `src/lib/mymrc/list-page.ts` (571 lines) and
  `src/lib/equipment/import.ts`: both contained a literal 0x00 byte, which
  grep/ripgrep treat as "binary — skip, report nothing". Fixed (escapes,
  byte-identical) + guarded by `repo-hygiene.nul-bytes.test.ts`. Re-run any
  audit whose conclusions leaned on repo-wide grep coverage of the MyMRC or
  equipment-import modules.

## 0.AZ — 2026-08-12 handoff #259: commodity sources confirmed, quota digest enabled, unwatched-file triage

All four phases of the confirm-and-sweep handoff executed (evening PT). Full
evidence: `docs/q2-commodity-reconciliation-finding-2026-08-12.md` §CONFIRMED.

- **HEADLINE — Layer B is buildable from files (Q-2/AK-4b evidence landed).**
  `Woodland Outbound Auditing 2026.xlsx` (now watched, source `63da2155`) carries
  per-commodity WEIGHT per outbound load (M-id grain, VC-vendor codes, BOL IDs,
  shipment dates; no dollars). `Woodland Invoices tracking.xlsx` (now watched,
  source `e0101cb5`) carries Invoice # + `Amt.` + category/commodity (no
  weights). **No shared machine key** (275 Invoice# vs 816 BOL / 831 M-id:
  zero overlap) — but the linkage is hand-recorded in Notes (tickets that ARE
  BOL IDs, M-id lists, tonnage+rate, "in MyMRC <date>") and 29 invoice rows key
  directly to **H-haul numbers**. Reconciliation grain that works:
  (month × commodity × vendor), with per-load matching for the Notes-keyed
  subset. Building it stays **Bill's call** (AK-4).
- **WATCH — do NOT confirm the Outbound file's proposed class.** The classifier
  proposed `commodity_audit_tracker` (conf 0.30); that absorber expects the
  sign-off-log shape, not a weights workbook. Needs a new class when Layer B is
  designed. (The Invoices file proposed `ap_history_report` 0.72 — also leave
  unconfirmed; it is not an AP feed.)
- **RETENTION RISK — 4 of 5 watched sources live on Kelsey's personal OneDrive**
  (departed 2026-08-08); if the account is deprovisioned the live links die (R2
  retains ingested versions). Durable fix = move the canon to a team/SharePoint
  library — the same move ADR-0067 Am.6 §E recommends. Operator action.
- **TRIAGE — the remaining 6 reachable-but-unwatched files** (all
  `/Documents/Attachments/` e-mail-attachment snapshots; none looks like
  client-PII; nothing auto-watched — Bill decides):
  | File | Size/owner/modified | Likely is | Recommend |
  |---|---|---|---|
  | DR3 Data Tracking.xlsx | 331 KB · Kelsey · 07-29 | general tracking workbook, contents unknown | **watch once to sample** (same read-only pattern as this handoff), then decide |
  | TEREX.xlsx (Attachments copy) | 481 KB · Kelsey · 07-29 | duplicate-by-name of the WATCHED TEREX (which lives on Janette's drive, still updating) — different identity, frozen snapshot | don't watch (double-ingest risk) |
  | DR3 Machine List (2).xlsx | 41 KB · **Bill** · 07-28 | equipment roster copy; superseded by the ADR-0062 equipment master | don't watch |
  | DR3 Meeting Notes Log 2026.xlsx | 81 KB · Kelsey · 07-29 | meeting notes; names staff, no operational figures | don't watch |
  | DR3 Task Lists for 2025.xlsx | 50 KB · Kelsey · 07-29 | stale 2025 task lists | don't watch |
  | JOURNAL Woodland Facility.xlsx | 58 KB · Kelsey · 07-29 | facility journal; may contain personnel/incident notes | keep unwatched pending Bill review (C-47-adjacent) |
- **DONE — ADR-0071 Am.2 shipped and enabled** (see CHANGELOG this date):
  #257/#258 merged, Woodland `enabled=true / min_misses=3 / Friday 20:00 PT`,
  recipients Bill+Morena+Janette (pre-existing), the 8/03–8/07 week pre-claimed
  (suppressed, reason on the row) so the **first digest lands Friday 2026-08-14
  20:00 PT** covering Mon 8/10–Fri 8/14. Eugene stays disabled, recipients
  empty (Am.1 — Bill's to fill).
  **2026-08-14 postscript — the first send fired PILOT, then went LIVE the same
  evening.** The enablement above missed the ADR-0047 rollout gate: the
  `processor_quota_digest` surface was still `pilot`, so the Friday 20:00 PT
  send correctly rerouted to admins with the `[PILOT — would have sent to: …]`
  banner (the gate doing its job — content + targeting validated before ramp).
  Bill reviewed it and ordered the flip (~9:20 PM PT): Woodland surface flipped
  `live` via `flipRolloutSurface` (audited, criteria note on the row), the
  pilot claim row for week 8/10 cleared (audited delete, before-image kept),
  and the run re-fired — **delivered live 9:23 PM PT to Morena + Bill +
  Janette** (notify audit: mode `live`, 3/3, week 8/10–8/14, 15 of 22
  flagged). Eugene's surface remains `pilot` and its config disabled.
  Lesson for the next surface enablement: `enabled=true` on the feature config
  AND the ADR-0047 rollout row are two separate gates — check both.
- **DONE — F-1 display completion**: COR headcount prose now renders a real
  number or "not recorded", never `—`, never a fabricated 0 (prefill already
  derived from payroll per ADR-0076; this closes the display letter of F-1).
- **DECISION BRIEF — C-47 (scope narrowing), investigation only, nothing
  changed.** The live connection (`doc_ingest_connections`, verified
  2026-08-12) holds `email openid profile User.Read Files.Read.All
Sites.Read.All`. What doc-ingest actually exercises today needs only
  `Files.Read.All`: sharedWithMe enumeration, `/shares/{token}` URL
  registration (C-48: measured working on Files.Read.All), per-item
  metadata/children/delta/content on the 5 watched item-level shares, and the
  ADR-0080 reachability probe. Nothing currently calls a Sites API; the only
  planned consumer of `Sites.Read.All` is the ADR-0067 Am.6 §B SharePoint-list
  subscription — which is also the recommended escape from both on-borrowed-time
  discovery routes. The 11,403-file/42-site blast radius is **unproven to come
  from the scope at all** (the ⚠ 2026-07-29 amendment): it may be docs-dr3's
  org-wide site membership, in which case dropping the scope shrinks nothing.
  **Decision shape for Bill:** (1) run the falsifiable narrowed-token test from
  a separately consented test app (avoids the refresh-token-rotation re-auth
  risk on prod); (2) if the scope is the lever, narrow it; if membership is,
  pull docs-dr3 out of `NSStaff`/`HSS*` site groups — that removes the PII
  exposure under either answer and costs doc-ingest nothing today.
- **DECISION BRIEF — ADR-0087 (VLM equipment identity), Proposed, unbuilt.**
  Proposes: key VLM↔DR3 equipment on `vlm_legacy_id` (one additive nullable
  column + partial unique index), nightly additive upsert from the existing
  `vlm-cdc` → `analytics.equipment` feed (dry-run first; never hard-delete), a
  canonical match key that PRESERVES `-` and `#` (both proven to distinguish
  real assets), "key proposes, corroboration disposes" merges, wiring
  `findSimilarEquipment` into the AP request path (the hole that minted 4
  duplicates on 2026-08-06 alone), a 22-value type vocabulary, and CSV decision
  registers in-repo instead of chat approvals. Cost: one migration + one sync
  job + register decisions (3 type-vocab calls, ghost bulk rule, a handful of
  corroborated merges); plus the CDC projection must regain VIN/plate for merge
  corroboration. Unblocks: durable equipment population (519/626 matched,
  drifting), real dedup (M104/F9/DV2547), and `equipment_trend` leaving pilot
  on trustworthy identity. **Open question for Bill:** accept the ADR and
  authorize the build, and make the register's three pending vocabulary calls
  (`Vehicle`, `Van`, blank) plus the ghost-archival bulk rule.

## 0.AY — 2026-08-11/12 floor dead-end week-one slice — one decision for Bill, two accepted residuals

The dead-end inventory (`docs/2026-08-11-floor-dead-end-state-inventory.md`, 25
findings) and ADR-0094's prevention plan, executed as far as the week-one scope
went. Sixteen findings closed. What is left:

- **DECISION FOR BILL — may the floor restore a slot MyMRC withdrew?** (ADR-0099
  §D4.) A withdrawn slot is now legible on both surfaces and self-heals within an
  hour once the office re-adds the haul, but there is no operator control, and a
  truck arriving against a slot withdrawn more than three scrapes ago still needs
  a phone call. A restore button is buildable and would survive long enough to
  work. It is not defaulted because a load worked against a haul MyMRC does not
  list is a **billing** artefact, and whether the floor may create one is a
  product call, not an engineering one. **Ask:** yes/no, and if yes, manager-gated
  or any operator?

- **RESIDUAL — the error-contract batch is untouched.** Audit D-7, D-10, D-11,
  D-12, D-13, D-16 (all M). D-7 in particular (`{"error":"error"}` from five
  auth/rollout guards) is a _prerequisite_ for the rest of §2.4 being fixable,
  because the information is destroyed server-side.

- **RESIDUAL — D-3 shipped WITHOUT the iPad hand-check the audit asked for.** The
  audit could not drive `notFound()` end-to-end (the auth redirect intercepts
  every unauthenticated probe) and wanted ten minutes on a real iPad first. The
  page shipped anyway because the default 404 has no chrome, no locale and no
  navigation in _every_ scenario, so it is a strict improvement either way — but
  the exact repro is still unconfirmed. Worth one tap next time an iPad is in
  hand: open `/operator/woodland/load/<a-uuid-that-does-not-exist>` while signed
  in and confirm the green chrome + Back appear.

- **WATCH — `src/lib/ap/poll.test.ts` is load-sensitive.** It fails under a full
  parallel suite run on a busy host and passes in isolation against both the
  pristine and the changed tree (A/B'd 2026-08-12). Pre-existing, not caused by
  the dead-end work, and not investigated here. If CI starts flaking on it, this
  is the note.

- **WATCH — the ship-before-noon rule is a documented convention, not CI.**
  ADR-0094 P4, now in `CONTRIBUTING.md`. Nothing enforces it. Note that this very
  slice was shipped in the evening, which the rule would have deferred; see the
  rule's own text for why that is recorded rather than hidden.

---

## 0.AX — 2026-08-10 late-night solidity sweep ("confirm we are solid") — two fixes executed, one decision for Bill, two watch items

Bill ordered a full verification sweep (~6:56 PM PT). All six of the day's PRs
verified LIVE and behaving; the sweep also found four untracked issues. Fixes
executed ~7:20 PM PT, audited under Bill's user id:

- **FIXED — H-136912 (Costco-Innovel, appt Tue 8/11 10:00 PT) slot freed by
  RE-ATTRIBUTION, not just detach.** The 95-unit load worked 8/7 (13:38–14:19
  PT) matches **H-136736** exactly — same transporter (Titan Concepts), same
  commodity, same 53' trailer, same 95-unit count, MRC **Delivered** 95, worked
  68 minutes after H-136736's appointment — while H-136912 is MRC Confirmed/0.
  `9e7c1cf4.expected_load_id` → H-136736's slot (which had no child). One move
  closes both the consumed slot AND H-136736's missing-work gap. **The 0.AV
  item-D claim that "only the operator knows which truck it was" is FALSIFIED
  for this class — carrier+commodity+trailer+unit-count+MRC-status matching
  identified the truck from data alone; try that method on the 159-unit orphan.**
- **FIXED — stale future-dated aggregate deleted (audited).** `2b460bb7`,
  104 program units keyed to 2026-08-12 = H-136583's pre-ADR-0089 appointment
  day; the Am.1 re-key moved the haul's real units into the 8/6 aggregate but
  the bridge never removes day-rows whose hauls migrate away. Left alone it
  would have phantom-added 104 program units to the floor at Wed 00:00 PT.
  **Design gap for the build list: the bridge has no cleanup path for aggregate
  rows whose mirror day-group becomes empty** (one-line ADR-0089 amendment).
- **DECISION FOR BILL — 2026-07-29 has a 671-unit hole the hourly bridge can
  never fix.** An `ipad_floor` aggregate (150 units, entered 8:34 AM that day —
  the only non-MyMRC aggregate in the table) occupies the unique
  (site, day)-slot, so the MyMRC bridge could never land that day's real
  aggregate (mirror: 10 delivered hauls, 439 program / 382 non-program), and
  7/29 has since slid out of the 10-day trailing window. **Consequence: the
  current program floor reads −52, but correcting 7/29 moves it to +237 /
  +1,398 — do NOT treat −52 as a physical deficit until 7/29 is decided.**
  Needed: what does the iPad 150-unit row represent (partial manual count?
  double-entry with a haul?) — then `mymrc-inbound-bridge-backfill.mjs --since
2026-07-29` once the slot conflict is resolved. **Second design gap: no
  defined semantics for ipad_floor vs mymrc_haul aggregate-slot contention.**

  **ASKED — email SENT 2026-08-10 (evening PT) to `morena.gomez@svdp.us` from
  `dr3-vision@svdp.us`, CC Bill**, asking what the 150-unit iPad entry from
  2026-07-29 (entered 8:34 AM PT under Pablo) actually represented. **Waiting on
  her reply — this is now a stakeholder block, not a Bill decision.** Nothing
  will be backfilled for 7/29 until she answers, because the two plausible
  readings point opposite ways: a partial manual count means the MyMRC aggregate
  should REPLACE it, while a double-entry against a real haul means the 150 units
  are already counted somewhere and adding the day's 439/382 would over-credit.
  Per the fleet rule this went from the SVdP mailbox, never a BarnardHQ identity.

  **Do not publish or act on the −52 program floor while this is open.**
  Correcting 7/29 moves it to +237 / +1,398.

- ~~WATCH — six loads carry exactly 2.000× MRC's unit count~~ **RESOLVED 2026-08-10 ~8:30 PM PT** — PR #227's replay tests falsified the replay-double-add theory; the load_stacks rows proved plain DOUBLE-ENTRY (two identical rows per load). At Bill's instruction all six were corrected: duplicate stack soft-voided (ADR-0090 semantics), total_units set to the true count, audited per load; verified total_units == MRC unit_count_at_unload == live stack sum on all six. The live-total display + stack void shipped in #227 prevent recurrence. Original text kept below.
- **(original)** six loads carry exactly 2.000× MRC's unit count (H-135978/135313/
  136226/136232/136250/136664; two operators; MRC's independent
  unit_count_at_unload agrees with MRC each time). Exact doubling across six
  loads smells like the AW-1 finishUnload/replay double-add, not counting
  habits. `b2b_haul` rows never reach inventory (all sit `submitted`; only
  `verified|submitted_to_mymrc|processed` feed onHand), so this is a floor-record
  /attribution issue, not an inventory one — but investigate before any
  haul-count-driven figure is published. Build, this week.
  **UPDATE 2026-10-08 (ADR-0142):** "never reach inventory" now holds by rule, not by
  accident. Bill: dock loads are floor/haul tracking only; the per-day aggregate is the
  inventory and billing source; dock loads are never bulk-verified or voided. All 374
  Woodland dock loads at `submitted` sit on `mymrc_haul` aggregate days, so `verifyLoad`
  now refuses each with 409 `aggregate_day_exists`. They also **did** reach a billing
  surface: the MRC/SVdP exports emitted them on top of the aggregate (September 172 dock
  rows / 19,545 units over 25 aggregate rows / 21,804). Fixed in the same PR
  (`singleSourcePerDay`).
- **WATCH — `19bfc591` (H-136796 HWMA, late truck)** started 5:13 PM PT on the
  freed slot, `in_progress` — genuinely being worked. If still open at start of
  shift Tue, chase it (the void now exists for exactly this).
- **Corrections to earlier entries:** 0.AV W "H-135311 still in_progress" —
  zeroed+submitted 4:58 PM PT; 0.AW-6 "H-136796 being resolved" — resolved
  (mis-click zeroed+detached 4:58 PM PT, real truck checked in 5:13 PM PT).
- Also verified: Woodland DID enter today's Terex number (69 units / 6.15 h,
  5:26 PM PT) — the 08:30 watchdog stays correctly silent Tue morning. Source
  queue: one NEW pending item ("Mt Diablo Pittsburg", arrived 7:01 PM PT) — the
  queue working as designed, decide it with the next batch. Nine stale git
  worktrees exist on this box, six carrying unmerged commits from earlier
  sessions — deliberate prune needed, not auto-cleanup.

---

## 0.AW — 2026-08-10 floor workflow ergonomics (ADR-0090) — all three features shipped, three decisions for Bill

_All times and dates Pacific. Both merge commits carry 2026-08-11 UTC stamps; the
work happened Monday 2026-08-10. A + C = PR #226 (5:34 PM PT), B = PR #227
(7:54 PM PT)._

Branches: `feat/floor-workflow-ergonomics` (A + C) and
`feat/adr0090-back-navigation` (B). All three of JT's items are now built.

- **AW-1 — DONE (2026-08-10, PR #227).** B (back navigation) shipped on
  `feat/adr0090-back-navigation`, built to the ADR-0090 §D3 design with the
  deviations recorded in ADR-0090 Amendment 1. All three §D3 stack findings were
  implemented as written and each is pinned by a real-Postgres test in
  `src/lib/loads/back-navigation.db.test.ts`: both `finishUnload` sums filter
  through one shared `NOT_VOIDED_STACK` constant, `nextIndex` is computed over the
  MAXIMUM index including voided rows, and the `addStack` P2002 convergence check
  refuses a voided row with a 409.

  **Bears on 0.AX's 2.000x watch item, which attributes the doubling to "the AW-1
  finishUnload/replay double-add".** That half is falsified by a real-Postgres
  test on this branch (`back-navigation.db.test.ts`, "a replay cannot DOUBLE a
  total"): a queued `add_stack` carries its ORIGINAL `stackIndex` in the payload,
  so a replay always targets the row it was for and either converges on it or
  409s — it can never land at a fresh index — and the ADR-0078 D7 branch
  RECOMPUTES `total_units` from a fresh sum rather than accumulating. Neither
  route can double a total. The live hypothesis that survives is a genuine
  DOUBLE-ENTRY: two taps minting two keys at two indexes, which in `total` count
  mode (re-typing a total the operator believes did not save) produces exactly
  2.000x and nothing else. Until this branch the floor had no way to take one
  back, which is consistent with six of them shipping. **Still needs the six
  loads' `load_stacks` rows to confirm** — one row of 2N is a mis-count, two rows
  of N is the double-entry. Not verifiable from a test.

- **AW-2 — DECIDED by Bill 2026-08-10 ~6:56 PM PT; DONE (2026-08-10, PR #227).** Yes,
  `finished → in_progress` reopen is allowed, and **the duration freezes at the
  first finish** — a re-finish keeps the value computed then. Built that way, and
  the freeze is structural rather than a UI branch: the timing columns are written
  by a conditional `UPDATE ... WHERE unload_duration_seconds IS NULL`, so it holds
  however a second finish is reached and holds under concurrency.
  `unload_finished_at` is frozen alongside it so the documented pair cannot
  disagree; the instant of a re-finish lives in the audit row. Reasoning and the
  alternatives: ADR-0090 Am1.1–Am1.2.

- **AW-3 — DECISION for Bill: should a `truck_never_arrived` void notify anyone?**
  It is the signal that a carrier no-showed and currently lands in a column nobody
  watches. Graded against ADR-0037 it is not a page; it may be a daily-digest line
  or a dashboard tile.

- **AW-4 — HARDENING: six hand-maintained duplicates of the `LoadStatus` allow-lists.**
  `INVOICE_STATUSES`, `VERIFIED_INBOUND_STATUSES` (plus two byte-identical local
  copies in `audit/leg-fetchers.ts` and `mymrc/inbound-bridge.ts`, both documented as
  such), an inline literal in `audit/workbench-providers.ts`, `OPEN_DOCK_STATUSES`,
  `OPERATOR_ACTIVE_STATUSES` (two separate copies), and the unsynced pair
  `labels.ts ALL_LOAD_STATUSES` / `dashboard/[site]/loads/page.tsx ALL_STATUSES`
  (`ALL_LOAD_STATUSES` is currently imported by nothing — a dead export). Adding
  `voided` was safe because they are all allow-lists, but this duplication is how the
  NEXT enum addition gets missed. Consolidate behind
  `satisfies readonly LoadStatus[]` in one module.

  Re-checked 2026-08-10 on `feat/adr0090-back-navigation` and deliberately NOT folded
  in: that branch adds a state-machine EDGE (`finished → in_progress`) and no new
  `LoadStatus` member, so none of the six lists needed an edit. The consolidation
  spans six files across the export, inventory and audit paths, and bundling a
  refactor with no test of its own into the diff that carries two billing-sum edits
  and a schema change was not a trade worth making. Still open, still unowned.

- **AW-5 — WATCH: the void is unreachable for aggregate rows, by construction.**
  The status-blind precedence lookups in `floor-inbound.ts`, `bulk-inbound.ts` and
  `inbound-bridge.ts` are scoped to `load_source_type in AGGREGATE_SOURCE_TYPES` /
  `mymrc_haul` / `paper_bulk`, and a dock void only ever produces a `b2b_haul` row.
  If a void is ever offered on an aggregate row those queries become reachable and
  each needs `notVoidedLoadWhere`.

- **AW-6 — REFERENCE, not an action: the three stuck Woodland loads. ALL THREE
  RESOLVED 2026-08-10 — see §0.AX.** H-136796 (HWMA, mis-tap) was zeroed and
  detached 4:58 PM PT and the real truck checked in on the freed slot 5:13 PM PT;
  H-135311 (Wexler, 13-day zombie) was zeroed and submitted 4:58 PM PT; H-136917
  (Pleasanton) was genuinely open and was worked. This branch changed no data —
  the resolutions were hand-audited under Bill's user id, recorded in §0.AX.

- **AW-7 — ACCEPTED RESIDUAL: an offline-queued stack cannot be taken back.** A stack
  added while offline renders with a client-minted `tmp-` id and has no server row to
  void, so the Remove control is not offered on it (ADR-0090 §D3's own guard: an
  affordance whose only outcome is a 404 is a dead end). The operator's route is to
  wait for the queue to drain and then correct — the same wait the ordering guard
  already imposes on every correction while this load has unsent work. No owner; open
  it only if the floor reports hitting it.

---

## 0.AV — 2026-08-10 consumed-slot check-in (ADR-0074 Amendment 1) — one reconciliation decision, two watch items, one hardening call

Fix branch: `fix/consumed-expected-load-checkin`. Root cause, timeline, the
time-bounding decision and the alternative considered: **ADR-0074 Amendment 1**.
Shipped state: `CHANGELOG.md` 2026-08-10 (later). Every figure below was read from
`dr3_vision` on CHAD-HQ on 2026-08-10; all times Pacific.

- **D — DECISION FOR BILL: the 159-unit mis-attribution.** Load
  `2b60d7ba-efb4-46de-ba27-8801bbf0be5a` was started 2026-08-03 17:01 against
  H-134743's slot (appointment 2026-08-10 15:00, **seven days later**), worked, and
  `submitted` 2026-08-05 16:48 with **159 units**. It is real physical work — a truck
  was unloaded and counted — booked against **the wrong haul number**. The
  2026-08-10 detach set its `expected_load_id` to NULL to free the slot, so it is now
  an **orphan**: 159 units with no haul attribution at all, carrying
  `external_mymrc_haul_id = NULL`. Nothing has been reconciled and nothing further has
  been touched. The open question is **which haul those 159 units belong to** — the
  operator who started it on 08-03 is the only person who knows which truck was on the
  dock that afternoon. Options: (a) identify the real haul and re-attribute; (b) leave
  it orphaned and adjust inventory by hand; (c) void it and re-enter. **All three
  change billing figures, so none was taken by this fix.**

  **UPDATE 2026-08-10 — "only the operator knows" is FALSIFIED for this class (see
  §0.AX).** H-136912's twin was identified from data alone by matching carrier +
  commodity + trailer type + unit count + MRC status, with no operator recall
  involved. **Try that method on this 159-unit orphan before treating (b) or (c) as
  the only remaining routes** — option (a) may well be reachable. Note this one is
  harder: the detach already NULLed its `expected_load_id`, so there is no slot to
  work back from, only the 08-03 17:01 start and the 159-unit count.

- **W — WATCH: two early-started loads whose appointments have not yet arrived.**
  Both are consumed slots today. **They have NOT been detached — not in code, not in
  data — and must not be, without a decision.** After this fix their cards render
  read-only ("already worked — N units, submitted <date>") instead of dead buttons, so
  neither can block the floor the way H-134743 did; but if the physical truck DOES
  arrive there is still no way to check it in without a detach.
  - **H-136912** — appointment **2026-08-11 10:00** (tomorrow). Child load
    `9e7c1cf4`, started 2026-08-07 13:36, submitted 14:19, **95 units**.
  - **H-136583** — appointment **2026-08-12 07:00**. Child load `b57eeeb3`, started
    and submitted 2026-08-06 17:48, **104 units**. **MRC records this haul as
    delivered EARLY on 8/6**, so its truck may never come and the early start may in
    fact be the correct one. Do not act on it before that is confirmed.
- **W — the other two of the four, for completeness.** Same class, appointments
  already past, no floor block possible:
  - **H-135311** — appointment 2026-08-05 12:00; child `d792ed15` started
    **2026-07-28 12:55** and is **still `in_progress` after 13 days**, with no units
    recorded. This is also an ADR-0082 stranded-load case, reachable from the queue's
    held-by-others block.
  - **H-135615** — appointment 2026-08-07 12:00; child `30c98815` started 2026-08-05
    09:55, submitted **2026-08-10 08:43** (the morning of the incident), 148 units.
- **D — DECISION FOR BILL: should the day bound also be asserted in the WRITE path?**
  The check-in bound added by ADR-0074 Am.1 lives in the read/render layer of both
  surfaces. It was deliberately NOT added to `startLoadAction` / `startInboundLoad`,
  because that path is shared with the **offline queue** — a check-in captured at
  23:58 and replayed at 00:02 would be refused by a naive server-side day check,
  turning a legitimate captured tap into a lost one (ADR-0078 replay semantics would
  need settling first). The residual, stated plainly: an authenticated operator issuing
  a crafted server-action invocation for their own site could still start a
  future-dated load. No surface offers it and no ordinary path reaches it, but
  ADR-0065 Am.1's "defense in depth, not a replacement" principle argues the write
  should assert it too. Not shipped unilaterally — it is a behaviour change, not a
  hardening.
- **R — ACCEPTED RESIDUAL: a genuinely early truck cannot be checked in from the
  iPad.** By design, and it restores the behaviour the queue always had. The fix is
  upstream — correct the appointment in MyMRC and let the ADR-0059 bridge re-sync. If
  the floor hits this in practice, the answer is a **manager-scoped override**, not
  re-widening the floor surface. Reasoning: ADR-0074 Amendment 1, "The alternative, and
  why it was rejected".

---

## 0.AU — 2026-08-10 iPad reject-evidence 403 (ADR-0086 Amendment 1) — one re-capture + one decision for Bill

Fix branch: `fix/ipad-rejection-evidence-mint-403`. Root cause and reasoning:
ADR-0086 **Amendment 1**; shipped state: `CHANGELOG.md` 2026-08-10 (late).

- **O — FLOOR RE-CAPTURE (after the fix deploys).** Load
  `54ad7a11-7066-4d6b-b064-8c57483fa067` (Woodland) is stranded at `unload_started`
  with 3 photos and **no rejection evidence**. The bytes were never handed to the
  offline queue and are **not recoverable** — the floor has to photograph the
  rejection again and re-run the reject stage. Nothing to run server-side.
- **D — DECISION FOR BILL: the 5-minute operator idle window vs iOS camera
  suspension.** These are in structural tension. iPadOS suspends the page while the
  camera sheet is up, so any capture that involves walking to a trailer can outlive
  `IDLE_TIMEOUT_OPERATOR_S` (5 min, ADR-0004) and come back to a dead session. The
  fix makes that outcome **honest and non-destructive** (401 → "sign in to send",
  photo queued, nothing lost) but does not remove it — the operator still has to
  re-enter a PIN mid-reject. Deliberately NOT changed here: shared-forklift-iPad
  idle timeout is a security-posture call. Options, cheapest first:
  1. keep-alive ping while a capture sheet is open (narrow; only extends during an
     actual capture),
  2. capture-scoped session extension (a bounded bump on the capture screens),
  3. a longer operator window outright (widest blast radius — it is the control
     that limits who can pick up an unattended iPad).
- **N — note for whoever touches auth next.** The husk (`session.user` truthy,
  `id`/`role` undefined) is what Auth.js hands every guard after idle expiry or an
  ADR-0053 D2 revocation. `src/lib/session-husk.test.ts` pins the shape and
  `src/app/operator/_components/floor-session-husk-coverage.test.ts` keeps floor
  surfaces from re-introducing `!session?.user`. **Manager/admin surfaces under
  `src/app/dashboard/**`still test`!session?.user`** — not swept here because they
run a 12h window and redirect to `/login`, which is the right destination for them,
  so the husk costs at most one extra hop. Flagged rather than fixed: a sweep of
  those is its own change.

## 0.AT — 2026-08-08 evening close-out: Terex gap follow-through + operational sends

- **Terex page gap (Bill's question, ~13:10 PT) — DIAGNOSED, nothing broken.** The
  workbook's last filled day is Fri 7/24 (live Graph read confirmed: file untouched
  since 7/31, `Aug26` tab literally `#DIV/0!`-empty); the floor ran throughout
  (daily closes ~1,000–1,250 u/day), so 7/27–8/6 is a nine-working-day PAPERWORK
  gap. Post-cutover: JT reached the equipment surface Fri 8/7 but used the
  downtime form (two empty submits, self-deleted) — never the daily-processing
  form. Surface verified working end-to-end; nobody had asked her to use it.
- **PENDING FOLLOW-THROUGH (next session picks this up):** Bill chose Option B —
  JT re-fills 7/27–8/7 into `TEREX.xlsx` (`Jul26`/`Aug26` tabs INCLUDING each
  totals row, or R5 reconciliation refuses the tab). Instruction email sent
  2026-08-08 via `dr3-vision@svdp.us` (cc bill.barnard@svdp.us). When the sweep
  shows a new revision of doc source `8a0246e7`, re-run
  `scripts/one-off/2026-08-07-terex-workbook-history-import.ts` (idempotent,
  version-scoped, JT-wins; verified: NO cutover date filter, so 8/7 imports and
  renders as striped `workbook` source). Then verify the page and, if all days
  land, the workbook can be RETIRED (final pull done).
- **Stranded dock loads (ADR-0082 Am.1 list):** email sent 2026-08-08 to Janette
  - Morena via `dr3-vision@svdp.us` (after a first send from Bill@BarnardHQ.com —
    WRONG channel, corrected; the barnardhq identity must never touch @svdp.us
    recipients). 9 loads / 4 holders; the `finished` 148-unit load flagged first.
    Floor action; re-run `docs/queries/2026-08-08-open-dock-loads.sql` to track.
- ~~`equipment_throughput_gap` surface (ADR-0088) ships PILOT~~ **RAMPED LIVE at
  Woodland 2026-08-10** (audited one-off at Bill's written instruction; Eugene
  stays pilot — no machine). See 0.AQ.
- **Fleet finding — `[skip-deploy]` is DECORATIVE on this repo's deployer:** the
  2026-08-08 docs-only merges each triggered a full ~20-min rebuild. Harmless
  but wasteful; fix belongs in the deployer repo (honor a commit-message tag or
  a docs-only diff check), not here.
- **Test residuals:** `src/lib/ap/stamp-render-gate.test.ts` flakes under
  fully-parallel local runs (chromium semaphore timing; passes isolated, passes
  in CI) — known, don't re-diagnose. The ADR-0088 fake-DB double now evaluates
  its three predicates but still silently ignores UNKNOWN where-keys; the
  structural close is to throw on unrecognized keys (reviewer residual).
- **ADR-0086 §9 Q4 key-retirement calendar is UNOWNED** — the likeliest way the
  grants feature fails in six months is a rotation runbook nobody is scheduled
  to execute. Needs an owner + a calendar entry (~2026-11-01, N-1 retirement).

## 0.AR — 2026-08-08 VLM equipment decision register opened (ADR-0087, Proposed)

- **DECISION WAITING ON BILL — the register.** ADR-0087 (Proposed) fixes the
  policy for VLM↔DR3 equipment identity (canonical key preserves `-` AND `#`;
  merges need VIN/make corroboration; sync keys on a new `vlm_legacy_id`;
  nightly CDC upsert). The item-level calls live in
  `docs/plans/2026-08-08-vlm-equipment-decision-register.md`: 7 VIN-verified
  collision groups (G1–G7), 3 standing questions (`-ACC` meaning, ghost-unit
  default, optional renumbers), and 5 CSV worksheets (492 ghosts, 146 blank
  types, 48 aliases, 39 type mappings — 36 prefilled, 6 ACC). Decisions are the
  CSV `decision` columns + §4 bulk rules; tooling executes only decided rows.
  Nothing is implemented until decided — sequencing in ADR-0087 §10.
- **Context worth keeping:** the equipment table drifts TODAY — AP
  request-resolution created 4 duplicate rows on 2026-08-06 (no similarity
  check on that path; fix is ADR-0087 D4). The ADR-0075 merge tool has never
  been exercised (`merged_into_id` NULL on all rows), contra ADR-0075 D5's
  claim the Terex dupes were merged.

## 0.AQ — 2026-08-08 ADR-0088 throughput-gap watchdog (ships DARK, born pilot)

- ~~OPERATOR ACTION (Bill) — ramp `equipment_throughput_gap` to `live` at Woodland~~
  **DONE 2026-08-10 17:04 UTC** — flipped `pilot → live` at Woodland through the
  audited `flipRolloutSurface` path (one-off
  `scripts/one-off/2026-08-10-throughput-gap-flip-live.ts`, actor
  `system:throughput-gap-flip`, criteria note carries the pilot evidence), at
  Bill's written instruction ("flip live the no terex numbers alert - that
  should be good to go"). Verified live post-flip: `rollout_surfaces` row
  `live`/attributed/stamped + matching `audit_log` row. Eugene left `pilot` as a
  recorded "no". From the next fire (a working morning that finds a gap), the
  nudge goes to the Woodland `alert_recipients` roster (Morena + Janette), not
  admins. Original text kept below.

  Until you flip it at `/admin/rollout`, the morning
  nudge goes to ADMINS ONLY, with the `[PILOT — would have sent to: …]` header
  naming the real audience (the `alert_recipients` roster: Morena + Janette at
  Woodland). That is the ADR-0047 default and it is deliberate — it lets you read a
  week of these, and check both the wording and the targeting, before any manager
  gets one.

  **This is not a no-op in pilot.** The scan runs, the ledger fills, and you receive
  the mail. Only the recipient list is gated. So the ramp decision is "is this
  useful and correctly worded", not "does it work" — you will already know.

  **Eugene:** leave it pilot. `resolveSiteThroughputMachine` returns null there, so
  the scan skips the site before it ever consults the surface; the row exists only so
  that a Terex arriving at Eugene is handled with no code change.

  **What flipping it does:** the nudge starts going to the site's active
  `alert_recipients` instead of to admins. Nothing else changes — no new alert
  fires, no history is back-alerted, and the (site, gap_date) ledger means a day
  already nudged in pilot is never re-sent to the roster.

- **OPERATOR ACTION — bring up the new cron container on CHAD-HQ.** The deploy adds
  a compose service. It reads only `INTERNAL_CRON_TOKEN` from the existing
  `cron.env`, so there is no new secret to provision:

  ```
  ssh -F ~/noc-master/config/swarm-auto-update.sshconfig chad-hq
  cd ~/DR3-Vision && docker compose up -d throughput-gap
  docker logs --tail 20 dr3-vision-throughput-gap   # expect: "next gap scan at …"
  ```

  If the container is not started, the watchdog simply never fires — the app is
  otherwise unaffected. That is the pre-0088 status quo, **not an outage**.

- **RESIDUAL (accepted) — this watchdog detects a MISSING entry, never a WRONG one.**
  A manager who types a plausible but incorrect number produces a recorded day and
  the scan stays silent, correctly. Entered-vs-derived cross-checking remains **F-3**
  (blocked on Kelsey) and ADR-0088 does not touch it. Do not read a quiet watchdog as
  evidence the numbers are right — only as evidence they exist.

- ~~VERIFY AFTER THE FIRST WORKING MORNING (2026-08-10, Monday)~~ **DONE
  2026-08-10** — the scan ran on schedule (ledger `created_at` 15:30:01 UTC =
  08:30 PT) and found **Friday 2026-08-07 unrecorded**: one ledger row
  (woodland, gap_date 2026-08-07, `notify_mode = pilot`, delivered 1/1). So the
  watchdog's very first pass caught a real gap — the cutover day itself has no
  live throughput row. That day is prior-day-refused on the entry form (ADR-0079
  D4), so if Woodland's 8/7 number is wanted it goes through the office
  amendment path; the ledger row means it will never be re-nudged either way.
  Original verify text kept below.

  Monday's scan asks
  about **Friday 2026-08-07** — the cutover day itself, and the first day a gap is a
  gap. Confirm it did the right thing:

  ```
  docker exec dr3-vision-postgres psql -U dr3 -d dr3_vision -c \
    "SELECT s.code, a.gap_date, a.scanned_on, a.notify_mode, a.recipient_count, a.delivered_count
     FROM equipment_throughput_gap_alerts a JOIN sites s ON s.id = a.site_id
     ORDER BY a.created_at DESC LIMIT 10;"
  ```

  A row means the gap was found and reported. **NO row is equally valid** — it means
  2026-08-07 was recorded, which is the outcome we want. Cross-check against the
  Woodland equipment page for that day rather than assuming either way.

## 0.AP — 2026-08-08 ADR-0086 capture-time photo upload grants (ships INERT)

- ~~OPERATOR ACTION — provision `PHOTO_GRANT_SECRET`~~ **DONE 2026-08-08 ~20:45 UTC** — provisioned per the runbook below at `~/.dr3-vision-secrets/photo-grant.env` (mode 600, KEY_VERSION=1), app recreated, **`/healthz` verified `photo_grants_ok: true`**. (First placement mistakenly went to the repo `.env`, which the app never reads — removed; the compose `env_file` list is the contract.) Original runbook kept below. Until this exists
  the feature does nothing at all: the app mints no grants, `/api/photos/*` behaves
  exactly as it did before ADR-0086, and a queued photo still needs a live signed-in
  session at its site in order to drain. That is the pre-0086 status quo, **not an
  outage** — the deploy is safe to land before this step and must be, because the
  image ships before the secret file does.

  ```
  ssh -F ~/noc-master/config/swarm-auto-update.sshconfig chad-hq
  umask 077
  printf 'PHOTO_GRANT_SECRET=%s\nPHOTO_GRANT_KEY_VERSION=1\n' "$(openssl rand -base64 48)" \
    > ~/.dr3-vision-secrets/photo-grant.env
  chmod 600 ~/.dr3-vision-secrets/photo-grant.env
  # then recreate the app container so env_file is re-read
  cd ~/DR3-Vision && docker compose up -d --force-recreate app
  ```

  `docker-compose.yml` already mounts the file with `required: false`, so a missing
  file is not a boot failure — it is the inert state above.

  **Verify (do not skip — a secret that did not reach the process is invisible
  otherwise):** `curl -s https://dr3-vision.svdp.us/healthz | jq .photo_grants_ok`
  must return `true`. It is deliberately NOT part of the `status`/`ok` verdict, so a
  missing secret will never fail the deployer's smoke test or trigger a rollback —
  which means it will also never announce itself. Check it explicitly.

  Never in the repo, never in a commit message, never in a log. Generated ONLY on
  CHAD-HQ by the operator; no session has ever held this value.

- **OPEN — the `N-1` key-retirement calendar entry has no owner.** ADR-0086 D6:
  rotation is destructive here. `PHOTO_GRANT_KEY_VERSION` selects the key, the
  verifier accepts `N` and `N-1`, the minter only issues `N`, and
  `PHOTO_GRANT_SECRET_PREVIOUS` (i.e. `N-1`) **may not be retired sooner than 14
  days** after a rotation — `max(exp)`. Retiring it early invalidates every grant
  sitting in every iPad's IndexedDB at once, silently, which is precisely the
  evidence-loss event this ADR exists to prevent. There is no rotation scheduled
  today, so nothing is due; the item is that **a runbook nobody is scheduled to
  execute is a rotation that will happen once, in an emergency, on the day it
  destroys 40 queued photos** (ADR-0086 §9 Q4 — the one open question the walkthrough
  did not assign). Bill to name an owner.

- **Accepted residual — `uploaded_by` changes MEANING for grant-drained photos.**
  ADR-0086 D8: under a grant the column records the **capture-time** operator rather
  than whoever was signed in when the queue drained. This is _more_ truthful, not
  less, and it is the direction that runs opposite to the usual one for a bearer
  credential — but it is a semantic change to an existing column and it should be
  read that way by whoever audits attribution. To be noted in `COMPLIANCE.md` at the
  next pass on that document rather than discovered from the data.

## 0.AO — 2026-08-08 ADR-0085 iPad walk-up drop-off (born pilot)

- ~~OPERATOR ACTION — flip `ipad_dropoff`~~ **DONE 2026-08-08 18:35 UTC — Bill chose LIVE AT BOTH SITES** (walkthrough decision; audited rollout_surfaces flip, labelled SQL). Original text: the surface ships
  `pilot` at BOTH sites per ADR-0047 #3, so the button is invisible to operators
  and the API refuses them until Bill flips it. Nothing about the feature is
  observable on the floor before that. Recommend flipping ONE site first and
  watching a real walk-up land before the second — this is the first floor surface
  that writes inventory from a photo-gated capture.
- **OPERATOR ACTION — confirm the R2 CORS policy is actually applied.** Run
  `R2_ACCOUNT_ID=… ./infra/apply-r2-cors.sh --check` against `dr3-vision-photos`.
  The rule was hand-repaired 2026-08-07 and the shell that did it has closed;
  the declared policy is now in git but nothing has verified the LIVE bucket
  against it. A bucket with no rule 404s on that call rather than returning an
  empty list — which is precisely the state the months-long zero-rows outage was
  in, so the script reports it as a finding, not an error. **Do not assume it is
  configured because photos drained yesterday** — that proves the policy existed
  yesterday, not that it exists now.
- **RESIDUAL (someone else's path, deliberately not fixed here) —
  `upsertProcessedUnits` leaves `source` unchanged on update.** `src/lib/loads/
processed-units.ts` writes `source: 'manual'` in the `create` branch only, so a
  manager or operator editing a day the MyMRC bridge already created leaves
  `source = 'mymrc'` and `closed_at = NULL`. The next hourly bridge run then sees
  a `mymrc`, non-closed row whose values differ and **silently overwrites the
  human edit**. Found while tracing the `processed_units_daily` precedence rule
  for ADR-0085 D9. Folding a fix into a drop-off PR would have hidden it; it wants
  its own change and its own test. Note the contrast: `workbook-sync/upsert.ts`
  documents the OPPOSITE hazard at its line 30 (writing `source='import'` on a
  headcount-only disagreement permanently locks the bridge out), so the fix is a
  judgement about which way that trade should fall, not a one-liner.
- ~~RESIDUAL — the audit workbench will label the new kinds with their raw enum
  names.~~ **DONE 2026-08-24 (#291, ADR-0085 Amendment 1)** — all three floor
  kinds now carry `INBOUND_SOURCE_LABELS` entries (`Public/Illegal/Incentive
drop-offs (iPad)`). Wording is a placeholder Kelsey can redline; the raw-enum
  fallback no longer renders. Original text: `workbench-providers.ts` emits
  `dropoff_<kind>` rows and falls through `INBOUND_SOURCE_LABELS[sourceType] ??
sourceType`, so `dropoff_floor_public` / `dropoff_floor_incentive` render
  un-prettified until someone adds labels. Display only; no figure is affected.
- **RESIDUAL — no same-day correction for drop-offs.** ADR-0083/Phase 4 gives the
  iPad a same-day void for COUNTS. A mistyped drop-off is a manager job through
  the existing CRUD-lite path (`/api/manager/[site]/dropoffs/[id]`). Named so it
  reads as a scope decision rather than an omission; revisit if the floor asks.
- **NOTE for whoever merges the 2026-08-07 handoff wave** — ADR-0085 bumps the ADR
  count in `CLAUDE.md` (86 → 87) and the `docs/adr/README.md` index. Phases 2 and 3
  (ADR-0082 / ADR-0083) touch the same two lines, so expect a textual conflict
  there. That is the desired failure mode: a visible conflict beats three branches
  each silently claiming a different count. Re-derive it with
  `ls docs/adr/*.md | wc -l` minus the README after the last merge.

---

## 0.AS — 2026-08-08 load claim + takeover (ADR-0082) residuals _(renumbered from a duplicate 0.AO on 2026-08-08; third section-numbering collision — see the claim-the-number rule now in docs/adr/README.md)_

- **The nine stranded loads are now REACHABLE, not resolved.** Production held 9 open
  dock loads across 5 operators at Woodland when ADR-0082 landed — oldest claimed
  2026-07-28 (11 days), one at `finished` with its units counted and never submitted, so
  outside inventory and billing. The ADR removes the reason they were unreachable; it does
  not close them. **Someone on the floor still has to pick each one up and finish or reject
  it.** Worth a look on the first shift after deploy, starting with the `finished` one
  (Pablo Ledezma, 2026-08-05) because its number is already measured and simply missing.
  Owner: floor (JT), one shift.
- **`submitted_by_id` can now legitimately differ from `assigned_operator_id`.** It never
  could before — `assertOwn` made the closer and the claimer the same person by
  construction, which is why the production figure was 0 of 40. Any consumer that treated
  those two columns as interchangeable now needs to mean one or the other: "who closed it"
  vs "who last held it". Nothing is known to be wrong today; this is a flag for whoever
  next touches load reporting/exports. Not blocking.
- **Server Action error messages are redacted in production, everywhere on the floor.**
  ADR-0082 D6 works around this for the claim case specifically (the client re-asks who
  holds the load rather than trying to read a message it cannot). But every stage
  component still renders `e.message` in its error banner, which in a production build is
  Next's redaction text rather than the reason. That is a pre-existing, general defect —
  an operator hitting a validation refusal or an illegal transition sees a paragraph about
  Server Components. Fixing it properly means the stage actions returning typed results
  instead of throwing, which is a broader refactor than this phase. **Accepted residual,
  flagged deliberately rather than expanded into.**
- **The nine open loads are "open", not proven "stranded".** The published query
  (`docs/queries/2026-08-08-open-dock-loads.sql`) cannot distinguish a load abandoned at
  lunch from a truck being unloaded right now — `in_progress` is the same status for
  both. On the 2026-08-08 reading all nine predated that Pacific day, so none was an
  in-flight unload, but that is a property of the reading and not of the query. **Re-run
  it before quoting the number to anyone**, and quote the age column with it.
- **Migration prefix `20260835` assigned to ADR-0082 and NOT used** — the claim columns,
  their index and the `AuditAction` value all already existed. The gap in the sequence is
  a decision, not a lost file.

## 0.AN — 2026-08-08 Kelsey departure config + commodity tracker classified

- **Eugene bonus ops signer: Shannon Rockwell replaces Kelsey Ruhland, effective
  2026-08-08** (Bill's instruction; Kelsey's availability ended 8/8). Executed in
  `bonus_signature_chains` (ops signer slot + facility override list), audited
  (`system:approver-swap`). Kelsey held no other approver roles (not on
  `ap_approvers`; not a second approver; zero pending items routed to her).
  NOTE: signature-request emails go to the responsible signer directly (not via
  `ap_notification_prefs`), so Shannon WILL receive Eugene period-close signature
  requests — consistent with her new duty; her 2026-08-07 "Eugene production report
  only" mail posture otherwise unchanged.
- **`Woodland Data Auditing Tracker (1).xlsx` classified**: `commodity_audit_tracker`
  / Woodland, on the document's own header evidence ("Commodity Audit (against
  Vendor Invoices) WOODLAND", 2025+2026 sheets), at Bill's written instruction
  (audited, `system:doc-classification`). AK-2's class question is answered; the
  ADR-0080 absorption will stage on the next sweep — the absorption CONFIRM
  (preview → accept) remains the human money-gate.

## 0.AM — 2026-08-08 post-wave reconciliation (docs only, no code)

Five PRs merged and deployed 2026-08-07 (#210 #211 #212 #213 #214, final live SHA
`1bbc8c3`, container up since 23:56 UTC). This section is the **index** of what is
still open after that wave — every item is stated in full exactly once, in its own
section below; nothing here is a second copy. Each line was re-measured against
production on 2026-08-08, not carried forward from a claim.

| Residual                                                                              | Lives in                              | State as re-measured 2026-08-08                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F-3** — capture-time upload grant                                                   | 0.AJ / **ADR-0086 (Accepted)**        | **DONE — accepted by Bill (walkthrough 2026-08-08) and built 2026-08-08.** The §0.AJ design was unbuildable as written (grant signed over `storage_key`, but the drain re-mints a fresh key past 8 min — 100% of the target population fails its own check); ADR-0086 corrects it to a right-to-attach grant, prefix-bound object identity, revocation re-read live at redemption. **Operator step DONE 2026-08-08: secret provisioned, `photo_grants_ok: true` verified live — see 0.AP. F-3 is fully CLOSED.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **R2 bucket CORS is hand-set**                                                        | 0.AJ / ADR-0085                       | **Codified 2026-08-08** (PR #217): spec + idempotent apply script at `infra/apply-r2-cors.sh`. `--check` run 2026-08-08 (account-token path): **live policy matches the checked-in spec, exit 0. CLOSED.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **C-50** — the four 2024 TEREX tabs                                                   | 0.AL                                  | Deferred by decision. History starts 2025-01-02.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **AK-4** — Layer B commodity reconciliation rules                                     | 0.AK                                  | **Re-scoped 2026-08-08 (PR #215, `docs/plans/2026-08-08-layer-b-commodity-reconciliation-rescope.md`) — the Kelsey option is dead** (availability ended 2026-08-08; method never captured). Four premises died on checking: the tracker has no formulas (records _that_, not _how_); Shannon never initialled a commodity audit (evidence holders: Kelsey 82 / Rick 17+1 / **Janette 15**); the vendor-invoice data leg (`outbound_materials`, `outbound_material_payments`, `outbound_vendors`, `recycling_rates`, `landfilled_units`, `invoices`) is **all 0 rows in prod** — Kelsey was never the only blocker. New plan: 4a interview Rick + Janette (proposed ~2026-08-22), 4b stand up the data leg (gates everything), 4c rules. Side-finding for Rick: the two-pass audit discipline collapsed — 2025 = 76% coverage / 27 second audits; 2026 = 25% / zero.                                                                                                                                                                                                                                                                                                                                                                                                         |
| **AK-5 (C-43)** — `sharedWithMe` November sunset                                      | 0.AK / 0.AB                           | Architecture decision pending, **decision-by 2026-10-01** (set in PR #215; one-month floor before the 2026-11-01 sunset). No successor identified; `pipeline-config.ts:171,178` verified as the dependent code.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **O-16** — `March25` day 29 (131.75) hand-entry                                       | 0.AL                                  | **Verified absent in prod**: 0 rows for `2025-03-29`. Import is 319 rows, not 320, by design.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **#205 P2–P5** — claim/takeover, saves, snapshot void re-scope, dropoff               | §0.AM handoff ledger below            | **ALL FIVE PHASES SHIPPED.** P1 = ADR-0078 (2026-08-07); P3 + P4 = ADR-0083/0084, P2 = ADR-0082, P5 = ADR-0085 (all merged 2026-08-08). P5 ships dark — `ipad_dropoff` pilot flag, Bill flips at `/admin/rollout`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **ADR-0083: the AMENDED-month editor cannot set `saves`** — ~~open~~ **CLOSED**       | ADR-0083 / `AmendmentPanel.tsx`       | **CLOSED 2026-08-08 (ADR-0083 Amendment 1).** Shipped before the deadline this row named — the first signed period containing a non-zero save had not yet closed. `AmendmentPanel` grew the fifth column and now sends `saves` in its POST body; a blank box is an explicit `0` (so a value can be CLEARED), a row is keyed if EITHER box has a value (so a saves-only correction is submittable), and the day total tiers ONCE over `count + saves`. The panel seeds each saves box from the stored entry, so a note-only correction re-sends the existing figure rather than zeroing it — falsified RED at **$6.75 under-paid on one day**. **Checking it turned up a second, unreported defect:** `/bonus/months/[id]/page.tsx` computed its per-employee monthly totals AND its read-only grid totals with `calculateDailyBonusCents(mattress_count, rule)` — the last pay path in the app bypassing the `paid-units.ts` funnel, understating every processor by the whole cash value of their saves, on the very page an admin reads a corrected total on. Both call sites fixed, and ADR-0083 §2's one-funnel claim is now enforced by `paid-units-callers.guard.test.ts` (source-scanning, allowlisted-with-reasons, self-testing, asserts its own call-site count). |
| **ADR-0084 void is OWNER-scoped on a SHARED iPad** — ~~needs Bill's call~~ **CLOSED** | ADR-0084 D3 / ADR-0078 Am.1 precedent | **CLOSED 2026-08-08 (ADR-0084 Amendment 1). Bill's decision: "Widen to site."** — chosen from keep-owner-only / widen-to-site / widen-with-manager-confirm. Any activated operator at the count's SITE may now withdraw a same-day count. `SnapshotNotYoursError` / `not_your_count` / the `void_err_not_yours` string in all three locales were **deleted**, not left dead, and `listTodaysVoidableCounts` was renamed `…AtSite` — a disused check reads as an oversight and invites its restoration. The audit row now carries **both** ids (`actor_user_id` = who withdrew, `after.entered_by` = who entered, plus `cross_operator`), written on every void including self-voids so an absent field is never ambiguous. The widened gate ships WITH the disclosure: a colleague's count is labelled with their name and the confirm step says the withdrawal is recorded under the signed-in operator's name. Cross-SITE still 404s (falsified with the original enterer as the actor, so the surviving refusal is demonstrably the site check); same-day-only, confirm, soft-void and every reader filter untouched.                                                                                                                                                    |
| **ADR-0078 D1 tiebreak divergence** — 3 anchor selectors lack `created_at DESC`       | ADR-0084 §residuals                   | **Open, reported not fixed.** `leg-fetchers.startBalance()`, `cor/prefill.ts` and `loads/eod-inventory.ts` order by `snapshot_at DESC` alone, so they can name a DIFFERENT anchor than `onHand` — **including on a filed COR**. Marked in-code at all three sites. Deliberately out of ADR-0084's scope: fixing it changes which anchor a filed COR and a sent daily report select, which is a behavioural change to reported numbers and needs its own evidence + ADR. Bundled, ADR-0084's verification could not have told which change moved a number.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **`snapshot-void.db.test.ts`** — ~~has never executed~~ **EXECUTED 2026-08-08**       | ADR-0084 §residuals                   | **Closed by evidence, not by CI.** Ran green (3 tests) on 2026-08-08 against an ephemeral `postgres:16-alpine` with the full chain applied via `prisma migrate deploy` — stood up from the ADR-0086 branch while proving that ADR's own `.db.test.ts`. **The "no Postgres on the build host" premise was wrong:** docker is available and an ephemeral PG16 costs about a minute, so a `*.db.test.ts` need not be shipped un-executed again. Recipe: `docker run -d -e POSTGRES_PASSWORD=… -p <port>:5432 postgres:16-alpine`, point BOTH `DATABASE_URL` and `DR3_TEST_DATABASE_URL` at it (the suites throw if they differ), then `npx vitest run --no-file-parallelism db.test.ts` — 58 tests across 10 files.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **`scripts/fix-woodland-inbound.sh` hand-reproduces the anchor query**                | ADR-0084 §residuals                   | **Partly open.** The void filter was added; it still lacks a `snapshot_kind` filter and the `created_at` tiebreak, so it can disagree with `onHand`. Noted in the script. It is an operator verification script on the prod host, not app code.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **ADR-0083/0084 iPad + ES/UR strings unreviewed**                                     | ADR-0084 §residuals                   | **Open, and slightly widened 2026-08-08 (ADR-0084 Am.1).** The `floor.count.void_*` keys in `es`/`ur` are machine-authored; the parity test passes, quality is unreviewed. Amendment 1 re-voiced `void_heading`/`void_intro`/`void_none`/`void_confirm_body` from second person to neutral (the old wording is actively false on a colleague's row) and added two more machine-authored keys, `void_entered_by` and `void_confirm_other`. The iPad void surface still has no rendering test, so the new "Entered by …" label and the cross-operator confirm panel are visually unverified.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **O-15 / O-17** — three defects in Bill/Janette's workbook                            | 0.AL                                  | Reported, not repaired by Vision. Fixes are cell edits in `TEREX.xlsx`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **AK-1 / AK-2** — trailer-list + commodity-tracker confirm clicks                     | 0.AK                                  | **Both operator-classified by Bill 2026-08-08** (~00:31 PT). AK-2 (`commodity_audit_tracker`) absorbed — 252 rows in `doc_commodity_audit_rows`. **AK-1 landed on `equipment_inventory`, a class with NO absorber** — `doc_trailer_rows` = 0 and stays 0; the absorber keys on `trailer_list` (`absorb.ts:294`). **RESOLVED 2026-08-08 18:34 UTC:** Bill chose labelled-SQL reclassify (walkthrough); `doc_class` → `trailer_list` with audit row; the very next sweep (18:35:05) absorbed **96 rows** into `doc_trailer_rows`. The silent-gap defect row below remains open.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **AK-3** — 8 reachable-but-unwatched documents                                        | 0.AK                                  | Open. Prod watches 3 sources; the `discovery_gap` anomaly stays open by design.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Access review — Kelsey Ruhland login still active**                                 | 0.AN / PR #215                        | **Bill's decision 2026-08-08 (walkthrough): KEEP ACTIVE for now.** Re-check ~**2026-08-22**. `is_active = true` stands deliberately; nothing misroutes (§0.AN moved signer duties; zero approver roles, zero pending items). ADR-0086's grant redemption re-reads `is_active` live, so a later deactivation also kills any outstanding photo grants.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Silent gap — a confirmed `doc_class` with no absorber raises no anomaly**           | AK-1 evidence                         | **Open defect, found 2026-08-08.** The trailer list was confirmed under `equipment_inventory`; sweeps ran `ok`; 0 rows absorbed; no anomaly, no health signal. A class without an absorber should surface in `/admin/doc-ingest/health` per the ADR-0057 D9 non-silence discipline.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **S-7 — `Xtraction × metal = 0.8100` seed never live?**                               | PR #215 / AK-4b                       | **Open question.** `recycling_rates` is empty in prod, so the S-7 seed either never ran or was rolled back. Resolve as part of AK-4b (the data leg).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

**Rollout state, read from `rollout_surfaces` on 2026-08-08 (not inferred):**
`equipment_entry`, `equipment_terex_ledger`, `equipment_trend`, `ipad_hauls` are
all **`live` at Woodland and `pilot` at Eugene** — Eugene by design, and its rows
stay registered so a deliberate "no" is distinguishable from a lookup that failed.
`ipad_count`, `ipad_inbound`, `ipad_queue`, `loads_inventory`, `reimbursement_tile`
are live at both. `workbook_sync` is registered for **Woodland only** and is still
`pilot` — the ADR-0081 history import was a one-off script run, not a sweep behind
that surface, so the surface being `pilot` is not a contradiction.

### Handoff execution ledger (2026-08-07 wave)

⚠ **The three handoff documents are NOT on `main`.** PRs **#205**, **#206** and
**#207** are still **OPEN**; each carries exactly one file under `docs/handoffs/`
that has never merged. The EXECUTED notes below therefore live here, on main,
because that is where a future session can actually read them. Attaching them to
the handoffs themselves means merging or commenting on those three PRs — a
decision for Bill, not a docs sweep.

- **#205 — floor/iPad bulletproof reliability + four operator features (JT feedback).**
  **Executed 2026-08-07 as ADR-0078 (PR #212) — P1 ONLY.** Phases **P2** (claim /
  takeover), **P3** (saves), **P4** (snapshot void re-scope) and **P5** (dropoff)
  are **still pending and unstarted**. The handoff's premise corrections — the G1–G3
  answers — are on record in ADR-0078 under "Premises that died on checking" and
  stand as the input to that eventual build. ADR-0078 **Amendment 1** (PR #214)
  followed the same day and is not in the handoff at all: Bill ordered the photo
  gate loosened from load-owner to site mid-drain.
- **#205 P3 + P4 — saves, and the same-day count void.** **Executed 2026-08-08 as
  ADR-0083 (saves) + ADR-0084 (snapshot void), one branch.** Three things are worth
  carrying forward beyond the ADRs themselves:
  (1) **Two live bypasses existed and neither failed loudly.** The four-eyes prior-day
  gate compared `mattress_count` only, so a saves-only prior-day edit would have written
  an unapproved change to somebody's pay; and the amendments endpoint's zod schema
  stripped `saves` silently, which would have produced a green audit trail for a payroll
  correction that never happened. Both are closed and both were falsified RED against the
  shipped code, not against a copy.
  (2) **A falsification measured a copy, and only attempting it revealed that.** The
  zod test originally asserted against a schema pasted into the test file — it would have
  stayed green through any change to the real endpoint. The schema now lives in
  `src/lib/bonus/amendment-schemas.ts` and both the route and its tests import it. Worth
  remembering the next time a "falsification" passes on the first try.
  (3) **The G1 and G3 rulings are now implemented, not just recorded.** G1: saves do NOT
  decrement live on-hand inventory (Kelsey's immediate-subtraction model stays retracted;
  Rick's model is what the code does), and `unit_status_movements` has its first writer
  after existing with none. G3: the void target is `site_inventory_snapshots`, NOT bonus
  entries — operators cannot reach the bonus grid and a duplicate bonus entry is
  structurally impossible there. **P2 (claim/takeover) and P5 (dropoff) remain unstarted.**

- **#206 — Terex daily processing captured by manager entry, not derived.**
  **Executed 2026-08-07 as ADR-0079 (PR #208), renumbered from 0078 by a
  concurrency ruling (PR #209).** Two deviations worth carrying forward: (1) the
  handoff's premise that the **bonus amendment workflow was a reusable house
  pattern with two or three consumers is FALSE** — there is exactly one consumer,
  and the reuse was structurally impossible (see 0.AI, F-2); prior-day edits are
  refused rather than forked. (2) The cutover did **not** hide the sheet era —
  ADR-0079 **Amendment 1** (PR #211) restored it to the chart, structurally
  labeled floor-wide, the same day.
- **#207 — doc-ingest: fix under-discovery, absorb the commodity tracker and the
  trailer list.** **Executed 2026-08-07 as ADR-0080 (PR #210).** Two reversals
  against the handoff: (1) `POST /search/query` was adopted as a **reachability
  probe only and explicitly NEVER as the enumeration** — as the enumeration it
  would widen intake to case-management and HR material, a security delta rather
  than a functional one; (2) the commodity tracker **carries no money at all**, so
  it was absorbed as audit **COVERAGE**, not as a reconciliation source — which
  changes the shape of AK-4 rather than satisfying it. The Terex cost residual
  (ADR-0077 Am.3) rode the same PR.

---

## 0.AL — 2026-08-07 TEREX workbook history import (ADR-0081) — residuals

_Renumbered 2026-08-08: this section shipped as a second `0.AK` because two
parallel branches picked the next free letter at the same time. `0.AK` belongs to
the ADR-0080 section further down, whose items are keyed `AK-1`…`AK-8`; this
section's items are `O-15`…`O-17` and `C-50`, so no cross-reference moves._

**Live in production, verified 2026-08-08:** 319 rows, `source = 'workbook_import'`,
2025-01-02 → 2026-07-24, **44,663 units / 2,045.59 run hours**, 0 voided, and
**0 manager-entered rows so far** — JT's own entries begin whenever he next enters
a day, and win over the import by construction.

Everything in this section was measured against the real R2 artifact
(`doc_sources 8a0246e7-dbb0-4de2-a90f-ddc5d4b2de4b`, version
`eed9d4cb-03c1-47cf-8ea6-081995fac4c4`, 490,670 bytes, sha256
`36308cbc54e6…cc14fa6b`, 40 sheets / 2,080 rows), not against a fixture.

### Operator actions — three of these are fixes in Bill/Janette's spreadsheet

Vision **reports** these; it does not repair them. Every one is a defect in the
source workbook, and correcting it there is what makes the workbook's own
published totals true again. None of them blocks the import — the rows are read
correctly and the import ran green.

- **O-15 — two monthly tabs total a SHORTER row range than their own data, so
  the workbook's published totals under-report. Fix the SUM ranges in
  `TEREX.xlsx`.**

  | Tab       | Formula as written                                       | Rows the block actually reaches | Omitted                                                         |
  | --------- | -------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------- |
  | `March25` | units `SUM(B3:B30)` / `SUM(C3:C30)`; hours `SUM(G3:G33)` | through row 33                  | row 31 (day 29) **131.75 coils**; row 33 (day 31) **157 coils** |
  | `Dec25`   | units `SUM(B3:B32)`; hours `SUM(G3:G32)`                 | through row 33                  | row 33 (day 31) — **182 coils and 7.45 hours**                  |

  Arithmetic closes exactly, which is how we know the defect is the formula and
  not the reading: `March25` publishes 1483 + 57 = **1540** and the extraction
  reads 1540 + 131.75 + 157 = **1828.75**; `Dec25` publishes **1675** units /
  **67.99** hours and the extraction reads 1675 + 182 = **1857** and
  67.99 + 7.45 = **75.44**. On `March25` the hours formula covers the whole block
  while the units formulas do not, which is exactly why hours reconciled to the
  cent and units were out by 288.75.

  **The fix is one cell each** — widen the units SUM on `March25` to reach row 33
  and both SUMs on `Dec25` to reach row 33. Until then, anyone reading the
  workbook's own monthly totals for March 2025 or December 2025 is reading a
  figure short by 288.75 units, or by 182 units and 7.45 hours respectively.
  Vision's imported history already carries the full, correct figures.

- **O-16 — `March25` day 29 reads `131.75` pocket coils. A manager must enter
  that day deliberately; the import will not guess it.**

  The only fractional-unit cell in the whole workbook. `units_processed` is
  `INTEGER NOT NULL`, so the row cannot be stored as written and **every way of
  storing it anyway is a lie**: `132` invents a quarter of a mattress, `131`
  discards one, and either puts a number nobody wrote into a table whose whole
  premise is that the figures are the operator's own. The row is skipped,
  counted, and named in the import report — which is why the import produced
  **319** rows and not 320.

  Two ways to close it, either is fine: correct the cell in `TEREX.xlsx` to a
  whole number and re-import (the new revision supersedes cleanly, ADR-0081 R4),
  or have a Woodland manager enter 2025-03-29 through the ordinary ADR-0079
  entry path — a manager's row wins over the import by construction, so a later
  re-import will leave it alone.

- **O-17 — `OVERVIEW2026` row 12 computes July's "High" units/hour with
  `MINIFS` where it means `MAXIFS`. A formula bug in the workbook.**

  Cosmetic to Vision and consequential to anyone reading the OVERVIEW tab: the
  cell labelled "High" reports the month's **lowest** qualifying rate. This is
  the specific reason OVERVIEW-derived reconciliation checks are **advisory**
  rather than hard gates (ADR-0081 R5) — making every published cell blocking
  would let the workbook's own bug refuse a correct import. Fix the function
  name in the sheet; no Vision change follows.

### Proposed follow-up (recorded, NOT built in v1)

- **C-50 — the four 2024 tabs are out of v1. They are four bespoke schemas, and
  one extractor that "handles" all four is how a wrong number gets a confident
  label.**

  The imported history therefore starts **2025-01-02**. The four are excluded
  _by name_ rather than merely unmatched (`TABS_2024_OUT_OF_SCOPE`), so the
  import report says "out of scope for v1 (four bespoke 2024 schemas)" for these
  and "not a monthly operating tab" for `diesel` — a reader can tell somebody
  looked. What each one actually is, measured:

  | Tab      | Shape                                                                                                                                                                                              |
  | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `Sept24` | header on **row 1**: `Date \| Processed \| Received \| Hrs Used` — a real date column, and `Processed`/`Received` rather than the three commodity columns                                          |
  | `Oct24`  | doubled per-commodity layout with **three** separate `Hrs Used` columns                                                                                                                            |
  | `Nov24`  | a distinct shape again — not characterised further in this pass                                                                                                                                    |
  | `Dec24`  | carries `Start Time` / `End Time` **clock times**, not hour-meter readings — so run hours would have to be derived from wall-clock, which is a different measurement from the machine's hour meter |

  `Dec24` is the one that decides this is not a small job: every other tab in the
  workbook reports hours the machine **ran**, and a clock-time span reports hours
  a person was **there**. Importing them as the same quantity would put two
  different measurements on one line with no way to tell them apart afterwards —
  the exact defect class ADR-0079 D2 and ADR-0077 exist to prevent.

  **Not urgent.** The 2025–2026 history is nineteen months deep and the gap is
  visible rather than silent. Worth doing as its own pass, per-tab, each measured
  against the real bytes — or worth declining outright if Bill decides four
  months of 2024 at four schemas is not worth the surface area.

---

## 0.AJ — 2026-08-07 iPad reliability (ADR-0078) — residuals

### Operator actions

- **O-12 — the iPads must ACCEPT THE UPDATE PROMPT before any of this reaches
  them.** The floor devices are kiosks and the service worker does not
  `skipWaiting`, so a deploy strands every iPad on the bundle it already has —
  indefinitely, if nobody taps. Until then a device keeps sending the old
  request shape (no `countDate`), which the server still accepts by design, and
  keeps running the OLD queue code, which has no conflicts screen and no
  connection indicator. **Nothing in this ADR is live on a device until its
  operator accepts the prompt.** Confirm per-device: the chrome shows a
  connection pill, and `/operator/<site>/queue/conflicts` resolves.

- **O-13 — drain the parked photo queue on JT's iPad. — SUBSTANTIALLY DONE; one
  more Retry-all is wanted.**

  **Measured in production 2026-08-08: `load_photos` holds 85 photos across 34
  loads.** The saga in one line: **0 forever → 4** (the R2 CORS repair) **→ 47**
  (the ADR-0078 app-level drain engine, PR #212) **→ 85** (once ADR-0078 Am.1,
  PR #214, stopped the gate refusing another operator's rows). Against the ~103
  the device was known to be holding, **roughly 18 rows are still parked** and
  should come across on one more **Retry all** from the conflicts screen.

  **The per-operator caveat is now simply GONE, not conditionally gone.** Am.1 is
  merged and live (`1bbc8c3`), so the photo gate is site-scoped: any operator
  signed in at the site drains every row on that device. The original wording —
  "rows whose loads belong to another operator's login will refuse again; those
  need that operator signed in on that device" — described the pre-Am.1 build and
  must not be followed. Cross-SITE rows would still refuse, but a floor iPad only
  ever holds its own site's loads.

  **`uploaded_by` attribution is live and correctly EMPTY.** All 85 rows carry
  `uploaded_by IS NULL` because every one of them predates Am.1's flip; that is
  the honest reading, not a defect. The first attributed row will be the next
  photo uploaded. Do not "backfill" it — there is no record of who took those.

### Proposed follow-up (recorded, NOT built in P1) — **BUILT 2026-08-08 as ADR-0086**

> **The design recorded below is the ORIGINAL and it does not work.** It is left in
> place unedited because ADR-0086 §4 is a correction _of this text_, and deleting it
> would leave that correction with nothing to correct. **Do not build from this
> paragraph.** The grant is signed over `storage_key`, but the drain re-mints a fresh
> key past eight minutes — so the field-match check fails on 100% of the population the
> feature exists for. `docs/adr/0086-capture-time-photo-upload-grants.md` is the
> authority; the shipped grant binds the load + kind + idempotency key and constrains
> object identity by PREFIX instead.

- **F-3 — capture-time upload grant, so a photo can drain with no live session.**
  ADR-0078 G7 fixed the auth failure that _looked_ like success, and G8c makes
  recovery one tap. What remains: on iOS the queue still needs a signed-in
  session to drain, because there is no closed-app execution to fall back on.

  Design, in full so it does not have to be re-derived:
  `/api/photos/upload-url` additionally returns `upload_grant`, an HMAC-signed
  token (`node:crypto`, one new secret `PHOTO_GRANT_SECRET`) over
  `{v, load_id, kind, storage_key, actor_user_id, site_id, idempotency_key,
exp ≈ 14d}`. Both photo routes accept **a session OR** an `X-Upload-Grant`
  whose signature validates and whose fields match the request EXACTLY — the
  grant authorises one upload of one photo to one load, nothing wider. Both
  routes move to the established route-handler-is-the-real-gate pattern
  (`public-paths.ts` precedent) rather than being exempted at the middleware.

  **Deliberately not bundled with ADR-0078.** It introduces a bearer credential
  that authorises a write, which needs its own secret provisioning and rotation
  runbook plus falsification tests (forged signature, expired grant, field
  substitution, cross-load replay) — and a credential like that must not ride
  along on a money-path PR as a rider. Wants its own ADR.

### Accepted residuals (recorded, not actions)

- **R2 bucket CORS is HAND-SET INFRASTRUCTURE, not code.** The
  `dr3-vision-photos` bucket had no CORS rule from the day the photo feature
  shipped, so 100% of browser uploads failed the preflight and `load_photos`
  held zero rows — invisibly, because a request that dies at preflight never
  reaches the server. Repaired 2026-08-07 via the Cloudflare API
  (`origins: [https://dr3-vision.svdp.us]`, `methods: [PUT, GET, HEAD]`,
  `headers: [content-type]`, `maxAge 3600`).
  **The configuration now exists only in a shell history.** A bucket recreated,
  a second environment stood up, or an account-level change silently
  reintroduces the identical outage. Smallest honest codification, in order of
  preference: (1) a checked-in `infra/r2-cors.json` plus a small apply script,
  so the intended state is reviewable and re-appliable; (2) failing that, a
  startup assertion that performs one OPTIONS preflight against the bucket and
  refuses to report healthy on a non-204. Not bundled with ADR-0078 because it
  is infrastructure-shaped, not application-shaped, and deserves its own review.
  ADR-0078's client-side mitigation (`blocked:` / `uploads-blocked`) makes a
  recurrence VISIBLE within one sweep; it does not prevent one.
  **STILL OPEN 2026-08-08, and it is now the only unclosed piece of the drain
  saga.** The repair is proven — 85 photos have crossed the preflight since — but
  proof that it works is not the same as codification, and this is the one item
  where a silent recurrence would look exactly like the original outage. Option
  (1), a checked-in `infra/r2-cors.json` plus an apply script, remains the
  recommendation.

- **`src/lib/events/sequences.test.ts` has never run in CI.** It is gated on
  `DR3_TEST_DATABASE_URL`, which nothing in the repo sets, so it self-skips
  everywhere — a real-concurrency proof that has proven nothing since it was
  written. ADR-0078 adds a CI step running `src/**/*.db.test.ts` against the
  `migrations` job's real Postgres; `sequences.test.ts` does not match that glob
  (it is `.test.ts`, not `.db.test.ts`). Either rename it or widen the glob —
  deliberately not done here, because it needs the ADR-0041 migration and a look
  at whether it still passes, which is not this change's scope.

- **Inbound and processed writes are response-deduped, not atomically claimed.**
  Both services own their internal transactions, so the idempotency claim and
  the business write are not in one transaction. The residual failure is
  one-directional and benign — the write can commit while the claim rolls back,
  costing the dedupe on a later retry, and that retry converges on the same row
  because both writes are already convergent (an upsert and a day-keyed
  delete-then-write). The dangerous direction cannot occur. Making them fully
  atomic means threading a transaction through both services and changing their
  lock footprint, which buys nothing today.

---

## 0.AK — 2026-08-07 ADR-0080: discovery reachability + commodity absorption

### Decisions waiting on Bill

- **O-2/AK-1 — confirm the TRAILER LIST classification.** `Woodland Trailer list.xlsx`
  has `doc_class = NULL` and is waiting on the confirm click at `/admin/doc-ingest`.
  The absorption path is **verified end-to-end against the real archived bytes**:
  the extractor reads the live workbook and yields **96 rows**, 41 distinct entry
  dates, 19 rows with no recorded weight (correctly `NULL`, never `0`), sheet
  `Trailer List Woodland 2025`. The read surface at `/admin/doc-ingest/trailers`
  is already version-scoped (newest revision wins). **Claude Code did not and must
  not confirm this** — `confirmClassification` writes `classified_by` +
  `doc_class_source='operator'`, and Vision must not stamp Bill's name on a
  decision he did not make. Ready to confirm.
  **STILL UNCONFIRMED, verified in prod 2026-08-08:** `Woodland Trailer list.xlsx`
  has `doc_class IS NULL`, `doc_class_source IS NULL`, `site_id IS NULL`, and a
  `proposed_class` of `equipment_inventory`. Bill's click is the whole remaining
  step; nothing else waits on anything.
- **AK-2 — confirm the COMMODITY tracker classification** (`commodity_audit_tracker`),
  same discipline, once the extractor fix below lands.
  **STILL UNCONFIRMED, verified in prod 2026-08-08 — and one detail changes what
  the click is.** The extractor fix landed with ADR-0080 (PR #210), so the stated
  precondition is met. But the row (`Woodland Data Auditing Tracker (1).xlsx`)
  carries `proposed_class = 'unknown'`, **not** `commodity_audit_tracker` — the
  classifier declines to guess it, which is exactly the outcome C-35 predicted for
  a document with no naming convention behind it. So this is not a one-click accept
  of a proposal: Bill has to **choose** the class and the site. Correct behaviour,
  and the reason the click cannot be automated away.
- **AK-3 — review the 8 reachable-but-unwatched documents** now listed on
  `/admin/doc-ingest/health`: `DR3 Machine List (2).xlsx`, `TEREX.xlsx` (Kelsey's
  copy — a SECOND copy, distinct from the watched one in Janette's drive),
  `JOURNAL Woodland Facility.xlsx`, `DR3 Data Tracking.xlsx`,
  `DR3 Meeting Notes Log 2026.xlsx`, `DR3 Task Lists for 2025.xlsx`,
  `Woodland Invoices tracking.xlsx`, `Woodland Outbound Auditing 2026.xlsx`.
  Nothing is registered automatically; each is a decision. Until reviewed, the
  `discovery_gap` anomaly stays open — that is intended, not noise.
  **Unchanged 2026-08-08:** `doc_sources` still holds exactly **three** watched
  rows — `TEREX.xlsx` (confirmed), the trailer list and the commodity tracker
  (both unconfirmed). None of the eight has been adopted.

### Blocked on a stakeholder

- **AK-4 — Layer B: the commodity RECONCILIATION RULES are NOT built and are
  blocked.** Layer A (absorb + display) is what shipped. The rules — which
  discrepancies matter, which source is authoritative per field, ranked by dollar
  impact — need the audit-method capture from Kelsey (availability ends 8/8) as
  their requirements document. **Additional finding that changes this item's
  shape:** the tracker carries no figures at all (ADR-0080 D7), so "reconcile the
  tracker against Vision" is not a thing that can be specified from this document
  alone; the rules will need whichever document actually holds the commodity
  figures. Ask her which one that is. Do not invent thresholds in the meantime.

### Architecture decision required BEFORE November 2026

- **AK-5 (C-43) — the shared-item enumeration has no successor.** `GET /me/drive/sharedWithMe`
  is deprecated, **already degraded in production** (the 1-item response is the
  degradation), and stops returning data in **November 2026** — Microsoft published
  a month, not a day, so our `2026-11-01` is a conservative inference and is now
  labelled as one in code and on the health page. The whole "owners share, Vision
  reads in place" model rests on it. Findings that narrow the options:
  - `/me/insights/shared` (10 items, correctly scoped, carries `sharedBy`) is
    deprecated **on the same date**, requires `Sites.Read.All`, and can be disabled
    tenant-wide _or per-user_ via ItemInsights settings — returning an empty 200
    with no error. Not a successor.
  - `SharedWithUsersOWSUser:"docs-dr3@svdp.us"` — the documented SharePoint
    "shared with this person" managed property — **was tested against this tenant
    and returned total = 0** (it indexes only "Specific people" shares; ours are
    link shares). Not a usable narrowing. Recorded so nobody re-derives it.
  - `POST /search/query` works and is now wired as the reachability probe, but it
    answers "what can this identity READ" (11,442 items tenant-wide) rather than
    "what was shared with it". Adopting it as the enumeration would widen Vision's
    intake to case-management and HR material — a security delta, not just a
    functional one.

  ADR-0080 ships the transport and the scope discipline; **it does not decide
  this.** Owner: Bill + Claude Code, needs a decision well before November.

### Code follow-ups (accepted residuals, not bugs)

- **AK-6 — `distinctProcessors` now exists twice.** The canonical implementation is
  `src/lib/bonus/processor-count.ts`; `src/lib/bonus/daily-report.ts` retains a
  private twin, deliberately untouched this session to keep the bonus daily report
  byte-identical. Collapse the twin onto the module the next time that file is
  legitimately opened. The module header says so in place.
- **AK-7 — `CorClient.tsx` label is now inaccurate.** It reads "Pre-fill from
  month-end close …: employees …, processors …", but the processors figure is no
  longer close-derived (ADR-0076 follow-up). The _number_ renders correctly (`??`,
  so a real `0` shows as `0` and only a genuine null shows `—`); only the sentence
  is stale. Copy fix, not a correctness fix.
- **AK-8 — DONE (2026-08-07).** Terex cost `$0.00` → "not recorded" shipped as
  **ADR-0077 Amendment 3** (not Amendment 2 — that number was already taken by the
  independent-audit observations). Landed after the ADR-0079 stream merged, on a
  rebase, in its own commit. Original note retained for the record: ADR-0077 fixed the identical bug for downtime and explicitly left the
  cost residual, because cost is genuinely partly populated (7 of 68 events) and is
  therefore the weaker case. **Corrected file target:** it lives in
  `src/lib/equipment/throughput.ts` plus `EquipmentClient` / `OpsOverviewPanel` /
  `throughput.test.ts` — **not** `terex-ledger.ts` as the originating handoff
  stated (verified by reading the code). Those exact files were rewritten on a
  parallel branch (PR #206), so this lands afterwards, on a rebase, as **ADR-0077
  Amendment 2** in its own commit. Widen `totalCostCents` to `number | null`,
  update `costUsd` consumers, and keep a real `$0` distinct from an absent one.

## 0.AI — 2026-08-07 Terex daily throughput (ADR-0079) — follow-up

- **F-2 — the amendment workflow is bonus-specific and could not be reused; equipment
  prior-day edits are REFUSED until it is generalized.**

  ADR-0079 D4 needed prior-day Terex corrections to route through "the existing
  bonus amendment workflow". They could not, and the blocker is structural rather
  than cosmetic. What was found:
  - **`resolveAmendmentApprover` (`src/lib/bonus/amendment-approvers.ts`) throws
    `AmendmentWorkflowForbiddenError` for any requester who is not a bonus payroll
    signer**, because it sources the approver from `bonus_signature_chains` — the
    payroll PDF dual-signature roster. A Woodland equipment manager is not
    necessarily one. This alone is disqualifying: reuse would hand _the exact
    audience the feature is for_ a 403 they could do nothing about.
  - `bonus_amendment_requests` carries two `NOT NULL` FKs to bonus-specific tables
    (`bonus_pay_periods`, `bonus_employees`, both `ON DELETE RESTRICT`) and has
    **no** polymorphic targeting — no `subject_type`, no generic `row_id`.
  - `applyApprovalInTx` writes `tx.bonusDailyEntry` literally, with no dispatch
    point, strategy or writer interface.
  - Four DB-level CHECK constraints (including `char_length(justification) >= 20`)
    live only in raw SQL, invisible in `schema.prisma`.

  **The handoff's premise that this pattern already had two or three consumers is
  false — there is exactly one.** `shouldRequireAmendment` has a single non-test
  importer (`src/lib/bonus/daily-entry.ts`). `processed_units_daily`, the presumed
  second, uses a _lock_ rather than a four-eyes gate ("That day is already closed
  and locked — ask Bill to run the amendment path"). The ~40 files mentioning
  "amendment" are overwhelmingly ADR-revision naming ("ADR-0077 Amendment 1"), and
  that collision is almost certainly what produced the false premise. **Worth
  re-checking before any future work assumes a house pattern exists here.**

  **Current behaviour (shipped):** same-day entry/edit is free and audited; a
  prior-day change returns `409 requires_amendment` with the target date, today,
  the on-record values and the proposed values, and the UI tells the manager to
  send the date and corrected numbers to the office. Nothing is written. No
  parallel amendment system was forked.

  **Smallest generalization proposed** (roughly in dependency order; ~1 focused PR):
  1. **Lift `shouldRequireAmendment` into a domain-neutral module.** It is already
     a pure, DB-free function whose only bonus leaks are the literal `'draft'`
     state check, a `{ mattress_count, note }`-shaped `oldValue`, and its location.
     Parameterize the value shape and replace `periodState !== 'draft'` with an
     `isLocked: boolean`. ~15 lines.
  2. **Add a nullable `subject_type` discriminator + generic target columns to
     `bonus_amendment_requests`**, and relax the two bonus FKs to nullable _for
     non-bonus subjects only_ (a CHECK enforcing "bonus rows still carry both").
     The repo's own `AuditLog` (`table_name` + `row_id`) is the in-house
     polymorphic precedent. This is the only schema change and the only risk to
     the live payroll path — it must not weaken bonus-row integrity.
  3. **Introduce an approver-source interface** so equipment can resolve an
     approver from something other than `bonus_signature_chains`. This is the
     genuinely new design work: _who_ countersigns an equipment correction is a
     product question for Bill, not a code question.
  4. **Add a writer interface at `applyApprovalInTx`** so approval dispatches to
     the target table instead of naming `bonusDailyEntry`.
  5. Generalize `RequestEditBatchModal` (note: `RequestEditModal` singular does not
     exist; the batch modal superseded it) — its structure and a11y are reusable,
     its props and hardcoded `/api/bonus/amendments` endpoint are not.

  **Blocked on a product decision at step 3.** Not urgent: the refusal is honest,
  visible, and routes to a human who can act. Revisit when a second non-bonus
  surface needs prior-day approval, so the generalization is driven by two real
  consumers rather than one plus a guess.

- **F-4 — production carries a STALE `_prisma_migrations` row named
  `20260830_adr0078_equipment_daily_throughput`. It is ADR-0079's work, not
  ADR-0078's. Harmless; do not "fix" it by deleting the table.**

  This ADR shipped as 0078 and was merged + deployed before a concurrency ruling
  reassigned 0078 to the parallel iPad-reliability stream. The ADR, migration
  directory and all ~30 in-source citations were renumbered to **0079** and the
  migration directory re-prefixed to `20260831_` so it sorts after the
  reliability stream's `20260830_`. Production had already applied the old name.

  **The renamed migration therefore re-applies once as a clean no-op** — every
  statement is `CREATE TABLE / CREATE INDEX ... IF NOT EXISTS`. Verified on an
  ephemeral PG16 by reproducing prod's exact state (old name applied), renaming,
  and re-running `prisma migrate deploy`: exit 0, table and all four indexes
  intact, `migrate status` reports "Database schema is up to date!". Prod ends
  with **two** applied rows for one table, which Prisma tolerates.

  **Two warnings for anyone reading prod's migration ledger:**
  1. The `20260830_adr0078_…_equipment_daily_throughput` row does **not** belong
     to ADR-0078 (iPad reliability). The prefix collision is historical, not
     semantic. The reliability stream's own
     `20260830_adr0078_ipad_reliability_idempotency` is a different directory and
     does not conflict.
  2. Deleting the stale row is optional cosmetic tidying and is **not** required.
     Deleting the _table_ would destroy manager-entered production data.

- **F-3 — the derived floor number is retained but has no reconciliation rule.**
  ADR-0079 D5 keeps `derivedFloorUnits` and `legacyDerivedUnitsPerRunHour`
  computable so an entered-vs-derived cross-check is buildable (a manager entering
  40 units on a day the floor stripped 400 is either a light day or a typo).
  **Deliberately no rule in v1** — that is reconciliation-layer work and is blocked
  on Kelsey's method. The inputs are in place; only the rule is missing.

## 0.AG — 2026-08-05 Processor headcount (ADR-0076) — follow-up

- **F-1 — the COR month-end headcount pre-fill renders `—` and now has an easy fix.**
  `src/lib/cor/prefill.ts` reads `processed_units_daily.employees_count` /
  `processors_count`, which are NULL on all 987 prod rows (never written by any of
  their four write paths). ADR-0076's `distinctProcessors` helper computes the real
  figure from the payroll source in ~21 ms. Small change + tests when the COR
  surface next gets touched; deliberately not bundled with ADR-0076 to keep that
  change email-only.

## 0.AF — 2026-08-04 ADR-0075: a name collision becomes a fork, not a wall

Shipped today. Additive schema (`merged_into_id` + `merged_by` + `merged_at`), a
second resolve mode, collision suggestions, and an admin merge tool. No invoice,
amount or approval is touched by any of it. **Two operator actions, both of which
need a human to confirm a physical fact — neither was performed by the session
that shipped this.**

### Operator actions

- **O-10 — Bill merges the three Woodland Terex rows. — DONE (2026-08-06, ADR-0077 D1).**
  Executed by Claude Code at Bill's written instruction (handoff PR #197), through
  `mergeEquipment` — the same audited transaction the admin Merge button drives —
  under `actor_label: system:terex-canonical-merge`, with `actor_user_id` and
  `merged_by` left NULL rather than borrowing a person's id.
  **The direction below is WRONG and was corrected.** The survivor is `7e35a4aa`
  (`Terex`), NOT `bee54def`: a merged-away row keeps its `display_name`, so
  merging into `bee54def` would have left the survivor permanently called `Terex
  Machine` with the wanted name frozen on a dead row that `(site_id,
  display_name)` uniqueness forbids reusing. `7e35a4aa` also already held 2 of
  the 4 links and 2 of the 4 resolved requests.
  **Verified:** one active unmerged row (`7e35a4aa`, category `terex`); both
  losers `is_active=false` + `merged_into_id=7e35a4aa`; 4 of 4 links and 4 of 4
  resolved requests on the survivor; spend **202,492 cents before and after**
  (`COALESCE(confirmed_amount_cents, amount_cents)`); three audit rows.
  **Unblocks** the case-insensitive-unique-index ADR — no violating group remains.

  _Original text, retained for the record:_ Production carries
  **three records for one machine**, each cited by a different approved invoice:
  `7e35a4aa` (`Terex`), `bee54def` (`Terex Machine`), `1125fb30` (`Terex
machine`). The intended merge is **`7e35a4aa` and `1125fb30` INTO `bee54def`**
  — but **a human must confirm they are the same physical machine first.**
  `Terex` in particular is a bare name that could plausibly be a second unit;
  canonical detection deliberately does NOT treat it as a match for the other two
  (ADR-0075 D3), so this is a judgement call, not a lookup.
  Use `/admin/equipment` → _Merge into…_ on each row to be merged away, pick the
  survivor, confirm. While there, **fix the survivor's category to `terex`** —
  all three were created as `vehicle`.
  **This BLOCKS any future case-insensitive-unique-index ADR.** That index cannot
  be built while a violating group exists, and migrations run in the deploy's
  init container — attempting it today would crash-loop the deploy, not fail a
  review (ADR-0075 D3).

- **O-11 — Bill resolves open request `a2ab144d` ("trailer 540010", Woodland). — DONE (verified 2026-08-06).**
  Already satisfied in production: the request is `resolved` against `3c063c8d`
  (`trailer 540010`, the row that already existed), `resolved_at 2026-08-06
17:15`. **No fourth duplicate was created** — the expected outcome below held,
  so the ADR-0075 suggestion path fired as designed.

  _Original text, retained for the record:_
  This is the acceptance click for the whole ADR. The asset **already exists** —
  `3c063c8d`, `trailer 540010`, active, Woodland — so the old code path would have
  hit the same wall that produced the Terex split and manufactured a fourth
  duplicate. Open `/admin/ap/equipment-requests`, choose _Add to the fleet_, and
  the existing row should surface as a suggestion: click **Use this one**.
  **Expected outcome: NO new equipment row.** The request stamps `resolved` against
  `3c063c8d` and the original invoice link repoints at it. If a new row appears
  instead, the suggestion path did not fire and that is a defect worth reporting.

### Accepted residuals (recorded, not actions)

- **Detection has a known blind spot.** `canonicalizeName` folds case and strips
  punctuation, so `Terex Machine` ≡ `terex machine`. It does NOT match `Terex`
  against `Terex 2` — those are plausibly different machines and conflating them
  automatically would silently rewrite what approved invoices name. The merge tool
  plus a human is the answer for that class; there is no plan to widen the matcher.
- **Merge is an admin escalation.** A site manager who spots a duplicate resolves
  correctly against the survivor (which they can do) but cannot merge the stray
  rows themselves — declaring two records to be one machine rewrites financial
  attribution and is not reversible from the UI. Intended trade.

## 0.AH — 2026-08-06/07 ADR-0077: one Terex, and the downtime that was never there

**STATUS: every operator action in this section is DONE (2026-08-07).** O-12
(classify + absorb + accept), O-13 (downtime capture), O-14 (rollout flip) all
executed at Bill's written instruction; an independent verification pass returned
CLEAN on all shipped scope. What remains below is residuals only.

_(O-numbers below are scoped to this section, as in 0.AF — the 2026-07 table further down reuses the same numerals.)_

### Operator actions

- **O-12 — classify + absorb + accept `TEREX.xlsx`. — DONE (2026-08-06).**
  Executed by Claude Code at Bill's written instruction ("you need to classify and
  accept everything"), through `confirmClassification` / `applyVersion` /
  `decideTerexBatch` under `actor_label: system:terex-absorption`, with
  `actor_user_id` NULL. Registered as `terex_maintenance_log` / **Woodland** —
  Bill's own words settled the site ("the terex machine operates exclusively at
  woodland").
  **Accepted: 80 rows, $77,067.94 repair / $4,025.36 credited**, matching
  ADR-0069 Am.2 to the cent and verified live after the write.
  **It tried to count itself three times.** Registering the source made all three
  applied revisions absorbable at once — 240 staged rows, $231,203.82, exactly
  3 × the real figure. Per revision the arithmetic was perfect; the ADR-0069 Am.2
  de-duplication is WITHIN a version and was never meant to cross revisions. The
  two superseded revisions were discarded through the audited decision path, and
  `computeTerexLedger` is now version-scoped (newest absorption wins) so the total
  does not depend on that tidying having happened. See ADR-0077 D9.

- **O-14 — flip `equipment_terex_ledger` live for Woodland. — DONE (2026-08-06).**
  Flipped through `flipRolloutSurface` (the one audited place a rollout state
  changes) under `actor_label: system:terex-ledger-flip`, with the acceptance
  figures as the criteria note. **Woodland `live`, Eugene `pilot`** — and Eugene's
  row STAYS: an unregistered surface resolves to admin-only via a caught
  exception, so deleting it would make a deliberate "no" indistinguishable from a
  lookup that quietly failed. Bill: "eugene has no use or need for this data at
  all." **The ledger is now visible to Bill, Morena and Janette at Woodland.**

- **O-13 — the downtime capture path. — DONE (2026-08-06).** Bill: "ok build the
  downtime capture path." **It was already built** (ADR-0044): `hours_down` on
  `equipment_events`, bounded + kind-restricted validation, audited in-transaction
  write, soft-void correction, API zod guard, and an entry form that reveals the
  hours input for downtime kinds. What was missing was REACH —
  `equipment_entry` was `pilot`, so no Woodland manager could see the form, which
  is why `hours_down` was NULL on all 68 rows (they came from the ADR-0048
  importer, not a person). **`equipment_entry` flipped live at Woodland**
  under `actor_label: system:terex-ledger-flip`. Eugene stays `pilot`.
  Design choice + rejected alternatives recorded in ADR-0077 D11.
  **Residual — CLOSED 2026-08-07:** `equipment_trend` was `pilot` at Woodland when
  this was written; Bill ordered the flip and it went `live` at **15:10 UTC**
  (audited, `system:claude-code`). Eugene stays `pilot` by design. Verified against
  `rollout_surfaces` 2026-08-08.

### Accepted residuals (recorded, not actions)

- **The Terex machine view SHIPPED, dark** (ADR-0077 D6/D7/D8) — the flip is
  O-14 above. Detail view at `/dashboard/[site]/equipment/[equipmentId]` under the
  ADR-0044 tile (not a parallel tile), gated on `admin OR
(can_resolve_equipment_requests AND site reach)` = exactly Bill, Morena and
  Janette. **No event↔invoice matching in v1** (all four invoices share one vendor
  inside six days; any heuristic would manufacture links) — revisit only when a
  real match need is observed, never speculatively.
- **The ledger identifies "the Terex machine" by proxy, not by declaration.**
  `category: 'terex'` is the ADR-0062 seed's category for SHEAR MACHINES —
  production carries `EQ24/EQ43/EQ74 — Shear Machine` at Woodland and `EQ65 —
Sheer Machine Shear Machine` at **Eugene**, none of them the machine. Because
  `doc_terex_maintenance_rows` is keyed by SITE and `equipment_events` by a
  free-text `equipment_code` with no FK, pointing the ledger at one of those rows
  would render the Terex's money under a shear machine's name. `isSiteTerexMachine`
  therefore also requires that the Terex invoices resolve to the row. That is
  evidence-based and self-correcting, but it is a proxy: **the real fix is a link
  from the absorbed rows (or `equipment_events`) to an equipment id.** Do that
  before a second Terex-class machine ever exists.
- **`can_resolve_equipment_requests` now grants TWO things.** It unlocks the
  equipment-request worklist AND the machine ledger, so granting it to a fourth
  person also shows them one machine's whole invoice history. Correct default
  (the person who decides what an asset IS should see what it has cost), but it
  is a second effect of ticking a box that used to have one.
- **`summary.totalCostCents` has the same shape of defect as downtime had, one
  notch weaker.** It sums to `0` and renders `$0.00` when no event carried a cost.
  Not widened to `number | null` in this pass because the column IS genuinely
  populated (7 of 68 Terex events), so `$0.00` is a much weaker claim than "0.0
  hrs" on a never-written column, and the change ripples into `costUsd` on the
  overview panel. Fix it when that panel is next opened.
- **`equipment_events` cost coverage is 7 of 68 rows.** The ADR-0048 import
  carried costs on a tenth of the history. Decide re-import vs retire when the
  ledger view is picked back up — it is NOT the AP cost ledger and must never be
  blended with it as the same money.
- **The rollout flag hides the PAGE, not the API** (audit D4). The ledger's GET
  route does not consult `equipment_terex_ledger`; the access gate
  (`requireEquipmentLedgerAccess` + `ledgerReaches`) bounds the audience
  independently. Intended: a rollout gate is a VISIBILITY ramp, never an
  authorisation boundary. Recorded in ADR-0077 Amendment 2 so nobody reaches for a
  flag when they need access control.
- **`linkedCents <= totalCents` is tautological until matching exists** (audit
  D2). v1 sets `linkedCents` to a literal 0. Kept deliberately — the guard should
  predate the feature it guards. Not evidence of a working matcher.
- **A merge audit row should carry the money, not just the counts** (audit D5).
  ADR-0075's merge audit records `repointed_links` / `repointed_equipment_requests`
  but not the cent total, so proving conservation meant re-deriving it from
  `ap_requests`. A future merge should stamp
  `COALESCE(confirmed_amount_cents, amount_cents)` into the audit `after` payload.
- **`equipment_trend` — DONE (2026-08-07 15:10 UTC), no longer a residual.**
  _(This entry was a mangled splice of the original residual and its closing note;
  rewritten 2026-08-08 against `rollout_surfaces`, which is the authority.)_
  It was written when entry and the ledger were live at Woodland but the trend
  CHART was not, so managers saw the entry form and the ledger link with no
  throughput graph. Bill ordered the flip; `equipment_trend` is **`live` at
  Woodland** (audited, `system:claude-code`) and **`pilot` at Eugene** by design.
  With ADR-0079 Am.1 and ADR-0081 both landed, that chart now carries the combined
  series — nineteen months of imported sheet-era history alongside whatever JT
  enters from here.
- **Shannon's AP second-approval emails disabled 2026-08-07** at Bill's
  instruction. She now receives **only** the Eugene daily production report.
  **Routing is unchanged** — requests still route to her, so anything assigned to
  her will age to escalation **silently**. If that becomes a problem the fix is a
  routing change, not re-enabling the mail.
- **The TEREX preview page targets `stagedRows[0].doc_source_version_id`.** With
  two staged versions live at once, the Confirm button acts on whichever sorts
  first. Harmless today (one staged version); a trap the day there are two.

---

## 0.AE — 2026-08-03 ADR-0074: the iPad's open portal-haul surface

Shipped tonight (CHANGELOG 2026-08-03 night). Additive and read-only; the check-in
flow and every write guard are untouched. Two hanging items and two accepted
residuals.

### Operator action

- **O-6 — ✅ DONE (2026-08-03 23:57 UTC).** Flipped to `live` for Woodland via the
  DB write path at Bill's explicit instruction (audit row `system:claude-code (Bill
instruction)`; criteria note carries the directive). **Woodland operators confirmed
  they can see everything** (2026-08-03 ~17:09 PT). Eugene deliberately left `pilot`
  (no MyMRC feed — empty state). Original item:** Bill flips `ipad_hauls` to `live` at `/admin/rollout`.** The surface is
  seeded **`pilot`** per ADR-0047 #3, so today only an admin sees it; an operator
  who reaches `/operator/<site>/hauls` gets the translated "not turned on yet"
  block with back and Log Out intact — honest, never a dead end, never a 404. Flip
  **Woodland** (Eugene has no MyMRC portal feed and will render an empty state
  either way). Do it after the deploy's migrate init container has run — the
  migration `20260826_adr0074_ipad_hauls_surface` is what creates the row to flip.
  Nothing else is required; there is no second step and no deploy.

### Decision waiting on Bill

- **Q-4 — should it have shipped `live` instead?** ADR-0047 #3 says new
  staff-visible surfaces are born `pilot`, and this is genuinely new exposure
  (7,280 previously invisible rows reaching the floor), so `pilot` was taken as the
  default with no deviation. But there IS precedent for the other reading: the
  **ADR-0065 migration deliberately seeded `ipad_queue` / `ipad_inbound` `live`**,
  on the grounds that born-pilot protects new exposure and must not take working
  functionality away — and Bill's directive here was explicit and unhedged
  ("operators must be able to see any pending haul or load"). Seeding `live` and
  citing the directive would have been defensible on that precedent. It was not
  done, because unlike ADR-0065 there is nothing working today that `pilot` takes
  away, and the flip costs one click. **Answered in effect 2026-08-03: Bill ordered the flip same-day** ("you turn it
  on and make it live now") — O-6 is done. The pilot-first default stands for future
  surfaces unless Bill says otherwise.

### Accepted residuals (recorded, not actions)

- **3,316 undated hauls are now VISIBLE, not FIXED.** They carry
  `Docking_Appointment_Date__c` as JSON `null` with the companion time field as the
  empty template — an upstream MyMRC gap first measured in ADR-0070 (`undated:2301`,
  since grown to 3,316). The new surface sorts them last and reaches them through an
  `Undated (N)` chip rather than hiding them, so operators will start asking about
  them. That is the correct outcome of making a gap legible; **closing it is an
  operational chase with MRC**, not a code change.
- **Eugene renders an honest empty state.** Zero mirror rows exist for that site
  because Rick's site has no portal feed at all (the same construction as ADR-0049's
  workbook finding). Nothing is broken; no special case was added.

---

## 0.AD — 2026-07-31 End-of-day state: what is live, and what is waiting on Bill

Eight builds shipped, deployed and verified live today (see CHANGELOG 2026-07-31).
Everything below is a DECISION or an OPERATIONAL action, not code.

### Decisions waiting on Bill

- **Q-1 — the processor-quota threshold (ADR-0071).** The feature ships **disabled**
  on purpose. At the seeded quota of 75, a dry run against the real week of
  2026-07-20 flags **13 of 18** Woodland processors — a roster, not an exception
  list. Lowering the quota alone does not fix it: 60 → 10 flagged, 50 → 8, and even
  at **40** four still flag. The sensitivity is as much the **2-miss threshold on a
  5-day week** as the quota. `/admin/processor-quota` is live and accurate now, so
  combinations can be tried against real weeks before any email is enabled. Both
  numbers are settings; neither needs a deploy.
- **Q-2 — the commodity-audit tracker: absorb it, or not?** It is NOT what the
  absorption handoff assumed. Reading the real file: banded layout, and its row-4
  columns are `Audited | Initials | Date | 2nd Audit | Initials | Date` repeating per
  commodity band. **No weight, no amount, no invoice number, no variance.** It records
  _who checked_, not the figures. Absorbing it as-is yields a queryable table of
  ticked boxes. There IS a legitimate feature in it — "did anyone audit METAL in
  March, and who" — but that is a compliance-records surface, not
  absorption-for-reconciliation, and it needs Bill's call before it is built.
  **2026-08-12 update:** the reconciliation inputs themselves are now CONFIRMED
  to live in the two sibling files (watched + sampled, handoff #259) — see §0.AZ
  and the finding doc's CONFIRMED section.
- **Q-3 — ADR-0073 shape** (see 0.AC, L-1).

### Operator actions

- **O-1 — nine submitted loads are holding 880 units out of the floor.** Since the
  2026-07-22 anchor, Woodland has 12 inbound loads: **9 `submitted` (880 units, pool
  split UNSET), 1 `arrived`, 1 `in_progress`, 1 `verified` (150 units)**. Only
  `verified` loads reach `onHand`, because verification is what sets the
  program/non-program split. **Verifying those nine is the single action that moves
  the floor today without waiting on anyone.** Includes Pablo's `3700cfef` (07-29,
  3 units) and Morena's `d792ed15` (07-28, `arrived`, no units) — both flagged at the
  start of the 07-30/31 session and still open.
- **O-2 — the three shared documents still need two clicks.** On
  `/admin/doc-ingest`: **Re-read this file** on each (their stored headers still read
  `["Woodland Trailer List 2025"]` etc., because a parse only happens on a new
  revision), then **Confirm** the class + site. Confirming the trailer list absorbs 96
  rows; confirming TEREX stages 80 maintenance events for review. Deliberately not
  done on Bill's behalf — `confirmClassification` writes `classified_by` and
  `doc_class_source='operator'`, and putting his name on a decision he did not make
  defeats the audit trail.
- **O-3 — the Woodland floor reads −4,243 and is NOT a Vision defect.** ~34 hauls
  dated 07-23→07-31 remain `Confirmed` in MRC's own portal carrying 0 units (units
  populate on delivery); at July's ~106 units/haul that is ≈3,600 units. Vision now
  watches the right list view and will pick them up within the hour once MRC marks
  them delivered. **Expect the freshness alarm to fire** (`high`, 24h cooldown, one
  fingerprint per site+feed) until then — that is the guard working, not a new fault.
  If it is still firing in a few days, the deliveries genuinely are not being recorded
  upstream, which is an operational chase.
  **UPDATE 2026-08-03 — measured again under the PR #196 falsification gate: still
  zero delivered.** Floor now **−6,287 program / −5,401 total** (stripped since anchor
  8,034 vs 150 verified inbound); ~60 hauls dated 07-22→08-10 still `Confirmed` at 0
  units; recoverable Delivered General units in the window = **0**, so the recovery
  script (`scripts/fix-woodland-inbound.sh`, landed today) correctly refused to write.
  Two consequences now in force: (1) the July Woodland COR is **mechanically blocked**
  (prefill AND finalize refuse on the stale delivered feed / negative ledger —
  CHANGELOG 2026-08-03), and (2) **when MRC finally marks the hauls delivered, the
  floor will NOT fully self-heal**: the hourly scrape only re-bridges a trailing
  10-day window and every frozen-window day has already slid out of it — run
  `scripts/fix-woodland-inbound.sh --dry-run` then `--apply` (gate-aware; use
  `--allow-partial` if MRC marks in batches) to bridge the older days. **This is now
  purely an operational chase with MRC: get the 07-22→07-31 deliveries marked.**
  **CORRECTION + PARTIAL RESOLUTION 2026-08-03 (afternoon) — the verdict above was
  WRONG; it was us, and the window is recovered.** MRC HAD marked the hauls delivered;
  Vision's mirror froze them at `Confirmed`/0 because details were fetched once per
  row, ever (see CHANGELOG 2026-08-03 later entry — `idsNeedingDetail` fix + proof
  H-134015). Recovery ran through the script's gates (5,022 ≥ 5,000, PASSED): 61 hauls
  flipped Delivered, +4,306 program units bridged, floor −6,287 → **−2,439 program /
  −1,553 total** as shown today (−1,981/−1,095 once the 08-04/08-06 deliveries' days
  arrive). **REMAINING OPEN: a ~1,900-unit reconciliation gap** (stripped 8,034 vs
  anchor+inbound ≈ 6,131) — candidates: further MRC marking lag (22 hauls still
  Confirmed dated 08-04+), the 2,319 undated-haul defect, stripped over-count. The
  COR stays blocked on the negative-ledger refusal; a fresh physical count is the
  clean reset if the July COR cannot wait for the gap to close. No MRC chase needed
  for the recovered window; the 08-04+ hauls will absorb automatically now that
  details refresh on the completed feed.
  **DIAGNOSED 2026-08-10 (ADR-0089) — MRC confirmed no delay; the gap is ours, and
  the mechanism is found. Candidate 1 is dead; the undated-haul candidate is the
  prime suspect and was mis-scoped as "historical."** Bill spoke to MRC directly
  (~10:26 PT): they HAVE haul data entered after 07-21 and report no issues or
  delays. Re-measured on prod the same morning:
  - **The mirror is NOT stale.** 7,334 rows, newest delivered dock date 2026-08-12,
    newest `first_seen_at` 2026-08-10 10:00 PT, detail coverage 7,333/7,334, hourly
    cron `ok` on all four feeds. Delivered hauls 07-22→08-12 = 93 hauls / 10,134
    program units, every weekday populated. The 07-21 cliff is gone and stayed gone.
  - **Candidate 1 (further MRC marking lag, "22 hauls Confirmed dated 08-04+") is
    FALSIFIED.** Only 16 Confirmed hauls remain mirror-wide; 12 are dated 08-10 or
    later (today/future, legitimately undelivered). Just four carry a past dock date.
    Twenty-two became four with no MRC chase, and MRC reports no backlog.
  - **Candidate 2 (the "2,319 undated-haul defect") is the prime suspect and is
    NOT historical.** 3,330 of 7,334 rows (45%) have a NULL `docking_appointment_date`;
    3,328 are Delivered carrying 206,684 program units, all skipped by the ADR-0059
    bridge. ADR-0059 and `inbound-bridge.ts` both assert every undated haul is
    "pre-anchor and inert" and that "the live/forward path is fully covered" —
    **false.** 35 undated Delivered hauls arrived 07-31→08-10 carrying \*\*639 program
    - 1,790 non-program units / 133,595 lb\*\* and never reached the floor ledger.
  - **Root cause:** the bridge keys the delivery day on `Docking_Appointment_Date__c`,
    a _scheduling_ field MyMRC leaves null for route collections that book no dock
    slot (verified in H-137017's raw payload). Every haul with a `Collection_Source__c`
    set is undated — 886/886. The real field, `Recycler_Reported_Delivery_Date__c`,
    is enumerated in our own `docs/mymrc-discovery-2026-07-22.md` and is requested
    nowhere in the codebase. `freshness.ts` keys on the same wrong column, so the
    COR inbound gate would report the feed fresh while 100% of collection-network
    intake went unbridged.
  - **BUILD LANDED 2026-08-10 evening (ADR-0089 D1–D3 + D4 tooling, branch
    `feat/adr-0089-delivery-date-rekey`).** Deploying it moves nothing by itself
    (all pre-deploy rows NULL → COALESCE falls back to the appointment date).
    **RECOVERY EXECUTED 2026-08-10 19:45–19:55 UTC (12:45–12:55 PT), at Bill's
    instruction ("merge the PR and run the recovery sequence"). All five steps
    ran and verified:**
    - Deploy: PR #223 squash-merged (`b3d552c`), migration `20260840` applied,
      app + scrape containers healthy on the new build.
    - Re-detail: cursor cleared (7,335 rows, audited), enrich swept 74 batches →
      **7,314/7,314 Delivered hauls now carry a recycler delivery date — ZERO
      dateless** (the only error is the known portal ghost `a2KUJ00000GXZ2b2AH`).
    - Delta report (read before the re-bridge): **35 hauls added (+639 program /
      +1,790 non-program — the ADR's exact prediction) + 30 hauls re-attributed
      (3,087 program units moved, max 9 days earlier than their appointment)**.
    - Re-bridge: falsification gate passed (11,437 recoverable ≥ 5,000);
      16 days → 2 inserted / 13 updated / 1 skippedGuarded (manager-owned day,
      precedence held) / 0 dateless; 15 audit rows in-transaction.
    - **Floor: −1,166 program / −505 non-program (−1,671 total) → +479 / +903
      (+1,382 total). The negative Woodland floor is GONE.** Freshness business
      day = 2026-08-10 on the COALESCE key. ~~The July COR negative-ledger block
      should now clear — re-run the COR flow to confirm.~~ **CONFIRMED CLEAR
      2026-08-10 ~13:20 PT** (read-only probe
      `scripts/one-off/2026-08-10-adr0089-july-cor-verify.ts`, driving the COR
      service's own gate + prefill functions against prod): GATE 1 inbound
      freshness PASS; **July EOM inventory computes to 512 units (151 program +
      361 non-program)**, anchored on the 07-22 physical count (2,483), running
      balance to 07-31 23:59:59 PT; GATE 2 non-negative ledger PASS. The July
      Woodland COR is mechanically unblocked — Bill can generate/file it from
      the app whenever ready.
    - Residuals: the ~1,900-unit O-3 gap is now largely explained + recovered;
      remaining candidate (stripped over-count) shrinks to the current +479
      floor arithmetic. Cosmetic: `fix-woodland-inbound.sh` emits two harmless
      `command not found` lines (backticks inside the floor_sql heredoc comment
      undergo command substitution — pre-existing, SQL unaffected).

    ~~OPERATOR SEQUENCE for the recovery (each step gates the next):~~
    1. Merge + deploy the branch (migration runs in the init container).
    2. On CHAD-HQ: `scripts/one-off/2026-08-10-adr0089-redetail-sweep.sh`
       (dry-run first, then `--apply`), then the enrich run it prints
       (~74 batched POSTs, a few minutes).
    3. `scripts/one-off/2026-08-10-adr0089-rekey-delta-report.sh` (read-only) —
       **Bill reads this**: it separates NEW days (collection network, was
       invisible) from RE-ATTRIBUTED days (units moving between floor days
       managers have seen — the Am.1 §3 decision).
    4. Only after the deltas are accepted:
       `scripts/fix-woodland-inbound.sh --dry-run` then `--apply` (gated,
       audited, precedence-guarded). Expect ≈ +639 program / +1,790 non-program
       post-anchor from the added hauls, plus the re-attribution movement the
       report shows.
    5. Then re-check the O-3 gap arithmetic and the July COR negative-ledger
       block (expected to clear or shrink to the stripped-over-count candidate).

  - ~~Still unproven: that MRC populates `Recycler_Reported_Delivery_Date__c`~~
    **PROVEN 2026-08-10 ~11:04 AM PT (ADR-0089 Am.1)** — read-only probe
    (`scripts/one-off/2026-08-10-adr0089-field-probe.mjs`, one-shot scrape
    container, 14 hauls / 5 classes, 14/14 fetched, 0 errors): populated on
    **12/12 Delivered** including all 7 undated collection-network hauls AND
    both pre-anchor rows (2023/2024 — D4 will recover real dates); null on both
    Confirmed controls (correct). Both fallback candidates
    (`Transporter_Reported_Delivery_Date__c`, `Actual_Pickup_Date__c`) are
    **null on all 14** — dead in practice. **NEW finding:** the appointment
    date disagrees with the true delivery date on 2 of 3 dated comparators (−6
    and −7 days), so D2's re-key also RE-ATTRIBUTES some already-bridged dated
    hauls to earlier days — re-attribution scope is an explicit build-session
    decision with a before/after per-day delta report (ADR-0089 Am.1 §3).
    Bonus: `Unit_Count_at_Unload__c` populated on all Delivered rows — natural
    F-3 cross-check input, request it in D1.
  - Remaining gap candidate after this lands: stripped over-count. The COR stays
    blocked on the negative-ledger refusal; billing exposure is in the safe direction
    (unbridged inbound understates receipts, so MRC was not overbilled).

- **O-4 — load H-135881 was corrected by hand.** 40 → 95 units, audited, at Bill's
  instruction. Two caveats on the record: nothing in the DB links that load to the
  identifier "H-135881" (no BOL, DR3 or haul id — matched as the only Woodland load
  that day with 40 units), and it is now the only one of nine `b2b_haul` rows where
  `total_units` ≠ Σ `load_stacks` (4 × 10 = 40). The stacks were left intact
  deliberately — they record what was actually mis-keyed. It changes no inventory
  figure today because its pool split is still NULL.
- **O-5 (added 2026-08-03) — processed program/non-program misclassification: 07-29
  corrected (Rick), FOUR sibling days suspect, and a daily guard is wanted.**
  Rick corrected 07-29 in the MRC portal (1,249 all-program → 826 program + 423
  non-program — only 826 program were on the floor); absorbed into Vision same day
  (re-detail M-183347 + processed bridge, audited; billable program −423, nothing had
  been invoiced). THREE follow-ups:
  1. **RICK/OFFICE: 07-27 and 07-28 remain to check** (07-30 → 808/352 and 07-31 →
     1,063/95 corrected + absorbed 2026-08-03 evening; 870 units reclassified total).
     NOTE the non-program pool is at +16 — further reclassification drives it negative
     unless the INBOUND split is also revisited (MRC hauls are recorded 100% program).
     And reclassification is pool-neutral: the −1,525 TOTAL floor needs real inbound
     or a physical count, never a reclass.
     The running program pool crosses zero on 07-27 and deepens every stripping day —
     those days' all-program entries could not have been satisfied by recorded program
     stock. Correct in the MRC portal; Vision absorbs via re-detail + bridge (ask a
     session, or wait for the Half-B processed re-detail fix).
  2. **Rick's standing ask — daily tracking to prevent MRC overcharging.** The Half-B
     negative-pool alert (PR #196 §3.3) is the vehicle: stripping more program than the
     pool holds fires same-day. Treat Rick's 07-29 case as the acceptance fixture.
  3. **Processed/outbound mirrors still have the frozen-detail defect** (proven live on
     M-183347) — the 2026-08-03 hauls fix does not cover Materials edits (no status
     transition to key on). Needs a design decision (e.g., re-detail a trailing-N-day
     window each tick). Half-B scope.

## 0.AC — 2026-07-31 Manager load corrections (ADR-0073, proposed) — design landed, nothing built

Triggered by load **H-135881** (Woodland, arrived 2026-07-31 09:46 PT), keyed as 40
units, correct figure 95. Corrected by a **direct DB `UPDATE` + hand-written audit row**
at 11:35 PT — the DBA-shaped tool this ADR exists to retire. ADR-0073 is written and
**proposed only**; no schema, no route, no UI. Research findings that change other work
are broken out below because they are not all about corrections.

- **L-1 — DECISION (Bill): approve the ADR-0073 shape before anything is built.**
  Recommendation is a **tiered, approval-gated restatement of the load row** modelled on
  ADR-0072, with an append-only `inbound_load_corrections` record — **not** an ADR-0032
  style additive adjustment layer (that would give `onHand` a second sum, the exact
  divergence class ADR-0037 D6 was written to kill) and **not** a time-boxed edit (time is
  a proxy for the wrong thing; the real gate is what has been derived downstream).
- **L-2 — HIGHEST VALUE, and it is not the per-load route.** `upsertBulkInboundDay`
  (`bulk-inbound.ts:189`) and `confirmFloorInboundDay` (`floor-inbound.ts:193`) already
  rewrite `total_units` / `program_unit_count` / `non_program_unit_count` on a **verified**
  row for an **arbitrary past day** — no date window, no anchor check, no COR check, no
  lock. `mymrc/inbound-bridge.ts:237-244` absolute-SETs verified rows too. **Managers can
  already rewrite inventory history with less friction than ADR-0072 requires to change one
  physical count.** Whatever classifier ADR-0073 defines must land on these paths FIRST, or
  the new guarded door just adds friction to the safer of the two.
- **L-3 — BLOCKING for the "never restate what was sent to MRC" constraint: nothing
  records what was sent.** The MRC Monthly Invoice CSV (Article 10.4,
  `src/app/api/exports/mrc/route.ts`) reads `total_units` + `weight_lbs` **live on every
  GET** — `force-dynamic`, no snapshot, no version, no record of prior downloads. Re-pulling
  last month after any correction silently yields a different file than the one MRC has.
  Needs an `mrc_export_pulls` ledger (window + `content_sha256` + who + when) before that
  constraint is enforceable at all. Same exposure on `exports/svdp/route.ts`.
- **L-4 — DEFECT (live, unfixed): `2026-07-29` at Woodland holds BOTH inbound grains.**
  One `ipad_floor` **verified** aggregate (150 units) plus two `b2b_haul` **submitted**
  per-load rows (106 units). The ADR-0060 D5 double-count guard only refuses when per-load
  rows are **`verified`** (`floor-inbound.ts:146-152`), so it does not fire. **Verifying
  those two loads double-counts 106 units into `onHand`.** Nine `b2b_haul` loads sit
  unverified; none has ever reached `verified`. Decide the day's owner before anyone works
  the verify queue.
  **CLOSED 2026-10-08 (ADR-0142):** Bill decided the owner: the aggregate. `verifyLoad`
  refuses a per-load verify on any Pacific day holding a verified aggregate (typed 409
  `aggregate_day_exists`, checked under the site promotion lock). Open residuals:
  - **Bridge D5 check is pre-transaction.** `inbound-bridge.ts` preloads verified per-load
    days before its per-day transactions; a verify committing inside that window, on a
    day with no aggregate yet, would still double-count. Dock verify has no UI today. Fix
    = re-check inside the bridge's locked per-day transaction.
  - **Export month window is UTC** (`monthRange`): a dock-only day's evening loads can land
    in the next month's file.
  - **Freight leg goes silently empty on aggregate days (Bill's call, ADR-0142 D3).**
    `transport_charged` is written only at verify (from `sources.is_trans_charge`), by the
    EOD add-line, or by the manual EOD checkbox. Dock loads on aggregate days can no longer
    be verified, so once the classifier is populated those trucks get **no freight leg**
    and nothing errors. Today that is all 374 Woodland dock loads. Options: stamp at
    submit, bill freight from the MyMRC haul, or keep the manual checkbox.
  - **Three dock loads match no delivered haul**, for Bill to decide (not touched):
    `fce4fbc5` and `2b60d7ba` (no haul ID), `3b9e6968` (points at an MRC-Rejected haul).
- **L-5 — DEFECT (data): H-135881's header and its evidence disagree.** `total_units = 95`
  but `load_stacks` still sum to **40** (four multiplier stacks of 10, 17:46:29–17:46:39Z).
  Every other `b2b_haul` row in prod satisfies `total_units == Σ stacks`. Also
  `program_unit_count` / `non_program_unit_count` are still NULL (status `submitted`), so
  **`onHand` is unaffected today** — the divergence bites at verify, where
  `assertProgramSplit` will hold the split to 95. ADR-0073 proposes recording this as
  `stacks_sum_at_correction` rather than rewriting the stacks; stacks are the operator's
  timestamped evidence and are never mutated.
- **L-6 — The amendment path `processed_units_daily` refuses into DOES NOT EXIST.**
  `processed-units.ts:178` throws _"corrections follow the amendment path, not in-place
  edits"_. There is no such route. Related: `BonusReportingAdjustment` (ADR-0032) has **no
  write API** — all five prod rows were inserted by hand. ADR-0073 deliberately does **not**
  extend to production rows (it would become a fourth writer against the
  `source` + `closed_at` precedence rule in `mymrc/processed-bridge.ts:140-143`); finishing
  the declared amendment path is separate work and needs its own ADR.
- **L-7 — Correcting a load inside a finalized COR month bricks that certificate's PDF.**
  `cor_certificates.inventory_units` is snapshotted, so a signed Exhibit 5 never silently
  changes — but `assertCorInventoryReconciles` gates `generateCorPdf` (`cor/pdf.ts:112`) and
  **409s on drift**. Result: an immutable, correct-when-signed certificate that can no
  longer render its own PDF. Recovery is `supersedeCor` → new draft → re-enter FT/PT →
  re-finalize. Must be a named Tier 2 consequence, never a surprise.
- **L-8 — Confirmed NOT a hazard (recorded so nobody re-litigates it): no invoice amount
  can change from an inbound unit-count edit.** Invoice lines derive from
  `processed_units_daily.stripped_program` and consumer drop-offs; the one invoice query
  touching `inboundLoad` (freight/fuel, `generation-inputs.ts:269-288`) has an exhaustive
  `select` with **no unit or weight column** — freight is a per-haul lane rate, fuel is
  priced off `source.canonical_mileage`. Per `audit/comparators/c4-billing.ts:3`, _"the
  billing basis is PROCESSED program units, not inbound."_ The edit CAN flip the ADR-0039
  trust gate (C1/C5 findings `blocksBilling`), changing **whether** an invoice may be
  approved — never the amount.
- **L-9 — `inbound_loads` is the only loads/inventory model with no lock.** `ConsumerDropoff`,
  `OutboundMaterial`, `LandfilledUnit`, `CollectionEvent` all carry `locked_at`;
  `ProcessedUnitsDaily` carries `closed_at`. Inbound carries neither, and there is no closed
  period or billed-window immutability anywhere on it. ADR-0073 adds `locked_at` as a column
  and a guard **with no automatic setter** — which leaves an open policy question: what
  locks an inbound load, and when? Proposed default is month close; needs Bill's call.

---

## 0.AA — 2026-07-29 Document ingestion foundation (ADR-0067) — operator actions

Shipped on `feat/doc-ingestion-foundation`: the ADR, the additive schema, and the
`/admin/doc-ingest/connect` surface. Nothing ingests yet, and nothing can until these
are done. See ADR-0067 + CHANGELOG 2026-07-29.

- **C-31 — OPERATOR: provision `~/.dr3-vision-secrets/doc-ingest.env` on svdp-dev**
  | O-14 | ❌ **WITHDRAWN 2026-07-29 — misdiagnosis. See ADR-0067 Amendment 2.** This claimed Entra's `appRoleAssignmentRequired` blocked `docs-dr3@svdp.us`. **False.** Live logs show `entra_signin_denied / email=docs-dr3@svdp.us / reason=unknown` — Microsoft authenticated it fine and **VISION's** SSO gate refused it, because `docs-dr3` has no `users` row (and must never have one). The operator was signing into **Vision** as the service account instead of into the **separate** Microsoft consent prompt that the Connect button opens. Root cause of the bad diagnosis: the error string was grepped with `--include=*.ts --include=*.tsx`, but it lives in `src/i18n/locales/en/operator.json`; the empty result was misread as "not our string". **Correct sequence: sign into Vision as `bill.barnard@svdp.us` FIRST, then click Connect, then sign in as `docs-dr3` at the Microsoft prompt.** The Entra group change is unnecessary and should be reverted (the runbook script removes it conditionally). |
  | C-31 | ✅ **RESOLVED 2026-07-29 — no secret needed; the requirement was removed, not satisfied.** This originally asked Bill to create `~/.dr3-vision-secrets/doc-ingest.env` with `DOC_INGEST_TOKEN_KEY`. He declined, correctly: the repo rule is no `.env` for credential material, and a second secret bought nothing. The doc-ingest AES key is now DERIVED (scrypt + a doc-ingest-specific salt, giving domain separation) from `MYMRC_CRED_KEY`, already mounted per ADR-0057. The `doc-ingest.env` compose mount and the `.env.example` entry are deleted. **Remaining operator action is now only Bill's one-time sign-in at `/admin/doc-ingest/connect` as `docs-dr3@svdp.us`.** Rotation note: rotating `MYMRC_CRED_KEY` costs one re-click of Connect (a refresh token is re-obtainable), not data loss. |
  `/admin/doc-ingest/connect` returns a loud 503 (by design — ADR-0067 D6; it never
  silently no-ops). The compose mount is already wired `required: false`, so the app
  boots fine without it.

- **C-32 — OPERATOR (Bill, one time, in a browser): click Connect and sign in as
  `docs-dr3@svdp.us` — NOT as yourself.** Signing in as yourself would succeed and
  would connect your personal OneDrive instead of the service account's shares. The
  server-side `/me` assertion refuses it, but the refusal costs a round trip and the
  point is not to need it. Requires C-31 first.
- **C-33 — Nothing in ADR-0067 has run against the LIVE tenant.** The migration is
  validated against live prod (rolled back) and the flow against stubbed Entra/Graph
  responses; CI has no tenant. The real authorize redirect, token response body, `/me`,
  and `/me/drive` are unproven until C-32 happens. Expect first-contact surprises there
  and nowhere else.
- **C-34 — RUNBOOK: add the 2028-05-05 expiry of the shared `DR3-Vision Production`
  client secret to the secret-rotation runbook,** with the coupling stated: it is the
  SAME secret AP mailbox polling uses, so a silent expiry stops AP mail **and** document
  ingestion simultaneously and will present as two unrelated outages. Surfaced on the
  connect page, but a page nobody is looking at is not a reminder.
- **C-35 — DECISION (Bill): who may share files to `docs-dr3@svdp.us`, and is there a
  naming/foldering convention?** The classifier (next phase) has to guess document type
  and site from what it finds. A convention would make that deterministic; without one it
  is inference. Not blocking the foundation.

## 0.AB — 2026-07-29 Document ingestion PIPELINE (ADR-0067 §3.2 D4–D8 / §3.4)

Shipped on `feat/doc-ingestion-pipeline`: discovery + folder traversal, change
subscriptions, the delta sweep, the classifier, the D7 guardrail, and the three §3.4
surfaces. See ADR-0067 (Pipeline addendum) + CHANGELOG 2026-07-29.

C-35 above is now **load-bearing rather than nice-to-have**: the classifier is live, and a
naming/foldering convention is the difference between deterministic classification and
inference that Bill has to confirm one document at a time.

- **C-43 — ⚠ SUNSET (2026-11-01): `GET /me/drive/sharedWithMe` is DEPRECATED and there is
  NO documented replacement.** Microsoft deprecated it (and `/me/insights/shared`) in
  November 2025; per learn.microsoft.com both "operate in a degraded state until November
  2026, after which [they] stop returning data". Microsoft's own Q&A thread on the
  deprecation ends with "I am not aware of any publicly documented one-to-one
  replacement", pointing only vaguely at the Microsoft Search API. **This API IS
  discovery** — the whole D1 premise (owners share, Vision reads in place) rests on it, so
  when it stops, shared-document discovery stops with it. Mitigations shipped: discovery
  goes through the `SharedItemSource` seam (`src/lib/doc-ingest/discovery.ts`) so the
  enumeration is one implementation swap, `/admin/doc-ingest/health` renders a live
  countdown, and `SHARED_WITH_ME_SUNSET` is a single constant. A speculative Search-API
  implementation was deliberately NOT shipped — it cannot be verified against the live
  tenant today, and an unverified fallback returning a DIFFERENT set of sources is worse
  than a loud countdown. **Needs a real replacement built and verified before 2026-11-01.**
- **C-44 — ✅ CLOSED 2026-07-29, NOT decided: the premise was FALSE.** This item asked Bill to
  choose between push latency and a tenant-wide `Files.ReadWrite.All` write grant. **There
  was never a choice to make, and the recommendation to consider the grant was itself the
  defect.** Microsoft's
  [create-subscription permissions table](https://learn.microsoft.com/en-us/graph/api/subscription-post-subscriptions)
  lists, for `driveItem` on OneDrive for Business, delegated **`Files.Read.All`** — with no
  higher-privileged alternative — and states: _"Due to security restrictions, Microsoft
  Graph subscriptions don't support write access permissions when only read access
  permissions are needed."_ We already hold exactly that. `GET /subscriptions` returns 200,
  so the token is accepted. The real blocker is the **resource**: on OneDrive for Business a
  subscription may target only a **drive root**, never an individual file, and the service
  account reaches these documents through **item-level** shares — so it has no permission on
  any drive root and there is no legal subscription target at any permission level. Push is
  unavailable for individually-shared files as a property of Graph; the delta sweep is the
  mechanism, not a fallback; D4 holds by construction. It went unnoticed for a week because
  the scope-detection regex could never match its own error, so the wrong explanation was
  never actually rendered. Corrected in `SUBSCRIPTION_SCOPE_NOTE`, ADR-0067 Amendment 4 §D.
- **C-47 — DECISION (Bill): does doc-ingest need `Sites.Read.All`?** Measured on the live
  tenant 2026-07-29: `docs-dr3@svdp.us` can enumerate **11,403 driveItems across 42
  SharePoint sites**, including `NSStaff` (Night Shelter Staff — case-management files,
  client rosters, intake packets), `HSSSitesStaff`, `HSSSitesManagers`. That is org-wide
  site membership, not a share, and it is materially broader than ADR-0067 §5.1's "no
  tenant-wide access" claim. **Not a bug and nothing exploits it** — discovery reads
  `sharedWithMe` and (soon) explicitly-registered URLs only. But it is the reason Graph
  search must never become a discovery source: it would pull the whole tenant, PII included,
  into a mattress-recycling document pipeline. Worth an explicit decision on whether
  `Files.Read.All` alone suffices, rather than leaving the wider grant as a default.

  **⚠ AMENDED 2026-07-29 — do not act on this item before running the test below.** The
  premise above (that the 42-site reach comes from the `Sites.Read.All` grant) is **[I]
  inferred and UNPROVEN**. Delegated `Files.Read.All` is documented as _"Read all files that
  user can access"_, and delegated scopes are bounded by the account's own effective
  SharePoint rights — so the reach may be a property of `docs-dr3`'s **org-wide site
  membership**, in which case revoking the scope would remove our ability to subscribe to a
  SharePoint list (ADR-0067 Amendment 6 §B) while reducing the file blast radius by roughly
  nothing, and the real lever is group membership.
  **The falsifiable test:** obtain a delegated token for `docs-dr3` requesting only
  `Files.Read.All offline_access openid profile User.Read` — omitting `Sites.Read.All` — and
  re-run the same site/driveItem enumeration. ~11,403 ⇒ premise wrong, retarget the item at
  group membership. ~0 ⇒ premise right, decide the scope.
  **⚠ RISK, operator decision required:** the cheap way to get that token is a
  `refresh_token` grant with a narrowed `scope`. Microsoft rotates refresh tokens on
  redemption, so a probe that discards the returned token **may invalidate the stored
  credential and force Bill to re-run the Connect sign-in**. That is a production-auth risk
  for an item nothing is currently blocked on, so it has NOT been run unilaterally. Either
  accept the re-auth risk deliberately, or run the enumeration from a separately consented
  test app.

- **C-48 — the `/shares` route runs on UNDOCUMENTED permission (extends C-43).** **[D]** The
  permission table at https://learn.microsoft.com/en-us/graph/api/shares-get lists delegated
  `Files.ReadWrite`, `Files.ReadWrite.All`, `Sites.ReadWrite.All` for `GET /shares/{id}` and
  does **not** list `Files.Read.All`. **[M]** It nonetheless returns 200 for us on
  `Files.Read.All` (measured 2026-07-29). The measurement is believed over the table — these
  tables lag — but the consequence stands: **both discovery routes are on borrowed time from
  different clocks.** `sharedWithMe` has a dated deprecation (~2026-11); `/shares` has an
  undated dependency on undocumented behaviour. Neither is a reason to stop using them today;
  together they are the strongest argument for moving primary discovery to a SharePoint
  library (ADR-0067 Amendment 6 §E) rather than deferring it until November.
- **C-49 — discovery under-reports RIGHT NOW, and nothing detects it.** **[M]**
  `sharedWithMe` returns 1 item while ≥2 documents are genuinely granted to `docs-dr3` (a
  Graph search surfaced `DR3 Machine List (2).xlsx`, an Outlook-attachment share that appears
  in no enumeration route). **No surface compares "reachable" against "watched"**, so the
  under-reporting is invisible — the same silent-staleness shape as ADR-0057 D9, in the one
  layer of this pipeline that does not guard against it. This **outranks the C-43 sunset**,
  which is at least loud and dated. Two responses, in order: (1) move primary discovery to a
  SharePoint library, where `delta` is the only enumeration Microsoft guarantees is complete;
  (2) interim, a coverage-divergence anomaly cross-checking an independent route
  (`/me/insights/shared` is documented to include _"documents that are attached as files and
  sent to the user"_ — exactly the gap that lost the Machine List). Per ADR-0067 Amendment 3
  §D4 such a cross-check may only ever ADD suspicion, never remove a source, and must never
  become the enumeration itself.
- **C-45 — UNVERIFIED against the live tenant (extends C-33 to the pipeline).** Everything
  in this phase is tested against stubbed Graph responses and a real-OOXML fixture; CI has
  no tenant and Bill has not yet completed the one-time sign-in (C-32). Specifically
  unproven: the real `sharedWithMe` payload shape (including whether `remoteItem` carries
  `shared.owner` for these shares), whether a subscription on a COLLEAGUE'S drive root is
  permitted at all given the service account only has access to the shared subtree, the
  real validation-token handshake over the Cloudflare tunnel, and real `.xlsm` daily-log
  bytes. The sweep is designed so each of those failing degrades to "slower" or "reported",
  never to "silently wrong" — but that design is exactly what first contact should test.
- **C-46 — ✅ DONE (verified live 2026-08-08).** `dr3-vision-doc-ingest-sweep` is up on
  svdp-dev (CHAD-HQ) alongside the other cron daemons, confirmed by `docker ps` rather
  than by assuming the compose change shipped. The precondition every doc-ingest item
  below used to carry is satisfied; `/admin/doc-ingest/health` no longer has a standing
  reason to report the sweep STALE.
  _Original item:_ **OPERATOR: deploy the `doc-ingest-sweep` container.** A new compose
  service was added (`docker-compose.yml`, `scripts/doc-ingest-sweep-cron.mjs`). It needs
  `~/.dr3-vision-secrets/cron.env` (already present for the other crons) and a
  `docker compose up -d doc-ingest-sweep` on svdp-dev. **Until it runs, nothing sweeps** —
  and `/admin/doc-ingest/health` will correctly show the sweep as STALE, which is the
  intended alarm rather than a cosmetic warning.

## 0.A — 2026-07-28 iPad gates + nav (ADR-0065) — residuals

Shipped on `feat/ipad-gates-and-nav`: per-surface iPad rollout gates, current-Pacific-day
floor scoping (incl. the UTC-vs-Pacific queue correctness fix), and the two app chromes
(ManagerChrome / FloorChrome). See ADR-0065 + CHANGELOG 2026-07-28. Left open:

- **C-30 — ~90 hardcoded `←` / `&larr;` glyphs remain across ~45 manager page files.**
  In Urdu (RTL) they point the wrong way. DELIBERATELY out of scope for ADR-0065: the strings
  the new chromes consume were fixed (`floor.common.back` deleted, chevrons now mirror via
  `rtl:rotate-180`), but a 45-file sweep would have buried the gate work Bill needed on the
  floor. Fix pattern is established — delete the glyph from the string, render
  `ChevronBackIcon` in the component. Candidate for a mechanical follow-up PR.

- **C-31 — `/admin` chrome labels are English-only.** `ManagerChromeBar` on `/admin` takes its
  strings from `adminMessages.nav` because ADR-0017 keeps that surface English-only and mounts
  no I18nProvider. Correct per ADR-0017, but it means "Log out" is untranslated for the one
  admin surface. Moves with the eventual admin i18n pass, not before.

- **C-32 — `/` (Vision Dashboard) chrome is English-only for the same structural reason.**
  The root page has no route-group layout and therefore no I18nProvider; `VisionShell` is
  already all-English ("Active", "Coming soon", the tagline). The new `SignOutPill` matches
  that existing treatment rather than introducing a lone translated string. If `/` is ever
  localized, the pill comes with it.

- **O-12 — OPERATOR ACTION (Bill): the new rollout rows only exist after the migration runs.**
  `20260813_adr0065_ipad_per_surface_rollout_gates` seeds all five surfaces × both sites on
  deploy. Until it runs, `/admin/rollout` will not list them and the pages fail CLOSED
  (unregistered ⇒ pilot ⇒ off) — which for `ipad_queue`/`ipad_inbound` means the truck queue
  and inbound confirm go dark. **Deploy the migration and the app together**; do not ship the
  app code ahead of the migration.

- **C-33 — `pre-push` bonus suite flake (C-29) is unchanged.** Noted here only so a future
  session does not re-diagnose it: `src/lib/bonus/__tests__/bonus-cycle-e2e.test.ts` and
  `src/lib/ap/poll.test.ts` both time out intermittently under load (5s default timeout) on a
  branch touching neither. Re-run before assuming a regression. `SKIP_PREPUSH` stays unused.

## 0 — 2026-07-25 session reconciliation (inventory pipeline + iPad floor + i18n)

**Shipped + LIVE + verified this session (ADRs 0058–0061):**

- **The MyMRC→inventory pipeline is now closed on BOTH legs.** ADR-0058 (processed bridge,
  PR #170) feeds the `Stripped` outflow from `mymrc_processed_mirror`→`processed_units_daily`
  (976 Woodland days backfilled, 0/976 mismatch vs mirror). ADR-0059 (inbound bridge, PR #172)
  feeds the `Inbound` inflow from Delivered MyMRC hauls→`inbound_loads` as PROVISIONAL
  (610 days, 0/610 mismatch). Both run hourly on scrape completion, both anchor-safe (floor
  2,483 byte-identical, gate-verified). This CLOSES the prior "forward accuracy depends on
  manual entry" gap — on-hand now moves on its own from MyMRC and is floor-confirmable. A
  floor-probe auth hotfix (PR #171) made the anchor-safety gate reachable.
- **Single 8pm production-report send** (ADR-0058) — the on-save re-send was removed; both
  sites verified sending once at 20:00 PT (2026-07-24 fire: woodland 3/3, eugene 4/4).
- **iPad floor validation surfaces LIVE** (ADR-0060, PR #173): F-1 `/operator/[site]/today`,
  F-2 `/inbound` (confirm/correct/enter — upgrades provisional `mymrc_haul`→`ipad_floor`),
  F-3 `/count` (physical on-hand → new anchor; establishes Eugene's first), F-4 `/processed`
  (confirm). Precedence `ipad_floor > paper_bulk > mymrc_haul`; double-count guard (409 on
  per-load days) + matching bridge guard. `loads_inventory` live both sites.
- **iPad i18n parity LIVE** (ADR-0061, PR #174): en/es/ur now reachable on the floor
  (switcher on the operator sign-in screens), per-operator + session-first (language follows
  the operator, not the shared device), CI key-parity gate blocks locale drift. Verified live:
  `<html lang/dir>` resolves per `users.locale` incl. `ur`→rtl. Deleted-operator name-picker
  filter also shipped here.

**STILL OPEN / accepted residuals from this work (honest):**

- **C-20 stays open** — ADR-0060 built the confirm/count/processed surfaces but did NOT build
  the `unit_status_movements` ledger writers ("mark saved" / "send to store"); `onHand` still
  derives pools from `processed_units_daily` aggregate columns. Separate future change.
- **Inbound is PROVISIONAL until floor-confirmed.** F-2 now provides the day-to-day
  confirmation path (upgrades to `ipad_floor`), but that's an operational adoption step —
  unconfirmed days render labeled "provisional." iPad floor-confirmation is the verification
  layer going forward.
- **Eugene** — no inventory anchor yet (F-3 establishes the first on first use) and no MyMRC
  haul-mirror data (C-21 Switch-Account still pending), so its inventory reads zero until the
  floor takes a count.
- **Backfill is honestly partial** — 2,301 undated Delivered-General hauls were skipped
  (all pre-anchor, inert to the live floor).
- **Operator-login note:** the "Test Operator" (Woodland) account was soft-deleted yet still
  selectable in the picker; the revocation kill-switch emptied its session → PIN "hang/bounce".
  Reactivated for testing (PIN set); the picker now filters `deleted_at IS NOT NULL` (#174).

---

## 1 — Operator actions (Bill)

| #   | Item | Source | Notes / deadline |
| --- | ---- | ------ | ---------------- |

| O-13 | **Review the AP routing table at `/admin/ap/routing` once ADR-0066 Amendment 1 deploys.** The screen now lists every active manager/admin with no routing row — each one falls back to an admin immediately instead of reaching a peer, which is the quiet degradation ADR-0066 was written about. Seeded pairs cover Janette/Morena/Kelsey/Rick/Shannon/Bill; anyone added since (or anyone the email-keyed seed skipped) shows as a warning with a one-click "Add routing pair". Also worth a look: the "Accounts deliberately excluded from the pickers" disclosure should list exactly the email-less operator PIN accounts and nothing surprising. **Kelsey's row expires with her availability on 8/8** — deactivate it rather than deleting, so the pair keeps its history. | ADR-0066 Amendment 1, `/admin/ap/routing` | Read-only check; no deploy prerequisite. Warnings are also carried in the 06:00 digest. |
| O-12 | ✅ **RESOLVED 2026-07-22/23.** Creds entered via the `/admin/mrc-scrape` tile; Phase 0 discovery + Phase 1 ingestion ran; backfill **7,207 hauls / 4,514 outbound / 984 processed**, detail-enriched to **100%** via the batched `getRecordWithFields` transport (#160, fixed the SOQL OFFSET-2000 truncation #155 + the racy per-record detail); `mymrc-scrape` worker **un-gated + running clean** (#158, hardened re-auth); non-program CA/OR sources seeded + out-of-state rule live (#166). MyMRC data now flows with real billing detail. Original blocker text retained for history: **⛔ BLOCKER — Bill enters MyMRC admin creds in the tile (ADR-0057).** ADR-0057 shipped; the credential mechanism is now the **`/admin/mrc-scrape` admin tile** (DB-encrypted AES-256-GCM, **no `.env`** for the login — per operator rule). Phase 0 discovery — Vision's **first-ever authenticated MyMRC pull** — is HALTED on a single operator action: **Bill opens `/admin/mrc-scrape`, enters his MyMRC admin username + password, and saves** (the form trims stray whitespace — MyMRC rejects a leading/trailing space). No env injection of the login is needed; it is stored encrypted in Postgres and the hourly scrape decrypts it. **One-time infra prereq (deploy):** the encryption KEY `MYMRC_CRED_KEY` (`openssl rand -hex 32`) must exist at `~/.dr3-vision-secrets/mymrc-cred-key.env` on CHAD-HQ — it is mounted (fail-soft) on BOTH the `app` and `mymrc-scrape` services; without it the save path 500s and the scrape can't decrypt. This is the encryption key, NOT the MyMRC login, so it is compatible with the no-`.env`-for-creds rule. Once the key is provisioned and Bill saves creds, Claude runs Phase 0 → Phase 1 non-stop. S-4/5/6/7 stay blocked until Phase 1 backfill + reconciliation populate. **PHASE 1 SHIPPED 2026-07-22 (ADR-0057):** real MyMRC ingestion is now BUILT end-to-end — mappers adapted to the real Phase-0 catalog, a windowed backfill worker (pages every object×list-view to `hasMoreData:false`, resumable via `mymrc_backfill_cursors`; **backfill is windowed-complete**, not floor-capped), the hourly sync wired to the real objects with global-pull site-on-data derivation, the stale-session self-heal, and the reconciliation-feed (queue-only). O-12 is STILL the only gate: nothing runs until Bill provisions `MYMRC_CRED_KEY` and saves creds. Once it runs, the CA source candidates (S-10 / the S-4 CA analog) surface as `new_record` rows in the Wave-2 queue at first backfill for **bulk-approve** — nothing is auto-written to `sources`; approve is the only write. | ADR-0057 §5.2 / D9, `/admin/mrc-scrape` | Halted per D9 (fail-loud, no silent no-op). Surface + auth transition BUILT 2026-07-22. Phase 1 ingestion BUILT 2026-07-22. |
| O-2 | **DECIDED + SURFACE BUILT 2026-07-16 — portal upload.** `/admin/file-drop` inbox live (admin-only): Bill dumps ANY file → stored to R2 + manifested with a best-effort `detected_kind`; Claude Code downloads + classifies/routes each (workbook staging / equipment import / etc.). REMAINING: Bill uploads the June/July workbook + Terex/Eugene files, then Claude runs §8.2 (ADR-0048 parser + promotion, June close-balance **3,977** assertion — corrected from the buggy 4,062; the workbook's grid double-counted the DAY23 non-program row, ADR-0037). **Kelsey window: before 8/1.** | rollup §7, `/admin/file-drop` | Capture done; §8.2 promotion awaits the actual files. |
| O-3 | ✅ **CLOSED 2026-07-22 — RESTIC_PASSWORD off-box CONFIRMED.** Verified directly via the fleet 1Password secrets stack (`~/.config/op/fleet-service-account.env` → Fleet vault): item **"DR3-Vision backups — restic + R2 repo (ADR-0037 D7 / P1-4)"** holds the restic repo `password` field, and its **SHA-256 matches the on-box `~/.dr3-vision-secrets/restic-dr3.env` value exactly** — proving the DR key exists off the backed-up host. Restore drill (P1-3) already MET (`d4917d0`). BOTH D7 activation preconditions now satisfied; the prior contradiction (this row vs `restore-drills.md` CLOSED 2026-07-06) is reconciled — the 07-06 closure stands, re-verified today. **Loads & Inventory flipped `live` for Woodland + Eugene 2026-07-22** (audited, attributed Bill). | go-live plan Stage 0 | Was the last gate in `assertLoadsInventoryActivated`. |
| A-1 | **Full-stack audit 2026-07-21 remediation (this session).** P1-3 backup alerting FIXED (this branch). Remaining confirmed P1s + week-list P2s in flight on `fix/audit-wave1`: P1-1 transport invoice status filter, P1-4 payroll-cron paging/retry, event-leg null-cost guard, OTel DoS bump, Chromium semaphore, cron secret split. P1-2 (build cgroup vs ADR-0062 cap) + P1-5 (fast-rollback retag) are host/deploy ops — operator/deployer follow-ups. **Operator action queued:** rotate NEXTAUTH*SECRET after the cron secret-split lands. Full report: `scratchpad/audit-report-20260721.md`. | audit 2026-07-21 | Report has P0=0, P1=5 (all confirmed, 0 refuted), + P2/P3 backlog. |
| O-4 | **HELD 2026-07-16 (Bill): do NOT create Mary's account now** — no other accounting staff has billing-verify, so she won't either for now. Revisit if that changes. | rollup §1.2 | `/admin/billing/verify` stays admin/super-admin-reachable only. |
| O-10 | **Five security-audit decision items** (2026-07-16 audit): D1 Next.js auth-layer bump (+D5 CVE clear), D2 session revocation strategy, D3 CSP nonce, D4 verify svdp.us DMARC + sender-header gate | ADR-0053, `docs/security/2026-07-16-full-stack-audit.md` | Each needs Bill's call/deploy window; recommendations + sequencing in ADR-0053. The `[fix]` findings already shipped (PRs #116/#117). |
| O-6 | **Kelsey capture register — effectively CLOSED (2026-07-17, rollup §A.11).** 4 of the 5 walkthrough items are resolved: DAY6 `×5` (B10-3) CLOSED as a false lead — Kelsey didn't recognize the concept; the "×5" was a garbled survey artifact, the real DAY6 cotton-block quirk was already solved in PR #87 §3.2 (§A.3). `%` column ANSWERED — it's per-vendor recycling rates, now built as ADR-0055 (§A.4). Event units (B10-4) ANSWERED — they feed the program pool like standard inbounds; event \_billing* is separate (Rick owns the mechanics) (§A.5). B10-5 (commodity → invoice mapping) CLOSED — NOT REQUIRED for billing (§A.1), which simplified the ADR-0041 invoice math to a single line. **RESIDUAL asks:** (1) `saved_units` (B10-2) — Kelsey confirmed the model (draw from non-program pool) but Rick must confirm OR practice; (2) MRC contact map + Re-TRAC filing — PENDING, on Kelsey's post-8/1 knowledge-transfer side (non-blocking). | rollup §A.11 / §8.3 / PR #87 §3 | Register closed except the 2 residuals above. |
| O-7 | **Answer: does Mary's outgoing stewardship-fee AP booking warrant a Vision surface?** | rollup §1.6, ADR-0046 note | If yes → draft an ADR (takes the NEXT FREE number at draft time — 0052 went to commodity payment reconciliation; numbers are never reserved). Also clarify which direction the fee flows. |
| O-8 | Remaining Stage-0 runbook rows (operator roster seed, ~~MyMRC profile enable~~ **DONE #158**, DR3# counter alignment with Janette, Rick's rate tables, E0/E-Rick comms). **UPDATE 2026-07-23:** MyMRC profile-enable DONE (#158 un-gate); **Loads & Inventory D7 go-live DONE** (rollout flipped `live` both sites 2026-07-22, both ops preconditions closed). Residual = operator-roster/DR3#-counter/rate-tables/comms rows, still Rick/Janette-dependent. | go-live plan Part 1, Stage 0 | See the plan's table for runbook links per row. |
| O-11 | **Audit wave-1 P2 cron-secret split — pre-deploy step + NEXTAUTH_SECRET rotation.** The `fix/audit-wave1` compose change moves the cron daemons off `auth.env` onto a new single-secret `cron.env`. **(1) BEFORE merge/deploy, on CHAD:** `umask 077 && grep '^INTERNAL_CRON_TOKEN=' ~/.dr3-vision-secrets/auth.env > ~/.dr3-vision-secrets/cron.env` (inert until the new compose lands; if forgotten, deploy fails loudly + non-destructively — old stack keeps running). **(2) After deploy verified:** remove the `INTERNAL_CRON_TOKEN` line from `auth.env`. **(3) Off-shift:** rotate `NEXTAUTH_SECRET` (and ideally the Entra client secret) — both were exposed to the cron containers; this change CONTAINS but does not UN-EXPOSE them. **(4) `bonus-escalation-check` also mounts `ntfy.env` (fail-soft `required: false`)** so its app-independent P1-4 fire-failure page can reach ntfy directly when the app is down; deploy tolerates the file being absent (the daemon then falls back to the tokenless ntfy.sh topic), so this adds no new pre-deploy blocker. | ADR-0053 addendum (2026-07-21), `docker-compose.yml` | Rotation is the only step that actually revokes the prior exposure; steps 1-2 are the deploy mechanics. |

| O-13 | ✅ **DONE 2026-07-29 — deployed and verified live.** `ap-escalation-scan` and `ap-morning-digest` are both up on svdp-dev; the scanner ran its first real tick at 06:10 UTC (`scanned:0, escalated:0, problems:[]`) and the digest is anchored to 13:00 UTC = 06:00 PDT, confirming the DST-aware scheduling. **CORRECTION to the original note:** it said to add these to the noc-master service-registry `containers[]`. **That field does not exist** — 0 of 38 services in `data/service-registry.json` have a `containers` key (the `containers[]` in noc-master code belongs to the DEPLOYER config in `data/config.yml`, a different file). Monitoring discovery is LABEL-based: the logging driver ships `com.barnardhq.service,project,env,tenant`, and both new containers already carry the full set via the `*barnardhq-labels` anchor (`project=dr3-vision, service=ap-escalation-scan, env=prod, tenant=svdp`, verified with `docker inspect`). They are already monitored; no registry edit is needed, and adding one would have created a field nothing reads. |

## 2 — Blocked on stakeholders

| #    | Item                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Blocked on                                                                  | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S-1  | ADR-0050 dispatch-integration draft (3 email types + parser signals)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Morena's 2–3 example emails per type                                        | She committed to forwarding them (rollup §2).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| S-2  | "Verbal capture" surface for phone/text swap requests (ADR number assigned at draft time)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Product go-ahead post-cutover                                               | Parked deliberately (rollup §2.2).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| S-3  | Eugene source names/addresses (Thompsons Sanitary Service, Stayton Community Center, Deschutes)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Rick                                                                        | Seeded 2026-07-10 with Address TBD; names to be confirmed against his forms.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| S-4  | **§7 OR source seeds — CANONICAL NAMES LANDED 2026-07-21 (rollup §1/§12, ADR-0037b); rate-model wiring (C-16) still deferred.** Rick's canonical MyMRC name→entity mapping arrived in the 2026-07-21 rollup §1/§12, so the schema agent applied it: 5 OR sources renamed id-preservingly to the verbatim MyMRC names (incl. the verbatim typo "Glenwood Central Recieving Station"), 14 new eugene rows seeded (11 `svdp_internal_store` billing-off, + The Dalles/Rifes/Roseburg parked), 22 `source_aliases` rows seeded so the old/variant names resolve at intake (parser + promotion + MyMRC upsert all wired). `Sponsors` clarified as a provenance agency (`provenance_agencies`), not a source. The original §7.2 objections (a)-(b) — names + aliases — are thereby resolved. **STILL OPEN — objection (c), site_type classification of the OR BILLING sources:** only the 11 `svdp_internal_store` rows carry a `site_type` (billing-off) and Roseburg is parked; the 5 renamed OR collection sources + the 2 new active billing rows (The Dalles, Rifes) were seeded `active_billing=true` with `site_type` NULL. `resolveSiteTypeBilling` THROWS `SiteTypeUnclassifiedError` for an active-billing source with a null `site_type`, so every one of these refuses the moment the C-16 resolver wiring lands — the `collection_site` / `cvp_retailer` / `mrc_inbound` stamping is Rick/Bill data and is NOT yet applied. (Rifes appears as the `cvp_retailer` example in the `SourceSiteType` doc block in `schema.prisma` ONLY — that is documentation, the row itself is unclassified.) **STILL OPEN — objection (d):** OR rates remain in `state_program_rules` (where the generator reads them); `source_service_rates` (ADR-0040) still has no generator consumer — the migrate-vs-keep decision is **C-16** and gated on Bill's rate-model call. 4 unnamed-by-Rick OR sites (Short Mountain, Thompsons, Stayton, Deschutes — see S-3) left as-is. | Bill (rate-model decision — see C-16)                                       | Names + aliases DONE. **site_type classification of the OR billing sources is NOT done** — folded into the C-16 wiring gate (stamp `collection_site`/`cvp_retailer`/`mrc_inbound` on the 7 active OR billing rows the same time the resolvers are wired, or they all throw). Remaining = the C-16 rate-model fork (keep `state_program_rules` current-wired vs migrate to per-source `source_service_rates` + generator rewire); §10.5 still gates live-rate seeding on Bill. **NOTE 2026-07-22 (ADR-0057 D4):** the CA (Woodland) analog of objection (c) now has a data home — `CA_SOURCE_DISAMBIGUATION` carries Rick's per-source `siteType`/`isProgram` and is the operator's reference when the reconciliation queue surfaces those CA `new_record`s at first backfill. This does NOT resolve the OR site_type classification (still folded into C-16); it only means the CA billing-pool intent is captured, not that any classification has been written.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| S-5  | **MRC invoice: incentives (B7) + event-misc (B8) on the processing invoice?** ADR-0041 still composes B7/B8 as ancillary lines → GP `Misc`. §A.7 single-line math (`units×rate + trade_discount`) is EXACT for a clean Woodland processing invoice (no incentives/events → Misc $0). If they should be OFF the processing invoice, it's a one-line change that CHANGES BILLED MONEY.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Mary/Rick                                                                   | Needs explicit sign-off; not done unilaterally (ADR-0041 amendment §residual-1).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| S-7  | **Recycling rate: Xtraction steel 0.81 vs 0.8098?** Kelsey's verbal example (1,054 trash + 4,487 steel on 5,541 lb) implies 80.98%, not the 0.81 she stated. Seeded the confirmed **0.81** (derives 4,488/1,053). Other wood-recycler rates unknown. **UPDATE 2026-07-21 (rollup §11):** Steel × Xtraction @ **81%** now CONFIRMED against real production data (matches Kelsey Q4) — the 0.81 seed is validated. Residual = the remaining wood-recycler rates.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Kelsey/Morena                                                               | 81% confirmed; ADR-0055 seed stands. Still confirm the remaining wood vendors. **NOTE 2026-07-22 (ADR-0057 §A.5):** the `Xtraction × metal = 0.8100` seed is now pinned by a test guard against silent drift.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| S-9  | **Per-location container-rental roster needed from Rick before rental lines can be data-driven.** The handoff (§6.1/§13) gives only the June TOTALS — **CA $10,800/mo (44 rentals)**, **OR $900/mo (6 rentals, incl. The Dalles at +$100)** — not the per-location `$/site` breakdown. `container_rental_sites` is seeded EMPTY (`prisma/seed.mjs`), so per-row seeding would require inventing per-location values (rollup §15 DO-NOTs). Consequently the **CA $10,800 + OR $900 rental basis for the EOM `MILES 0` line has no data home** — the aggregate is correct against §10 but the composer cannot derive it from `container_rental_sites` rows until the roster lands. The Dalles `+$100` exists only as a source-row note in the seeds migration.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Rick (per-location rental roster: `$/site` for the 44 CA + 6 OR containers) | Once the roster arrives: seed `container_rental_sites` per location; the composer then derives the rental leaf from rows instead of a hardcoded total. Reconciles to $10,800 CA / $900 OR. See also C-10 (flat-monthly, no proration).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| S-10 | **15 residual June Woodland source names unresolved — block the June Woodland promotion.** Tonight (2026-07-21) 30 evidence-confirmed Woodland nicknames were backfilled into `source_aliases` (repo seed + `20260731_woodland_source_aliases` migration). These 15 remaining names from the June Woodland workbook still have NO canonical source / alias, so they cannot resolve at promotion (June units observed in the staged import, from `workbook_import_rows` sum): **Western Placerville (1,215), Recology San Francisco (477), Other (440), Sleep Number (428), Lake County (138), Ikea ×3 — Palo Alto 129 / Emeryville 125 / West Sac 41 (295 total), Golden Bear (97), Humboldt Moving (97), Recology Healdsburg (85), City Of Chico Event (80), Go Getter Company (64), Recology Sonoma (47), Illegal Drop off (31).** Ambiguous-candidate notes for Bill/Rick: Western Placerville (Western Placer WMA Lincoln vs El Dorado Disposal), Sleep Number (Redding vs Sacramento store), Lake County (Lake County Waste Solutions vs Eastlake Landfill), Humboldt Moving (Crescent City vs Eureka yard). Not-in-catalog: Recology SF/Healdsburg/Sonoma, Ikea ×3, Golden Bear, Go Getter — likely new Sources pending MyMRC name confirmation. Category rows: Other, City Of Chico Event (likely an event), Illegal Drop off (consumer-drop illegal channel). The June Woodland promotion (import `ba3beeeb-442d-46ed-ad30-b1a7975906f9`) waits on Rick's reply mapping each to a canonical source (or confirming a catch-all like `Other`/`Illegal Drop off`).                                                                                                                                                                                                                                                                                                                                                                                           | Rick (canonical name → source mapping for the 15)                           | Once Rick replies: add each as a `Source` (or alias) the same way the 30 landed, then run the §8.2 June Woodland promotion. Related: O-2, §8.2. **UPDATE 2026-07-22 (ADR-0057 D4 integrator):** Rick's 2026-07-21 reply resolved 7 of these into confirmed canonical CA sources, now captured in `src/lib/mymrc/ca-source-seed.ts` (`CA_SOURCE_DISAMBIGUATION`). The D4 reconciliation queue + surface (`/admin/mymrc/reconcile`) and the CA seed data are BUILT — at the first post-Phase-0 backfill these 7 surface as `new_record` candidates for Bill's **bulk-approve** (nothing is auto-written to `sources`; approve is the only write). The other 6 (5 hinted in `CA_SOURCE_DISAMBIGUATION_PENDING`, 1 unhinted) stay blocked on Rick's exact canonical names. **UPDATE 2026-07-23: the June Woodland promotion is SUPERSEDED — June was anchored DIRECTLY to Rick's signed close (3,748 program / 229 non-program = 3,977) as a `measured` physical snapshot (Bill's "count june" call), so the surface reads the correct number without resolving all 15 source names. The non-program CLASSIFICATION now has data (#166: Morena's 12-site charging list + the out-of-state-by-generated-location rule). Backfill DID run (7,207 hauls). RESIDUAL = the per-supplier June DETAIL (the 15 names → canonical sources) still needs Rick's reply — email sent to bill.barnard@svdp.us 2026-07-23 to forward. Not blocking; the June TOTAL is correct.** |
| S-8  | **Covanta WTE % + Xtraction-Landfill classification pending Rick (rollup §11, soft blocker).** The EOM commodity attachment (ADR-0055) renders recovery-% + recycled-lbs today, but the metal→Steel/Xtraction-Landfill/Covanta-WTE taxonomy split is **taxonomy-driven** and awaits (1) Covanta's WTE recycling %, (2) whether MRC wants Xtraction Landfill as a separate reporting block vs Rick's rendering choice. Rick email sent 2026-07-20, awaiting reply. NOT launch-critical for pilot — the split slots in as a data change when the answers land (invoice-gen agent built the render seam; `OutboundCommodity` currently carries the daily-log-9 taxonomy where `metal` is one bucket).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Rick                                                                        | Soft blocker; pilot launches without it. When answered: extend the commodity taxonomy + the attachment block, no code-path change. **NOTE 2026-07-22 (ADR-0057 §A.4):** Covanta is now seeded as an INACTIVE vendor with NO rate — its name is suppressed from the customer-facing commodity attachment until Rick's WTE % + block boundary land (no WTE % is invented as a recycling %).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| S-11 | **Woodland mileage for the nine no-mileage trans-charge accounts (BO-4 residue, 0.BQ).** The workbook's `list` tab calls Bay Counties SMART, Big Oak Flat (Groveland), CCNB Novato, GVCC Stockton Yard, Recology of the Coast, SJ County Foothill, WARF-Buena Vista, 1800 Got Junk Concord, Spirit Logistics, and Speedy Delivery Union City transport-charged, but `variables` has NO DR3 Woodland mileage row for any of them — and several take occasional Woodland loads (Recology Coast 3, Pleasanton-class volumes). Until Rick supplies a Woodland mileage per account, they stay `is_trans_charge=false` (no-guessing, ADR-0128 D10) and their Woodland loads bill no freight. When numbers land: `scripts/one-off/2026-08-27-bo4-residue-apply.ts` is the apply pattern.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Rick                                                                        |

## 3 — Code follow-ups (accepted residuals, not bugs)

| #                            | Item                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Source                                                                                                                                                                                                                                                                                                                                                                                                                          | Shape                                                                                                                                                                                                                                                                                                    |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| C-1                          | `invoice_export` **v2 contract bump** carrying the trade-discount fields — lands WITH the GP adapter (blocked on Mary's packet)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | ADR-0041 §D review item 1                                                                                                                                                                                                                                                                                                                                                                                                       | Deliberate: v1 stays frozen; the adapter must not re-derive from line JSON.                                                                                                                                                                                                                              |
| C-2                          | Credit-memo **admin UI** (list + transition actions)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | ADR-0041 §D item 2                                                                                                                                                                                                                                                                                                                                                                                                              | API + state machine shipped (PR #92/#93); UI is the follow-up.                                                                                                                                                                                                                                           |
| C-3                          | Credit-memo **cancel/withdrawn state**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | ADR-0041 §D item 4                                                                                                                                                                                                                                                                                                                                                                                                              | Today a memo whose invoice was voided out-of-band can only bounce between `rejected` and a failing reissue (compensated + audited, but wedged).                                                                                                                                                          |
| C-4                          | Credit memo ↔ ADR-0039 **finding soft-link** (provenance chain finding → memo → superseding invoice)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | ADR-0041 §D item 3                                                                                                                                                                                                                                                                                                                                                                                                              | Nice-to-have provenance.                                                                                                                                                                                                                                                                                 |
| C-5                          | Section-resolver **provenance telemetry for §8.2** — flag category tabs that only resolve via the name-fallback tier so unconfirmed row-2 label rules fail loudly against real files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | ADR-0041 §D item 5 / resolver TODO                                                                                                                                                                                                                                                                                                                                                                                              | Do during §8.2 finalization.                                                                                                                                                                                                                                                                             |
| C-6                          | **Period-close manual-close residual**: an app outage spanning the whole retry budget (~07:00–09:30 PT on a close day) still needs a manual close; nothing pages                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | PR #93 / cron audit F4                                                                                                                                                                                                                                                                                                                                                                                                          | Candidate: daemon-side ntfy page on final give-up. Documented in `scripts/bonus-period-close.mjs`.                                                                                                                                                                                                       |
| C-7                          | **Client-side GlitchTip DSN not baked** into the browser bundle — client React errors go unreported (server-side reporting is live)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 2026-07-10 ops sweep                                                                                                                                                                                                                                                                                                                                                                                                            | Needs `NEXT_PUBLIC_GLITCHTIP_DSN` at image build (Dockerfile ARG), not runtime env. **2026-11-11: fix in review, tracked as 0.HF HF-8.**                                                                                                                                                                 |
| C-8                          | **AP `pendingApCount` excludes ON-HOLD items** from the ADR-0043 digest count                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | AP audit #6 (deliberate, test-asserted)                                                                                                                                                                                                                                                                                                                                                                                         | Product call for Bill: is a held invoice "pending" in the digest sense?                                                                                                                                                                                                                                  |
| C-9                          | **Workbook-wins sync never deletes**: a row Kelsey removes from the workbook survives in `processed_units_daily` (caught only by ADR-0039 comparators/parity); **mid-edit rows never age out** (a permanently malformed date cell = a day silently absent, by D11 design, with no aging alarm)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | billing audit M6                                                                                                                                                                                                                                                                                                                                                                                                                | Revisit at §8.2 / before cutover parity window.                                                                                                                                                                                                                                                          |
| C-10                         | Container rentals bill the **full monthly rate for any overlap** (no proration; a boundary-spanning rental bills full in both months)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | billing audit M7                                                                                                                                                                                                                                                                                                                                                                                                                | Believed intentional (flat monthly) — confirm with Rick, then document in ADR-0040.                                                                                                                                                                                                                      |
| C-11                         | Transportation generation is a **per-load N+1** (~6 queries/load, serial)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | billing audit M5                                                                                                                                                                                                                                                                                                                                                                                                                | Operator-triggered, tolerable; batch when invoice volume grows.                                                                                                                                                                                                                                          |
| C-12                         | `bonus-eod-check.mjs` is a **fat daemon** (direct Prisma + business logic, diverges from the thin-daemon contract; bypasses the in-process ntfy cooldown ledger)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | cron audit F6                                                                                                                                                                                                                                                                                                                                                                                                                   | Refactor to internal-route shape when next touched.                                                                                                                                                                                                                                                      |
| C-13                         | Shared **ForbiddenPage** component — 4 inline copies across admin pages (billing-rates already extracted its own)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 7/9 review pass                                                                                                                                                                                                                                                                                                                                                                                                                 | Consolidate on next admin-surface touch.                                                                                                                                                                                                                                                                 |
| C-14                         | ✅ **RESOLVED 2026-07-22** — worker UN-GATED (#158: `profiles: ['mymrc']` removed, `restart: unless-stopped`), creds provisioned, mid-run re-auth hardened (clean-context rebuild). Running clean (consecutive `ok` sync-runs; hourly detail enrichment). Was: `mymrc-cron` timer fix shipped but service stays **profile-disabled** (creds unprovisioned)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | cron audit F1                                                                                                                                                                                                                                                                                                                                                                                                                   | Re-enable steps in `docs/` + compose comment; safe to re-enable now.                                                                                                                                                                                                                                     |
| C-15                         | **`ap_attachments.is_inline` capture** — replace the 50 KB image size-heuristic with Graph's exact `isInline`/`contentId` signal (`normalizeFile` → `persistFile` → new column)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | ADR-0046 note 2026-07-15 (PR #101)                                                                                                                                                                                                                                                                                                                                                                                              | The heuristic ships fine; this is the durable form.                                                                                                                                                                                                                                                      |
| C-16                         | **ADR-0040 rate resolvers built but NOT wired into the generator.** `resolveSiteTypeBilling` / `resolveSourceServiceRateCents` / `resolveWoodlandFreightCents` (`src/lib/billing-rates/`, PR #132) have no caller in `src/lib/invoices/generation-inputs.ts` — the live generator still prices OR via `resolveFreightCents` (`account_haul_rates`+`transport_rate_tiers`) and reads per_mattress/processing rates from `state_program_rules`. The new resolvers + `source_service_rates` are forward-infra.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | PR #132 / 2026-07-18 §7-seed audit                                                                                                                                                                                                                                                                                                                                                                                              | Deliberate for now (pilot mode = no live MRC send). Wiring is coupled to the S-4 rate-model decision — do BOTH together or the two paths drift.                                                                                                                                                          |
| C-18                         | **Event-billing + TONU compute layer built (ADR-0056) but NO rate rows seeded and NOT wired into the invoice generator.** `src/lib/event-billing/` prices the six §5.3 components (leg transport, labor wages, driver wages, per-diem, IRS mileage) + TONU, but the rate constants (`irs_mileage_rate` `StateProgramRuleKind`, plus the reused labor/driver/per-diem hourly/nightly kinds) have **NO seeded values** — the figures are not in the handoff, and the module fails-loud (`EventRateUnavailableError` 409) rather than guessing $0. Zero-activity events correctly total $0 with all rates null (the OR-June case). No `collection_events`→invoice generator wiring yet; the exact `EVENTO` vs `MILES 0` line membership is an invoice-agent call against the §10 reconciliation. **UPDATE 2026-07-21 (audit wave-1 P2):** the _existing_ `fetchEventCostRows` null→0 path (`src/lib/invoices/event-leg.ts`) is now guarded by `assertEventCosted` (`event-leg-guard.ts`) — an event with a billable quantity but null stored `*_cents` throws `EventUncostedError` (422) instead of silently billing $0. This hardens the current path; it does NOT wire `computeEventBilling` in — that (and rate seeding) remains this item.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | ADR-0056 / rollup §5.3                                                                                                                                                                                                                                                                                                                                                                                                          | Seed the rate constants when Rick/Mary supply the figures; then wire `computeEventBilling` into the invoice generator's EVENTO/MILES-0 path. Both gated on real numbers — never invent.                                                                                                                  |
| C-20                         | **Rewire `onHand()` to the `unit_status_movements` ledger (currently derives saved-vs-on_floor from aggregate close columns).** ADR-0037 amendment §5.2 shipped the `unit_status_movements` schema + contract but NO writer — the §15-2 iPad ops ("Mark N as saved", "Send N saved units to [store]" = a `saved → sold` movement carrying `store_destination_id` → the `svdp_internal_store` source) do not exist yet, so the ledger is empty and `onHand` (and the §3 floor tile that reads it) still computes the pools from `processed_units_daily` aggregate columns. The live floor tile depends on this: once real store-transfers flow, the movement ledger becomes the source of truth and `onHand` must consume it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | ADR-0037 amendment §5.2 (`docs/adr/0037-loads-inventory-foundations.md` "STILL DEFERRED")                                                                                                                                                                                                                                                                                                                                       | Later, separate change (inventory feature agent): build the two iPad ops as ledger writers, then rewire `onHand` to read `unit_status_movements` instead of the aggregate close columns. Money-safe today (saved units correctly stay on the floor per §5.2); this is a fidelity upgrade, not a bug fix. |
| C-21                         | ⚠️ **CAUSE CORRECTED 2026-07-29 — the "Switch Account" diagnosis is WRONG.** Eugene has 0 `mymrc_haul` rows, but NOT because the session is stuck in one recycler context. Investigation (PR #179 §4) proved: (a) **no contamination** — `siteCodeFromDiscriminator` has NO Woodland default (unmatched → NULL), and exactly 2 rows with a blank recycler correctly landed NULL, which is the proof the null path works; every one of the 7,233 hauls genuinely carries `Recycling_Center_Lookup__c = 0014600000is4tFAAQ`. **Woodland's backfilled inbound is NOT overstated and the MRC billing basis is intact.** (b) The real cause is **§4b list-view scope**: `mymrc_backfill_cursors` shows every view paged to COMPLETION (`completed_hauls` 8000/6185, `consumer_drop_off_rc` 993, `docking_appointments_rc` 29, `outbound_active` 6000/4490) — nothing was truncated. Those are the **"(RC)" Recycling-Center-scoped views** from `docs/mymrc-discovery-2026-07-22.md`. The scrape enumerated LIST VIEWS rather than issuing org-wide queries, and the views themselves are the boundary. Bill confirms his credentials see all sites, so switching accounts was never the fix — querying outside the (RC) views is. (c) **Still to check in the MyMRC UI before building anything:** whether Eugene has `Haul_Request__c` records at all. Eugene runs collection sites and thrift stores rather than Woodland's hauler network, so its inbound may live on a different object — in which case there is no gap. Also note the handoff's §4(a) query path (`payload->'fields'->'Recycler__c'`) does not exist in the stored payload; the real field is `Recycling_Center_Lookup__c`. Original text retained: **MyMRC pull covers ONE recycler context — the Woodland↔Eugene "Switch Account" iteration is next (ADR-0057 Phase 1).** The Phase-0 authenticated session lands in a single recycler/account context (observed: DR3 Woodland). MyMRC exposes a "Switch Account" control to move the admin session to the other recycler (Eugene); the current backfill + hourly sync pull only the context the session is in, so Eugene records are not yet fetched. The site-on-data derivation (`siteCodeFromDiscriminator`) already handles both `DR3 Woodland` and `DR3 Eugene`, and the backfill engine is per-object×list-view — so iterating both contexts is a transport addition (drive the Switch-Account control, then re-run the same targets), not a schema/mapper change. Until then, Eugene mirror rows stay unpopulated and Eugene source candidates do not surface in the reconciliation queue. **DEADMAN FALSE-GREEN FIXED 2026-07-22 (review remediation):** the scrape used to loop `['eugene','woodland']` against the one global session, so the vestigial eugene pass wrote `ok` sync-runs that made the deadman believe Eugene was healthy forever. The scrape now pulls + deadman-watches only the **active recycler context** (`resolveActiveSites`, default `woodland`, overridable via `MYMRC_ACTIVE_SITES`). When Switch-Account lands, add `eugene` (env or default) so it gets a real pull AND real deadman coverage. | ADR-0057 Phase 1 / recon B §6                                                                                                                                                                                                                                                                                                                                                                                                   | Next MyMRC iteration: teach the portal-client to switch recycler context and run the backfill/sync targets per context. No billing math depends on it yet (pilot = Woodland-first).                                                                                                                      |                                                                                               |
| ~~C-24~~ RESOLVED 2026-07-22 | **Windowed backfill worker is now LIVE — offset-pagination adapter + one-shot entrypoint shipped.** The `getItems` OFFSET pagination mechanism was CONFIRMED LIVE against the real portal 2026-07-22 (`filterName`+`entityName`+`pageSize:50`+`offset:N` → `{records, offset, hasMoreData}`; loop to `hasMoreData:false`). Encoded pure in `src/lib/mymrc/list-page.ts` (codec + list-view id resolver, unit-tested), driven by `createBackfillPortalClient`/`playwrightBackfillSession` (`backfill-portal-client.ts`) which reuses the sync's self-healing admin session via the new `openAdminSession`. `scripts/mymrc-backfill.mjs` runs it one-shot (`node scripts/mymrc-backfill.mjs`). `pageIndex → offset = pageIndex*pageSize` keeps the engine's DB-durable `last_page_index` cursor resumable. List-view ids: 2 captured live (Docking, Processed); the other 3 resolve at RUNTIME from the browser's own getItems request, or via `MYMRC_LISTVIEW_IDS` override — an unresolved id fails LOUD per-target (never guessed).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | ADR-0057 D3 / 2026-07-22                                                                                                                                                                                                                                                                                                                                                                                                        | DONE. Follow-ups: capture/override the 3 not-yet-observed list-view ids on first live run; C-21 (Switch-Account) to backfill the Eugene context.                                                                                                                                                         |
| C-22                         | **Outbound `vendor` (`Outbound_Vendor_Name__c`) stays NULL — it is a getItems list-only column absent from the record detail.** Verified against the Materials Phase-0 discovery metadata: `Outbound_Vendor_Name__c` is a list-view column, not in the `getRecordWithFields` detail field set, so `mapOutboundRecord(record)` yields `vendor: null` on real data. The mapper already accepts a threaded value (`mapOutboundRecord(rec, { vendor })`); wiring it requires the transport to capture per-id vendor from the `getItems` list pass and thread it through both the hourly sync and backfill detail writes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | ADR-0057 Phase 1 (mappers/sync/backfill agents)                                                                                                                                                                                                                                                                                                                                                                                 | Thread the list-captured vendor once the transport extracts per-id list-column values; until then outbound rows carry `vendor=NULL` (non-billing field).                                                                                                                                                 |
| C-23                         | **Dock_Availability_Schedule\_\_c is backfilled but NOT wired into the hourly sync ledger.** The mapper (`mapDockAvailabilityRecord`), mirror (`mymrc_dock_availability_mirror`), and backfill target are all built and the object is windowed-backfilled — but the hourly `syncFeed` path does not yet carry an `'availability'` feed. Two coupled decisions block it: (a) add `'availability'` to `FeedName`/`FEED_NAMES` + `FEED_LIST_PATH`, and (b) `mymrc_sync_runs.site_id` is `NOT NULL` while dock availability has NO site discriminator in its 14-field set — its run-ledger row needs either a nullable `site_id` or a global sentinel. Non-billing scheduling data, so no money impact.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | ADR-0057 Phase 1 (sync agent)                                                                                                                                                                                                                                                                                                                                                                                                   | Add the availability feed + resolve the `mymrc_sync_runs.site_id` nullability/sentinel decision, then wire `mapDockAvailabilityRecord` into `syncFeed`. Backfill already keeps the mirror fresh in the meantime.                                                                                         |
| C-25                         | **Hauls list-view picker "More" — possible uncatalogued haul history views (ADR-0057 D3).** The full-history backfill now pages the confirmed history views (`completed_hauls` + inactive Materials, captured live 2026-07-22). The Hauls list-view picker also shows a **"More"** entry that MAY expose additional views beyond Docking / Consumer Drop-Off / Completed Hauls. Per the "never guess a transport id" rule, none were added speculatively. RESIDUAL: on a live run, expand the "More" menu, capture any additional view's `filterName` (`00B…`) + title, and add a one-line `BACKFILL_LIST_VIEWS` entry (or an `MYMRC_LISTVIEW_IDS` override) if it carries records not already covered by the 3 hauls cursors. Low-risk (dedup by `salesforce_record_id` makes any overlap a no-op); the gap is only records that live EXCLUSIVELY under a "More" view.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | ADR-0057 D3 / 2026-07-22                                                                                                                                                                                                                                                                                                                                                                                                        | Capture ids from the live picker, then extend the map. No code change until an id is in hand.                                                                                                                                                                                                            |
| C-29                         | **`bonus-cycle-e2e.test.ts` is FLAKY in the payroll-delivery path — and it guards real money.** The case _"(b) delivery FAILURE → stays signed, and t4 at 09:00 PT DOES fire the real deadline-miss"_ intermittently fails with `expected 'paid' to be 'signed'`: the injected PDF failure (`Chromium crashed`) is logged correctly (`[payroll-delivery] PDF generation failed; skipping mail`) yet the period still lands `paid`. Observed 2026-07-28 in the husky pre-push gate (1 failed / 567 passed) on a commit containing **zero `src/` changes**; the same file then passed 3/3 in isolation and the full `src/lib/bonus` suite 2/2. Earlier the same file timed out at 5000ms under full-suite CPU load. Two candidate causes, both worth ruling out: (a) cross-test state leakage — a prior test's period reaching `paid` and bleeding into this one; (b) a genuine race in `payroll-delivery` where the state transition is not properly gated on PDF success. **(b) would be a real payroll defect** — a period marked `paid` when the payroll PDF never generated or sent. Do not dismiss as "just flaky" until the state transition is proven ordered after delivery success.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| C-31                         | **DONE (2026-07-28) — flaky CI: `auth-config.jwt-killswitch.test.ts` was a 1-second clock race.** `NOW_S` was `Math.floor(Date.now()/1000)` evaluated at MODULE LOAD while the jwt callback computes its own `now` at CALL time; crossing a second boundary between the two made `last_seen_at` come back one higher and failed two assertions (`expected 1785275672 to be 1785275671`). It failed a CI run on a branch touching none of that code. Fixed by freezing the clock (`vi.useFakeTimers` + `setSystemTime`) so the test and implementation read the same instant by construction; verified 5/5 clean runs. Logged because it is the SECOND time-based flake found today (see C-29, and C-30 for the `poll.test.ts` load-sensitive timeout) — worth a sweep for other `Date.now()`-at-module-load assertions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| C-36                         | **`fallback_approver_id = NULL` resolves to a BROADCAST of every reachable admin (ADR-0066 §1.4/§1.6).** The migration seeds NULL for all six pairs, so this IS the production path. §1.4 calls it "the system admin" (singular); the resolver expands NULL to `reachableAdmins` — every active admin with an email (prod has at least Bill + admin-role Kelsey). §1.6 says `second_approval_request` is "never a broadcast", so the shipped default contradicts it. Compounding: `escalated_to` records `targets[0]` off an UNORDERED `user.findMany`, so the audit column names an arbitrary one of the people who were all emailed — it only looks deterministic because the test fake sorts. Fix = designate an explicit system-admin fallback (or make NULL mean "the single lowest-id active admin" deterministically) and record the choice. Found by adversarial review 2026-07-29.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| C-37                         | **The escalation scanner has no weekday gate on its IMMEDIATE-escalation arms (ADR-0066 §1.5).** The elapsed-hours arm is weekday-aware via the shared business clock, but the two "escalate immediately" arms (no routing row; `pending_second_approval` with a null `first_approved_at`) return `{due:true}` unconditionally and `runApEscalationScan` never calls `isBusinessDayNow`. So a misconfigured pair emails staff at 03:00 on a Saturday — which is exactly the weekend pause Bill asked for, bypassed. Low impact (both arms are misconfiguration states, not routine flow) but it contradicts the stated rule. Found by adversarial review 2026-07-29.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| C-38                         | **A missed digest permanently drops that day's escalation lines (ADR-0066 §1.7).** `escalationWindowStart` walks back to the PREVIOUS BUSINESS DAY only, so if the container is down Tue+Wed, Wednesday's escalations never appear in Thursday's digest — they are not re-reported, they are simply gone. The window deliberately over-covers by <=6h in the normal case (repeating a line is noise; dropping one is the failure mode), but that reasoning was not extended to a missed RUN. Fix = anchor the window to the last SUCCESSFUL digest rather than to a fixed one-business-day walk-back, which implies a small send ledger. Found by adversarial review 2026-07-29.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| C-39                         | **`fake-prisma` silently IGNORES unmodelled `where` keys rather than applying them.** `{status, site_id:'s-w', received_at:{gte}}` returns BOTH rows. Any filter added later to the digest or scanner will be GREEN in tests and WRONG in production — and given C-36/ADR-0066's site work, a site filter is exactly what someone adds next. Also: `pick()` does not route through `escalatedAtOf`, so `select:{escalated_at:true}` yields `undefined` for an omitting fixture where real Prisma yields `null` (equivalent under every current `!= null` read; diverges the moment someone writes `'escalated_at' in row` or `=== null`). Fix = make the fake THROW on an unmodelled where key. Found by adversarial review 2026-07-29.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| C-27                         | **DONE 2026-07-28 (ADR-0063, branch `feat/admin-equipment-screen`).** `/admin/equipment` shipped: list with site/category/status filters + search (all four in the URL), create, edit, and activate/deactivate, behind `requireAdmin()` re-checked in every handler with an `audit_log` row written in the same transaction as each mutation. Nothing is hard-deleted — the `[id]` route exposes NO `DELETE` at all, because `ap_equipment_links.equipment_id` is `onDelete: Restrict` and those rows are financial-approval evidence; `is_active=false` is the only removal, which is what `listSiteEquipment()` already filters on. `(site_id, display_name)` is now a real unique index (migration `20260813_adr0063_...`), promoting the seed script's idempotency key from convention to constraint — verified zero duplicate groups in prod first, since `migrate deploy` runs at container start. All fields incl. `site_id` stay editable even on cited assets — a site-LOCK was built and then REVERSED the same day when ADR-0046 Amendment 7 (PR #181) made the AP selector fleet-wide, killing the lock's premise and making it harmful (it would have made the most-cited assets the ones nobody could fix, blocking exactly the C-28 correction this screen exists for). Both halves recorded in ADR-0063 D4. Amendment 7 also means `is_active` is now the ONLY thing scoping the approver's picker, so deactivate/reactivate hits BOTH sites — see D4a. Latent: the uniqueness key is per-site while the picker is fleet-wide, so identical labels across sites could collide visually (zero today in prod); fix would be naming/grouping, NOT a global index. **The seed script is no longer the only write path** — it reverts to a bulk-import path for a refreshed workbook. NOT deployed: hand-off is the branch, unpushed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| C-28                         | **The equipment site mapping is coarse and known to be coarse (ADR-0062).** The SVdP machine list has NO `DR3 Eugene` facility and only 21 `DR3 Woodland` rows out of 554, so rows were mapped by JURISDICTION (California→woodland, everything else→eugene) per Bill's direction ("load all of this in for all sites — just no better way for now"). Consequence: Eugene's approver picker contains the unqualified OTR fleet and every SVdP Lane County facility; Woodland's contains Livermore + Stockton assets. **Open question: which Eugene-Oregon facility IS the DR3 Eugene operation?** (`Cleveland Warehouse` is the leading candidate — it has its own shear machine `EQ65` — but unconfirmed.) Refine when a real DR3-Eugene asset list exists; re-running the seed script is the update path. **Update 2026-07-29 (ADR-0046 Amendment 9):** this gap is now MEASURABLE and self-correcting at the edges — approvers hitting a missing asset file a tracked `ap_equipment_requests` row instead of mis-filing, so the open-request count per site is a direct read on how incomplete the seed is, and each resolution adds a real, crew-named asset to the registry. Also deferred there: a `location`/`facility` column so the picker can group by real facility (collides with hard rule #1 the moment a Stockton row renders).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| C-30                         | **`src/lib/ap/poll.test.ts` is a SECOND file with the C-29 5000ms-under-load fragility.** The case _"runApPoll — success > processes the fixture mailbox: 5 created + 1 quarantined…"_ failed with `Test timed out in 5000ms` during a full-suite run on 2026-07-28 that shared the box with a concurrent `next build` (load avg ~15). Re-run in isolation immediately after: **12/12 passed in 4211ms**, with the offending case taking **3889ms of its 5000ms budget even unloaded** — roughly 1.1s of headroom, so any CPU contention tips it over. Unlike C-29 this one looks purely like a budget problem rather than a possible state/ordering defect (the assertion never runs — the test never reaches it). Fix = raise the per-case timeout for the mailbox-fixture case, or find why a mocked-mode poll of 6 messages costs ~4s. Worth doing together with C-29 — a suite that goes red under load trains sessions to ignore red. Surfaced while building `/admin/equipment` (ADR-0063), on a branch touching **zero** AP code.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| C-26                         | **`CLAUDE.md`'s "done" bar cites a Playwright suite that does not exist.** The "What 'done' looks like" section requires `npx playwright test` green, but there is **no `playwright.config.*` and zero `*.spec.ts` in the repo** (verified 2026-07-28 via `git ls-files`); `npm run e2e` maps to `playwright test` with nothing to run. The only Playwright in the project is the MyMRC **scraper** (ADR-0009), which is app code, not a test suite. Coverage is vitest-only. Every session reads that bullet and either wastes a cycle looking for the suite or reports a green bar it never ran. Fix = either correct the CLAUDE.md bullet to vitest-only, or stand up a real e2e suite and keep the bullet. Surfaced while fixing the ADR-0017 user-list view-reset (2026-07-28).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| C-19                         | **Commodity-breakdown PDF has no download/delivery route.** `buildInvoiceCommodityBreakdownPdf` (`src/lib/commodity/fetch.ts`) is the ready entry point but no route serves the EOM attachment alongside the invoice (would touch shared routing/middleware — deferred out of the feature agents' scope).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | ADR-0041 amendment / rollup §10                                                                                                                                                                                                                                                                                                                                                                                                 | Add a download route (or fold the attachment into the invoice-detail surface) when the EOM commodity attachment goes live.                                                                                                                                                                               |
| C-34                         | ✅ **RESOLVED on integration 2026-07-29 — the page now exists.** Filed by the §1.7 digest agent, which correctly could not see the sibling worktree: it noted the digest's routing-coverage warning NAMES the table rather than linking a route that would 404. The §1.4/§1.6 config-screen agent built `/admin/ap/routing` + `/admin/ap/notifications` in the same parallel build, so the route is live and the warning can link it. **Residual:** the digest's warning text still names the table instead of hyperlinking — cosmetic, one-line, tracked here rather than silently closed. Original text retained:                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | **No `/admin/ap/routing` page.** ADR-0066 §1.4 makes `ap_approval_routing` the source of truth and the §1.7 digest NAMES every approver missing a row, but the pairs are still only editable in the DB. The digest warning deliberately does not hyperlink `/admin/ap/routing` (it would 404). Shape: mirror `/admin/equipment` — list + edit, `requireAdmin()` re-checked in the API, `audit_log` row in the same transaction. | ADR-0066 §1.7 build (2026-07-29)                                                                                                                                                                                                                                                                         | Deliberate: the digest surfaces the gap loudly today; the editor is the ergonomics follow-up. |
| C-40                         | **`can_resolve_equipment_requests` has no admin UI — it is a DB-only grant.** ADR-0046 Amendment 9 §2.5 gates `/admin/ap/equipment-requests` on this flag, seeded by the migration for Morena, Janette (Woodland) and Rick (Eugene). `/admin/users` does not render it (nor does `can_view_ap_history`, the flag it is modelled on — same residual, now doubled). Granting a fourth person, or revoking one, is a hand-written `UPDATE` against production. Fix = surface both flags on the user edit form, coerced manager-only exactly like `can_manage_rates`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | ADR-0046 Amendment 9 build (2026-07-29)                                                                                                                                                                                                                                                                                                                                                                                         | Deliberate for now: the three named managers are the whole intended audience and the ADR-0017 form was out of scope. Revisit the moment a fourth grant is needed.                                                                                                                                        |
| C-41                         | **The Amendment 9 escape-hatch email is not covered by an integration test.** `notifyEquipmentRequestCreated` is exercised only through its recipient resolver (`equipment-requests.test.ts`) and the decide-path wiring (`approvals.test.ts` asserts the request + link rows, not the send). The call site is fail-soft by design — `.catch(() => undefined)` — so a broken send is SILENT, which is precisely the ADR-0066 §B.5 failure class. Mitigations already in place: the recipient resolver can never return an empty set (it falls back to admins) and that fallback IS tested. Fix = a decide-level test asserting one `notifyStaff` call on the `ap_equipment_request` surface with the site-scoped recipients.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | ADR-0046 Amendment 9 build (2026-07-29)                                                                                                                                                                                                                                                                                                                                                                                         | Accepted residual: `fake-prisma` does not model the `user.findMany` reach query the resolver needs, so the assertion would test the fake, not the code. Worth doing alongside the C-39 fake-prisma hardening.                                                                                            |
| C-42                         | **The `ap_equipment_requests` worklist has no pagination or archive.** `listEquipmentRequests` returns the whole filtered set (deliberately mirroring ADR-0063 D2 — search, not pagination), oldest first. `?status=all` grows without bound. Zero rows today and the open queue is self-limiting (resolving one removes it), but the `all` view is the one that will eventually get long. Fix = cap or paginate the non-open views.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | ADR-0046 Amendment 9 build (2026-07-29)                                                                                                                                                                                                                                                                                                                                                                                         | Accepted residual: identical shape and identical reasoning to the equipment master's list.                                                                                                                                                                                                               |
| C-35                         | **AP morning digest resolves second-approval routing per row (N+1).** `buildApMorningDigest` calls `resolveSecondApproval` once per `pending_second_approval` invoice, to keep ONE definition of "who owes this signature" (re-deriving it in the digest is the exact drift that caused the ADR-0066 outage). Bounded by design — Check A found a zero-row backlog. If the backlog ever runs to dozens, batch the resolver rather than inlining the query.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | ADR-0066 §1.7 build (2026-07-29)                                                                                                                                                                                                                                                                                                                                                                                                | Accepted residual: correctness over a query count on a handful of rows.                                                                                                                                                                                                                                  |

## 4 — §8.2 (unblocks the moment O-2 lands)

1. ADR-0048 D4 promotion of June + July + Terex against real bytes (checksums in rollup §7.4).
2. Full-file parser fuzzing; reconcile the resolver's inferred row-2 label rules (only `inb_trans_charges` is confirmed) + DAY-grid stride (cotton col-68 anchor is proven; blocks 1–8 inferred).
3. Woodland June close-balance assertion (= **3,977** — corrected from the buggy
   4,062; the workbook grid double-counted the DAY23 non-program row, ADR-0037).

## Done

- **C-27 — DONE 2026-07-28 (ADR-0063).** The `equipment` master is maintainable
  from the UI: `/admin/equipment` (list + site/category/status filters + search,
  all URL-held), `/admin/equipment/new`, `/admin/equipment/[id]` (edit +
  activate/deactivate), `POST /api/admin/equipment` and
  `PATCH /api/admin/equipment/[id]`. Admin-only, re-gated in every handler,
  every mutation audited in-transaction. Deactivate is the only removal and the
  `[id]` route ships no `DELETE` handler at all — `ap_equipment_links` are
  financial-approval evidence and the FK is `onDelete: Restrict`.
  `(site_id, display_name)` became a real unique index, so the ADR-0062 seed
  script's idempotency key is now enforced rather than assumed and the script
  stops being the only write path. **Still open alongside it: C-28** — the
  coarse jurisdiction→site mapping is unchanged by this work; it is now
  _editable by hand_, which is a mitigation, not a fix. **Not deployed** —
  delivered as the unpushed branch `feat/admin-equipment-screen`.

- **S-6 — DONE 2026-07-21 (Mary answered, rollup §8/§13).** All GP identifiers
  now confirmed: OR customer ID = **`MRCL001`** (same as CA — §8 Q1); Woodland PO
  suffix **`DR3 W`** (with space); Eugene PO suffix **`DR3 OREGON`** (spelled out,
  spaces — NOT `DR3E`/`DR3O`). Transportation/collection POs are kind-derived
  (`M/DD/YY TRANS` / `M/DD/YY TRANS OR` / `M/YY OR COLLECTIONS`). Seeded in
  `seedGpSiteBillingConfig` (the `update` branch now re-applies them, correcting
  rows previously seeded `DR3W`/null); `buildPoNumberForKind` builds them per §6.
  See ADR-0041 amendment + `src/lib/invoices/gp-identifiers.ts`.

- **O-5 — DONE 2026-07-16 (Bill: skip, Option C).** No Eugene June backfill; Rick's 7/20 iPad go-live starts a clean forward-only ledger (Eugene lacks Woodland's billing complexity, so the shadow-billing-parity rationale doesn't apply).

- **C-16 — DONE 2026-07-16 (office dark-theme sweep executed).** Operator
  directive (Bill): "everything goes to the new look except the floor iPads."
  Repainted every remaining green office/manager surface to the Vision
  deep-space theme (`dr3-space`/`dr3-mist`/`dr3-cyan`/`dr3-steel`) following the
  AP reference (PR #99), as an in-place token swap (the optional `office-shell`
  extraction from VisionShell was not needed for the sweep goal and is deferred).
  Surfaces: all `/dashboard/[site]/*` pages + clients (cor, equipment, invoices,
  invoices/[id], loads-inventory, ops, yard), `/dashboard/ops/digests`,
  `/admin/processed-units`, `/admin/production-report`, `/bonus/amendments`, the
  `/login` locale picker, and the app-global chrome (`layout` themeColor,
  `global-error` fallback, the `UpdatePrompt` banner CTA). `/login` was confirmed
  office-only (Entra SSO door; the floor PIN path is under `/operator`), so it
  goes dark. The floor (`/operator/*`) and the COR PDF renderer stay green per
  ADR-0008. A static sweep test (`office-dark-theme-sweep.test.tsx`) now guards
  the "no green office pages" invariant. See the ADR-0051 post-acceptance note.

- **O-9(b) — DONE 2026-07-15 (floor stays GREEN).** Operator decision: "keep
  the floor green." The warehouse-floor iPad surfaces (`/operator/*`) keep the
  ADR-0008 green theme for sunlight/glare readability; the deep-space theme
  remains office/manager-only per ADR-0051. O-9 is now fully closed — (a)
  site tag required shipped same day (PR #105), (b) settled here.

- **O-9(a) — DONE 2026-07-15 (site tag REQUIRED on decisions).** Operator
  directive: "make the site tag required on decisions." Enforced service-side
  (`assertDecisionSite` → `ApSiteRequiredError` 400 before any state change),
  route-side (resolve + refuse pre-CAS), and in the queue UI (required select
  - client guard). ADR-0046 post-go-live amendment note. Only O-9(b) (floor
    iPad theme) remains open above.
- **C-17 — DONE (shipped in the 7/15 AP overhaul).** The decision-mail resend
  path exists end-to-end: `Resend` button in the queue detail →
  `/api/ops/ap/[id]/resend`. Register row was stale.

- **O-1 — DONE 2026-07-15 (AP IS LIVE).** Operator order same day as the
  validation pass: test data purged (3 requests: DB rows, 7 R2 objects, 3
  mailbox emails; audit rows kept) and `ap_notify` flipped to **live at BOTH
  sites** (audited under Bill's admin user; criteria note cites the ADR-0046
  validation record + PRs #98–#102). Mary (`mary.scott@svdp.us`) active in
  `ap_decision_recipients`; approver roster: Morena, Rick, Janette, Kelsey
  (auto-expires 8/8 — extended one week from 8/1 on 2026-07-19, seeded in
  `AP_APPROVERS`). From now on: new-invoice alerts go to the real roster,
  decision mail to the forwarder + Mary CC — no [PILOT] banner. Rollback =
  flip both rows back to pilot on /admin/rollout, one audited action each.

- **O-0 — DONE 2026-07-14.** Bill added `dr3-vision@svdp.us` to the
  `dr3-vision-scoped@svdp.us` RAOP scoping group (Exchange device-code session
  from the workspace host — pwsh 7.4 + ExchangeOnlineManagement now installed
  at `~/.local/pwsh` for future admin one-offs). After propagation the probe
  cleared (201), `M365_MAIL_FROM_ADDRESS` was restored to `dr3-vision@svdp.us`
  on CHAD, app recreated, and a live test report delivered from the proper
  sender (delivered 1). AP mail keeps sending from `approvals-dr3@svdp.us` as
  designed. The 2026-07-10 mitigation is fully unwound.
