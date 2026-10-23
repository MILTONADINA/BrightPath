# LB-26 — Telemetry and diagnostics inventory

| Field | Value |
| --- | --- |
| Decision IDs | Census LB-26; `PRODUCT_SPEC.md` row `OWNER-TELEMETRY-001`; rows `BP-OPS-SIGNAL-001`, `BP-CRASH-EVENT-001`, `BP-ANALYTICS-EVENT-001`, `BP-SESSION-REPLAY-CAPTURE-001` |
| Accountable | Product, privacy, security and operations owners (the owner today); retention needs LB-08 counsel |
| Status | OPEN |
| Unblocks | Portal and backend deployment configuration, a pruned CSP, the LB-08 subprocessor list, and the operational signals LB-33 needs |

## Question

Which signals may the first release transmit, to whom, for how long, and with
which kill switch?

## What the code does today (at `e75af030d`)

| Source | Behaviour | Where |
| --- | --- | --- |
| Portal Sentry (`@sentry/browser`) | Starts whenever `VITE_SENTRY_DSN` is set; scrubs user email and IP and email/phone/password contexts; no replay | `apps/portal/src/main.tsx`, `apps/portal/src/lib/monitoring/sentry.ts` |
| Old portal Sentry file with session replay | Imported by nothing (dead code) | `apps/portal/src/lib/sentry.ts` |
| PostHog | Starts whenever `VITE_POSTHOG_KEY` is set; masks text, autocaptures with an ignore list, carries a session-recording configuration, persists in localStorage and a cookie | `apps/portal/src/lib/posthog.ts` |
| Web vitals | Sends to the first-party `/api/analytics/web-vitals` endpoint by `sendBeacon` in production builds | `apps/portal/src/lib/web-vitals-reporting.ts` |
| Optional LogRocket, Datadog RUM, Bugsnag initializers | Dynamic imports that only run when configured | `apps/portal/src/lib/monitoring/providers/init.ts` |
| Backend Sentry (`@sentry/node`) | Starts when `SENTRY_DSN` is set; scrubs email and IP | `backend/src/common/monitoring/sentry.service.ts` |
| Marketing site | No analytics SDK | `apps/marketing/src` |

## Options

| Option | Consequence |
| --- | --- |
| **A. Operational signals only** | Backend logs and metrics on Vercel; scrubbed backend error reports (`BP-CRASH-EVENT-001`); first-party web-vitals aggregates without user identifiers. Portal Sentry and PostHog keys stay unset, their hosts leave the CSP, and the dead initializers are deleted |
| B. A plus portal Sentry | Browser errors from staff devices, with no breadcrumbs of form input and no replay; adds a browser-side subprocessor flow |
| C. Product analytics and replay | Needs consent, a minors and sensitive-data assessment and the replay controls of `BP-SESSION-REPLAY-001`, which says no first-pilot dependency may need replay. Not for the first release |

## Recommendation

**Option A.** The release needs to detect and recover failures
(`BP-OPS-TELEMETRY-001`), and server-side evidence covers that without sending
staff behaviour or school content to third parties. Retention follows counsel
(LB-08); the kill switch for each provider is removing its environment key.

## Until decided

No optional analytics, diagnostic or replay transmission (`OWNER-TELEMETRY-001`).
Missing operational-signal evidence blocks the release.

## How to answer

"Telemetry: Option A" (or B).
