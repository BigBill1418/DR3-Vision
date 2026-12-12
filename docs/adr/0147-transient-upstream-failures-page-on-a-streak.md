# ADR-0147 — AP poll and MyMRC contract-drift pages wait for a failure streak

- **Status:** Accepted 2026-12-12 (Pacific). Weekly ntfy audit (noc-master ADR-0037 re-grade), Bill's instruction
  "run through the NTFY audit and fix what needs fixing".
- **Amends:** ADR-0046 (AP poll run-failure page) and ADR-0130 §6 / ADR-0133 (MyMRC `contract_drift` grade).
  Follows the streak pattern ADR-0133 already applies to the MyMRC `error` kind.

## Context

Two `dr3-vision-system` pages in the week to 2026-12-12 failed ADR-0037 Q3 ("has the system tried to self-heal
first?"):

- **AP poll error**, `high`, 2026-12-11 19:01 PST. One `GET .../messages/delta → HTTP 502` from Graph. The poll runs
  every 10 min and the next run was `ok`; the `ap_poll_runs` ledger holds exactly one non-ok run that evening. The
  page fired on the first failure of any kind. The same ledger shows the case that must still page: 2026-11-12
  09:51 to 2026-11-13 03:21 PST, ~100 consecutive `error` runs.
- **MyMRC portal contract drift**, `high` x2, 2026-12-06 00:01 PST. Woodland `processed` and `outbound` each got
  one "getItems: response body was not JSON" at the 00:00 run, under per-feed fingerprints, so one portal hiccup
  was two pages. Both feeds were `ok` at 01:00. Drift had paged on its leading edge (ADR-0038 `decidePage`).

## Decisions

- **D1 — AP poll `error` pages on the 3rd consecutive failed run** (`AP_POLL_ERROR_PAGE_AFTER`,
  `decideApPollFailurePage` in `src/lib/ap/poll.ts`). The streak is read from `ap_poll_runs` (most recent first,
  stopping at the first `ok`), so it survives the cron process being recreated. Three failures is about 20 min of
  outage, inside the 45 min deadman. The page title is "AP poll failing" and the body carries the streak; priority
  `high`, fingerprint `ap-poll-error`, 30 min cooldown, unchanged. Runs below the threshold log a warning and are
  still recorded in the ledger and reported to GlitchTip (ADR-0146). `auth_failed` keeps its leading-edge page: a
  rejected credential does not heal by retrying.
- **D2 — MyMRC `contract_drift` pages on the 2nd consecutive drift run of a site+feed** (`DRIFT_PAGE_AFTER`,
  `decideDriftPage` in `src/lib/mymrc/sync.ts`), and the fingerprint is per site, `mymrc-contract-drift:<site>`.
  Every feed reads the same portal, so the sibling feeds of one portal change fall inside the 24 h cooldown of the
  first page. Grade (`high`, 24 h) is unchanged. The cost is one hour of delay on a real drift for a system that
  bills monthly.
- **D3 — no recovery page.** The ledger and `/admin/mrc-scrape/status` show recovery; ADR-0037 keeps "it is fine
  again" off the phone.

## Alternatives considered

- **Classify the error (retry 5xx/429 inside the tick, page on anything else).** Rejected: a contract break from
  Graph can arrive as an unexpected status too, and the streak covers both without guessing which errors are
  transient.
- **Downgrade the first AP failure to `default`.** Rejected: a default push is still a buzz for a failure that
  heals in ten minutes.

## Consequences

- A single upstream 5xx or a midnight portal hiccup is a ledger row and a log line, not a page.
- A real AP outage pages ~20 min after it starts instead of ~0 min; the deadman remains the backstop.
- Tests: `src/lib/ap/poll.test.ts` (no page at streak 1 and 2, `high` at 3, auth on first failure) and
  `src/lib/mymrc/sync.test.ts` (no page on the first drift, one per-site page on the second).
