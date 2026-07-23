---
name: prod-triage
description: Pull what real users are actually hitting — top Sentry production errors and PostHog failing journeys/console errors — and turn them into detection input for the audit loop. Use at the START of a masterpiece round (so the round hunts observed failures, not just grep-derived ones), after any deploy, or when Milton asks "is prod healthy".
---

# prod-triage — observed prod failures as detection input

Greps find latent bugs; prod telemetry finds the ones USERS are hitting today.
A masterpiece round should consume both. All tools here are read-only.

## Step 1 — Sentry: top unresolved errors

Use the claude.ai Sentry MCP (load via ToolSearch: `search_issues`,
`search_events`, `find_projects` — batch one select). Pull:
- unresolved issues, last 7d, ordered by event count, top 10;
- for each: title, culprit frame, count, first/last seen, affected users.

Classify each: NEW since the last deploy (regression candidate — highest
priority) vs long-standing (latent). Map the culprit file to the owning
surface (backend module / portal page / edge function).

## Step 2 — PostHog: failing journeys + console errors

Use the claude.ai PostHog MCP (`exec` / query tools; project 418139, UTC).
Useful pulls:
- `$exception` / console-error autocapture events, last 7d, grouped by
  `$current_url` + message, top 10;
- funnel drop-offs on the money paths (login → dashboard; invoice → payment
  initiation → completion) — a step with an anomalous drop is a finding lead
  even without an exception;
- 4xx/5xx-adjacent events if API-error capture events exist.

## Step 3 — Reconcile and emit detection input

Cross-reference: a Sentry error whose URL also shows a PostHog funnel drop is
a CONFIRMED user-facing failure — top of the list. Emit a candidate table in
the audit-round format (file/area, severity by user-impact, evidence:
counts + links) ready to hand to verification agents. Do NOT fix from
telemetry alone — every candidate still goes through the code-level
refute-by-default verify (telemetry says WHAT hurts, the code says WHY).

## Caveats

- Both MCPs are interactively-authenticated — in a headless/cron run they may
  be absent; report "telemetry unavailable" rather than guessing.
- Sentry release tagging may lag deploys; "new since deploy" needs the deploy
  time from Vercel MCP (`list_deployments`), not assumptions.
