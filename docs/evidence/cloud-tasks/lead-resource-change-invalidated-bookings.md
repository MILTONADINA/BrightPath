# b86 cloud: Academic resources: an in-use change reports the future bookings it invalidates (spec 31 FR-038, item P5-47)

Base branch: chore/b85-cloud-base-20261222
Deliver by pushing ONE new branch named feature/cloud-resource-change-invalidated-bookings-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read docs/evidence/cloud-tasks/b86-cloud-RULES.md first (on branch chore/b86-cloud-briefs-20261222).

Earlier work: the deny-by-default half is built and tested (`backend/src/academic-versions/FR-038.no-silent-booking-change.spec.ts`); its note that no booking store exists is out of date.

## What exists today (at 584e3b74ee)

- `backend/src/academic-versions/FR-038.BP-ACADEMIC-RESOURCE-VERSION-001.spec.ts:17-21` and `FR-038.no-silent-booking-change.spec.ts:25` mark the row NOT_PROVEN because invalidated future bookings could not be reported.
- `public.timetable_reservations` now holds dated reservations with `resource_kind` (`room`, `resource`, `staff`, `cohort`), `resource_id`, `during` and `released_at` (`supabase/migrations/20261110124353_timetable_versions_tables.sql:341-360`).
- `academic_resource_versions` identifies a resource by `resource_key` within tenant and organisation (`backend/prisma/schema.prisma:21801`). Confirm from the timetable writers that a reservation of a room or resource carries that key; if it carries some other id, stop and report the gap with file and line.

## Spec

SPEC: features/feature-31-record-boundaries.md | write first: which changes of a resource version invalidate a future booking, what is returned, and that the booking is never rewritten (FR-038, BP-ACADEMIC-RESOURCE-VERSION-001)

## Acceptance criteria

AC1. The clause is written in feature 31 before the code. It names each invalidating change from the fields that exist (availability, capacity, kind, status, expired or unverified safety assertion) and says how each is judged. Where judging needs a value the schema does not hold, the booking is listed as needing revalidation, not passed.

AC2. Superseding a resource version returns the future, unreleased reservations of that resource in the same school that the change invalidates, each with its timetable version, slot and interval. Past and released reservations are never listed. One test per case, each failing before the code.

AC3. A change that invalidates nothing returns an empty list; a replay of the same intent returns the same version and the same list. Tests fail before the code.

AC4. Nothing is rewritten: no reservation, timetable version or slot is updated or deleted; a test counts the writes and fails when one is added.

AC5. Tenant and school: a reservation of another tenant or another school is never listed; each predicate removed once fails a test. A list longer than 100 is bounded and says so.

AC6. With the existing tests, the FR-038 titles that are now proven lose NOT_PROVEN; a clause still unproven keeps it, with the reason.

## Lane (the only files you may change)

- `backend/src/academic-versions/academic-resource-version*`
- `backend/src/academic-versions/FR-038.*.spec.ts`
- `features/feature-31-record-boundaries.md`
- `docs/evidence/cloud-resource-change-invalidated-bookings-report.json`

Read timetable tables only; do not edit `backend/src/timetable/**`. A response field changes the OpenAPI document: list that for the regeneration owner.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter backend exec jest src/academic-versions/FR-038.BP-ACADEMIC-RESOURCE-VERSION-001.spec.ts --maxWorkers=2
pnpm --filter backend exec jest src/academic-versions/FR-038.no-silent-booking-change.spec.ts --maxWorkers=2
pnpm --filter backend exec tsc --noEmit --incremental false
```

One spec file per command; the type check once, at the end (`NODE_OPTIONS=--max-old-space-size=16384` if it runs out of memory).

## Must not

- No Docker, no `.env` file, no secret.
- No pin, baseline, generated file (`backend/openapi.json`, `packages/**`, operation catalogue), script, workflow, inventory or `app.module.ts` change.
- No cast or suppression; no operation enabled or admitted; no stored row moved or rewritten.

## Report

Commit `docs/evidence/cloud-resource-change-invalidated-bookings-report.json`: verdict (DONE or PARTIAL); spec_map with criterion, clause, test, red, green, code; changed_assertions; commits; owner_must_add; not_done.

## RAG hits (repository references, filled in by hand from the code at 584e3b74ee)

- features/feature-31-record-boundaries.md:134
- supabase/migrations/20261110124353_timetable_versions_tables.sql:341
