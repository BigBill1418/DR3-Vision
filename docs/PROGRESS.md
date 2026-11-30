# Progress

## 2026-11-30 — Cron daemons get error capture and heartbeats (ADR-0146)

### Completed
- Shipped `scripts/cron-observability.mjs`, a dependency-free reporter that sends failed fires, fatal exits and uncaught
  exceptions from every cron daemon to GlitchTip, tagged by `component=cron`, `job` and `kind`, with the deployed build
  sha as release and `NODE_ENV` as environment. It posts an envelope over `fetch`, no-ops when `GLITCHTIP_DSN` is unset,
  and never throws.
- Cron events run through the app's own `scrubEvent`, compiled standalone at image build (`tsconfig.observability.json`,
  `npm run build:observability`, plus a CI step); if that bundle cannot load, only job, kind and error type are sent.
- `scrubText` now strips database payloads first — Prisma invocation argument dumps and Postgres `DETAIL:`/`parameters:`
  tails — and cron events keep only the HTTP status of internal-route failures.
- Every cron compose service loads `obs.env` (`GLITCHTIP_DSN`, `GLITCHTIP_HEARTBEATS`); the sub-daily crons beat a
  GlitchTip Heartbeat monitor after each successful fire.
- Server-side GlitchTip events now carry the build sha as release instead of `dev`.
- Coverage in `src/__tests__/cron-observability.test.ts` for event shape, a realistic Prisma invocation error carrying an
  email and a name that must not reach the event, Postgres `DETAIL`, the fail-closed path, and the compose/script wiring.

### Decided
- ADR-0146: crons reuse the app's scrubbing rather than a parallel implementation, and fail closed — a thin event is
  better than a leaked payload.
- Heartbeats go through GlitchTip Heartbeat monitors, not Sentry check-ins: the deployed GlitchTip accepts and discards
  check-ins (verified live).

### Next
- Watch the new cron events and heartbeat monitors across the next scheduled fires, and work the OPEN-ITEMS follow-up
  opened by ADR-0146.

## 2026-11-07 — Woodland self-approval written up; guardrail docs resynced

### Completed
- Incident note for the Woodland held count approved from the account that entered it, filed under `docs/incidents/`
  with its timeline corrected to the real merge times.
- ADR-0072, the changelog and OPEN-ITEMS resynced with the shipped link-floor-pin changes, including a correction to
  the existing changelog entry.

### Decided
- The self-approval is documented as an ADR-0072 four-eyes gap rather than as a one-off operator mistake, so the
  fix and the write-up point at the same guardrail.

### Next
- Work the OPEN-ITEMS follow-up opened by the incident note.
