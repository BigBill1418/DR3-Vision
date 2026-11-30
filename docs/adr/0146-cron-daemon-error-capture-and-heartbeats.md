# ADR-0146 — Cron daemons report failures to GlitchTip; sub-daily crons beat a heartbeat

- **Status:** Accepted 2026-11-30 (Pacific). Bill approved closing the fleet error-capture gaps 2026-11-30.
- **Extends:** ADR-0022 (GlitchTip error reporting) and its Amendment 1 scrubbing policy, which this ADR also
  tightens for database messages (D4). Same failure class as ADR-0092 ("a cron that fails silently forever").

## Context

The noc-master visibility audit of 2026-11-30 (Jesse, `docs/fleet-visibility/COVERAGE.md`) found that the app
reports to GlitchTip project 26 (152 events in 30 days) but none of the cron containers had a DSN, and no cron
script called Sentry. Each daemon catches a failed fire, logs it to its own container and retries, so a
per-fire HTTP 500, a 401 from a rotated token, or a Prisma error reached nobody unless someone read
`docker logs`. The runner image carries only the Next standalone bundle (no `@sentry/node`), and the daemons are
dependency-free on purpose so a broken package cannot stop the payroll and AP crons.

The same audit read the release on project-26 events: 86 of 121 in 30 days carried release `dev`. The server
init read `process.env['GIT_SHA']`, which is unset in production; the browser already used the inlined
`DR3_BUILD_SHA`.

## Decisions

- **D1 — one reporter, `scripts/cron-observability.mjs`.** Every cron script imports it and calls
  `reportCronFailure(err)` in its per-fire catch and `await reportCronFailure(err, 'fatal')` before its fatal
  `process.exit(1)`. When `GLITCHTIP_DSN` is set it also installs an `uncaughtException` handler that reports,
  prints and exits 1 (Node's own behaviour, plus the report). It posts one Sentry envelope with `fetch`; no SDK.
  Without a DSN every export is a no-op and no hook is installed. A report never throws and waits at most 3 s.
- **D2 — event shape.** Tags `component=cron`, `job=<script name without -cron>`, `kind=fire-failed|fatal|uncaught`;
  `release` = the sha in `/app/.build-info.json` (the same sha `/healthz` reports); `environment` = `NODE_ENV`;
  `server_name` = `dr3-vision-cron`; fingerprint `['dr3-cron', job, kind]` so a failing poll is one issue, not one
  per distinct response body. `fire-failed` is level `warning` and is limited to one event per job per 30 min
  (the count of dropped reports rides the next event as `dropped_by_limit`); `fatal`/`uncaught` are `error`.
- **D3 — same scrubbing as the app.** The event is built from an allowlist (no request, user, extra, contexts,
  breadcrumbs or frame vars) and then passed through the app's own `scrubEvent`, compiled at image build by
  `tsconfig.observability.json` into `dist/observability/` (third standalone compile; CI runs it as
  `npm run build:observability`). If that module cannot load, the reporter fails closed: job, kind and error
  type only, never the message.
- **D4 — database messages.** `scrubText` (app and crons) now first cuts database payloads: a Prisma
  "Invalid `prisma.x.y()` invocation" block keeps the call site and its final summary line and drops the echoed
  argument object; a Postgres `DETAIL:` / `Key (…)=(…)` / `Failing row contains` / `parameters:` tail is cut.
  The email/digit/token rules cannot catch names, and these blocks print names, phones and amounts.
- **D4a — no response bodies.** The thin daemons throw `HTTP <status>: <body>`; the body is an internal route's
  reply and can name staff or vendors. The cron event keeps `HTTP <status> [response body withheld]` only; any
  other message is cut to its first line (Prisma invocation messages excepted, which D4 reduces).
- **D4b — not adopted here: a token-level deny-by-default rewrite of `scrubText`.** Proposed during review
  (every whitespace token holding `@`, `=`/`:` values, quotes, 4+ digit runs or key-name substrings is redacted).
  It is stronger, but it changes the app's event titles and grouping in project 26 and every pinned
  ADR-0022 Am.1 test, so it needs its own ADR and review rather than riding the cron change.
- **D5 — DSN to every cron.** Each cron service in `docker-compose.yml` loads `obs.env` (optional, as the app
  does), which holds `GLITCHTIP_DSN` (project 26) and `GLITCHTIP_HEARTBEATS`. A wiring test fails if a cron
  service lacks it or its script never calls the reporter.
- **D6 — no Sentry check-ins; GlitchTip heartbeats for sub-daily crons only.** GlitchTip 7.0.0 answers a
  `check_in` envelope item with 200 and discards it (`IgnoredItemType` in `apps/event_ingest/schema.py`; probed
  on the live server 2026-11-30, nothing stored). It does have Heartbeat uptime monitors, but their interval is
  capped at 86400 s, so a daily cron has no slack and a weekly one cannot be expressed. Heartbeat monitors exist
  for the five crons that fire at least hourly, beaten by `reportCronSuccess()` after a successful fire only:
  `ap-poll`, `workbook-sync`, `inventory-pool-check` (10 min, interval 1800 s), `doc-ingest-sweep` (15 min,
  2700 s), `mymrc` (hourly scrape, 10800 s). The map `job=endpoint-id` lives in `obs.env`
  (`GLITCHTIP_HEARTBEATS`), not in this public repo: the endpoint id is the only credential on that route.
  Daily and weekly crons rely on failure capture plus the existing watchdogs (ADR-0092 sweep, ADR-0019.4).
- **D7 — routing is not decided here.** GlitchTip has no alert rules for project 26 or its monitors; who is
  told about a new cron issue or a down heartbeat is the fleet alerting work (noc-master, Watch).
- **D8 — server release.** `glitchTipInitOptions()` reads `GIT_SHA ?? DR3_BUILD_SHA ?? 'dev'`, so server events
  carry the build sha like browser events do.

## Consequences

- A cron failure is visible in GlitchTip project 26 within seconds, tagged by job, with the deployed sha.
- Every cron script now imports one sibling module. It imports only Node built-ins, so the "no Prisma, no tsx"
  property of the thin daemons holds.
- `sentry.ts` must stay free of `@/` imports (it is compiled standalone); CI's `build:observability` step
  catches a break before merge.
- The `ap-poll` and `workbook-sync` services are behind compose profiles; a deploy that does not name the
  profile leaves the running containers on the old image until they are recreated with it.
