# ADR-002: Host the NestJS API on Vercel Serverless

> **Superseded for production by ADR-009** ([ADR-009-SELF-HOSTED-FREE-TARGET.md](ADR-009-SELF-HOSTED-FREE-TARGET.md), 2026-11-05). This body is retained as history. Cutover to the self-hosted target is blocked until ADR-009's two owner preconditions are recorded.

- **Status:** Accepted
- **Decision owner:** BrightPath product owner
- **Confirmed:** 2026-09-04
- **Supersedes:** Render/Docker as the BrightPath production API host

## Context

BrightPath previously deployed the NestJS API to Render. The repository later
migrated the API to Vercel serverless, added the serverless entry points, and
removed `render.yaml`. Several dated launch, sprint, and handover documents
still describe the former Render environment. Those documents are historical
evidence; treating them as current instructions creates contradictory build,
deployment, monitoring, and recovery paths.

The product owner confirmed on 2026-09-04 that Render is no longer used and
Vercel is the intended production host.

## Decision

The canonical production runtime for `backend/` is **Vercel serverless**. The
canonical public API origin is:

```text
https://brightpath-backend-delta.vercel.app
```

The application continues to use Supabase PostgreSQL and Supabase Auth. Docker
remains part of local, isolated verification; it is not the production host.

Current deployment, health, configuration, monitoring, and recovery guidance
MUST target the Vercel backend unless a later accepted ADR explicitly replaces
this decision. Render URLs and procedures MAY appear only in artifacts clearly
labelled as historical evidence.

## Consequences

- Backend builds and smoke tests must exercise the Vercel serverless entry and
  exact deployed artifact.
- Runtime assumptions must account for disposable instances, bounded execution
  time, cold starts, and the absence of process-local durable coordination.
- The checked-in per-minute and hourly cron schedules require a Vercel plan
  that supports more-than-daily jobs (currently Pro or Enterprise), or an
  explicitly approved replacement scheduler. Vercel Hobby rejects those
  expressions at deployment; see the official
  [Cron Jobs limits](https://vercel.com/docs/cron-jobs/usage-and-pricing).
- Durable queues, throttling, idempotency, and cache state must live in shared
  infrastructure rather than process memory. Vercel likewise directs services
  to keep shared state outside an instance; see its
  [Fluid compute service guidance](https://vercel.com/kb/guide/vercel-services-fluid-compute).
- Production monitoring and rollback must use Vercel deployment identities and
  promotion/rollback controls.
- Portal browser code uses the same-origin `/api` BFF path required by ADR-005;
  it must not be configured with the backend's absolute cross-origin URL. The
  Vercel rewrite/server-side BFF upstream is bound to the exact approved
  backend deployment or custom API domain. Flutter and approved non-browser
  clients use the profile's authenticated Vercel API origin. Marketing uses
  only the public operations assigned to its own origin/profile.
- Old Render status reports remain useful historical observations but are not
  current runbooks, availability evidence, or authority for new changes.

## Acceptance criteria

- **HOST-AC-001 — Artifact identity:** production and preview health evidence
  exposes the exact immutable source/deployment identity and the release check
  compares it with the approved artifact. `unknown`, a package marketing
  version, or a floating alias alone is not evidence.
- **HOST-AC-002 — Platform admission:** checked-in function duration, memory,
  cron frequency, route, bundle, and runtime settings are validated against the
  intended Vercel plan before promotion. An owner-gated plan fact remains open;
  it is not guessed from a successful local build.
- **HOST-AC-003 — Truthful dependency health:** every named dependency check
  probes the dependency it names. A process-local cache cannot report a
  nonexistent Redis service as healthy.
- **HOST-AC-004 — Disposable-instance safety:** no authorization, queue,
  idempotency, throttling, event delivery, lock, or recovery guarantee relies
  on one Vercel instance's memory or lifetime.
- **HOST-AC-005 — Recovery completeness:** rollback evidence binds the promoted
  deployment and separately reconciles active cron configuration, migrations,
  clients, monitoring, and any forward-recovery work.
- **HOST-AC-006 — Live evidence:** health and critical synthetic journeys are
  observed through the declared risk window with thresholds, ownership, and
  an abort/containment action; HTTP 200 by itself is insufficient.

## Verification and recovery

Repository verification covers the serverless build, API contract, and local
behavior. A production claim additionally requires a health/synthetic result
bound to the exact Vercel deployment and observation window.

Rollback promotes the last known-good immutable Vercel deployment or deploys a
reviewed revert. Vercel Instant Rollback does not update active cron jobs, so
the operator must also reconcile and verify the intended cron configuration;
see Vercel's [rollback warning](https://vercel.com/docs/cron-jobs/manage-cron-jobs#rollbacks-with-cron-jobs).
A future move away from Vercel requires a new ADR, compatible migration and
coexistence plan, rehearsed rollback/forward recovery, updated clients and
monitoring, and owner approval before production changes.
