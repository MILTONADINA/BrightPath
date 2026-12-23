# b86 cloud: Direct messages: prove the two-party audience row (spec 31 FR-027, item P5-47)

Base branch: chore/b85-cloud-base-20261222
Deliver by pushing ONE new branch named feature/cloud-direct-message-proof-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read docs/evidence/cloud-tasks/b86-cloud-RULES.md first (on branch chore/b86-cloud-briefs-20261222).

Earlier work: tests exist in `backend/src/messages/FR-027.BP-MESSAGE-DIRECT-001.spec.ts` and `backend/src/record-boundaries/messages/FR-027.v1-disabled-guards.spec.ts`; every title is NOT_PROVEN.

## What exists today (at 584e3b74ee)

- `backend/src/messages/FR-027.BP-MESSAGE-DIRECT-001.spec.ts:97-222` covers unrelated recipient, blocked participant, duplicate and lost send, unsafe markup and unconfirmed attachment with mocked storage; no independent proof was recorded.
- The send path is `backend/src/messages/messages-send.service.ts`.

## Spec

SPEC: features/feature-31-record-boundaries.md | existing: FR-027 (BP-MESSAGE-DIRECT-001)

## Acceptance criteria

AC1. Each hazard FR-027 names (unrelated relationship, blocked participant, revoked participant, duplicate send, lost response, unsafe content, attachment failure) has one test whose title carries FR-027, and each fails when its guard is removed (mutation: fail line, then pass line). A hazard with no guard is a finding, built only if the fix is inside your lane.

AC2. Persistence on an in-process PostgreSQL replaying the migration chain: a duplicate and a concurrent replay leave one message row and one notification record; a refusal leaves none. The test fails when the unique key or the refusal is removed.

AC3. Tenant and school: sender and recipient of another tenant or another school are refused with a code that names no party; each predicate removed once fails a test.

AC4. NOT_PROVEN is removed only from titles whose behaviour your proofs cover; the enablement part (disabled in the first profile) stays stated as such.

## Lane (the only files you may change)

- `backend/src/messages/FR-027.*`
- `backend/src/record-boundaries/messages/FR-027.v1-disabled-guards.spec.ts`
- `backend/src/messages/direct-message-proof*`
- `docs/evidence/cloud-direct-message-proof-report.json`

Another cloud agent holds `messages-send.service.ts`, `messages-send*.spec.ts`, `conversation-participants*` and `FR-029.*`: read them, mutate only to prove and restore exactly, never commit a change to them. A fix they need goes under `owner_must_add` with file, line and the exact change.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter backend exec jest src/messages/FR-027.BP-MESSAGE-DIRECT-001.spec.ts --maxWorkers=2
pnpm --filter backend exec jest <your new spec under src/messages/> --maxWorkers=2
pnpm --filter backend exec tsc --noEmit --incremental false
```

One spec file per command; the type check once, at the end (`NODE_OPTIONS=--max-old-space-size=16384` if it runs out of memory).

## Must not

- No Docker, no `.env` file, no secret.
- No pin, baseline, generated file (`backend/openapi.json`, `packages/**`, operation catalogue), script, workflow, inventory or `app.module.ts` change.
- No cast or suppression; no operation enabled or admitted; no stored row moved or rewritten.

## Report

Commit `docs/evidence/cloud-direct-message-proof-report.json`: verdict (DONE or PARTIAL); spec_map with criterion, clause, test, red, green, code; changed_assertions; commits; owner_must_add; not_done.

## RAG hits (repository references, filled in by hand from the code at 584e3b74ee)

- backend/src/messages/FR-027.BP-MESSAGE-DIRECT-001.spec.ts:97
- features/feature-31-record-boundaries.md:121
