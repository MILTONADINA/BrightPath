# PR notes: feature-03 activities, continuation round (2026-11-10)

## Spec test run on HEAD (FR-001..FR-008, FR-010)

Command: `npx jest --maxWorkers=3` over the 16 activity spec files that carry
the FR rows (run from `backend/`). Result: 447 passed, 447 total.

| Row | Spec test files (tests named after the row) | Result |
|---|---|---|
| FR-001 | activities-results.behaviour.spec.ts | pass |
| FR-002 | activities-participation.behaviour.spec.ts, activities-custody-fail-closed.spec.ts | pass (custody fixed this round) |
| FR-003 | activities-events.behaviour.spec.ts | pass |
| FR-004 | activities-results.behaviour.spec.ts | pass |
| FR-005 | activities-publication.behaviour.spec.ts | pass |
| FR-006 | activities-publication.behaviour.spec.ts | pass |
| FR-007 | activities-operation.guard.spec.ts, activities-operation.route.spec.ts | pass |
| FR-008 | activities-participation.behaviour.spec.ts | pass |
| FR-009 | activities-effect-intent.spec.ts, activities-withdraw-idempotency.spec.ts | pass (withdraw idempotency test added) |
| FR-010 | activities-redaction.helper.spec.ts | pass |

No row failed its named spec, so no fix was needed for FR-001..FR-008 or FR-010
beyond the custody fail-closed change under FR-002.

## Changes this round

- FR-009: `activities-withdraw-idempotency.spec.ts` drives
  `POST participations/:id/withdraw` over HTTP with the shared
  IdempotencyInterceptor. Same key and body replays; same key and different
  body returns 409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST.
- FR-002: custody reads fail closed. Only `full`, `partial` or `none`
  (guardians CustodyRights) count as resolved. Null, disputed, unknown,
  case variants and unrecognised values block.
- Portal D4: `apps/portal/src/pages/activities/ActivitiesDashboard.tsx` rebuilt
  in MUI over `backendApi` (GET /activities). No publish, withdraw or media
  control. Legacy test under `src/tests/pages/activities` removed (superseded).
  Vitest: 4 passed.

## Round 4 (capability conversion, helper wiring)

- Capabilities: `backend/src/common/capabilities/activities.capabilities.ts` holds
  the nine activity capability ids and their type (the only new shared file; no
  existing capability file was edited). `ACTIVITY_OPERATION_CAPABILITY` in
  `activities-capability-grants.port.ts` maps each operation id to one capability.
- The records, event-schedule, results and publications controllers no longer
  carry `@Roles(...ACTIVITIES_OPERATOR_ROLES)` or `RolesGuard`. Each handler
  resolves its leaf through `ActivitiesLeafScopeService.resolve(tenant, actor,
  operationId)`, which asks `ActivityCapabilityGrantPort`. The only provider is
  `DenyAllActivityCapabilityGrants` (OWNER-GRANT-001 open): every call answers 403
  `ACTIVITY.CAPABILITY.NOT_GRANTED` (registered in error-codes.ts) before any
  domain read. A grant source must implement the port and name the leaf.
- The legacy pre-feature controllers (activities, participation, sessions,
  sports, houses, house-points, session-actions) still use their role arrays;
  they are not feature-03 operations and were not converted in this round.
- `graph-activities-policy-helper.ts` and its spec moved from `src/common` to
  `src/activities`. The feature spec and `features/anchors/BPA-ACTIVITIES.json`
  still name the old `backend/src/common/...` path; the CTO reconciles those
  digest-bound declarations at PR time (not hand-edited here).
- Spec-helper exports: the CTO unwired scan matched `activities-behaviour.spec-helper.ts`
  only because its name ends in `helper.ts`. It holds test fixtures (ids, intents,
  `mockPrisma`, `grantingFacts`), not production helpers, so there is nothing to wire.
  It moved to `backend/src/activities/testing/activities-behaviour.fixtures.ts`
  (`src/**/testing/**` is already excluded from the build); the eight specs import it there.
- Spec-test coverage: `activities-capability.spec.ts` (FR-007 / OWNER-GRANT-001)
  and the FR-008 sibling-leaf tests in `activities-participation.behaviour.spec.ts`.

## Carried over

- Portal withdraw caller: no portal caller of the participation withdraw route
  exists (grep of apps/portal and packages/shared found none), so there is no
  per-attempt intent_id to send yet. Flutter is P4 and was not touched.
- Rows FR-008 and FR-010 were already wired and passing.

## Open questions

- Custody vocabulary: `none` is treated as resolved (an explicit recorded value
  of CustodyRights). Confirm `none` should resolve a participation.
- Custody scope: any guardian link with a null or unrecognised value blocks the
  learner, even if another link is recognised. This is the strict reading of
  "every other or unknown value blocks".
- Dashboard data source: GET /activities allows ACTIVITIES_READ_ROLES, which
  include student and parent. The portal page is staff-facing; the server gate
  is unchanged in this round.
- Legacy activity controllers keep role arrays until the CTO says whether the
  capability conversion extends to them.
- Which grant source replaces DenyAllActivityCapabilityGrants (OWNER-GRANT-001).

## Verification run in this session

- `npx jest --maxWorkers=3` (16 activity spec files): 447 passed.
- `npx vitest run --maxWorkers=3 src/pages/activities/ActivitiesDashboard.test.tsx`
  (apps/portal): 4 passed.
- `gitleaks git --staged --config .gitleaks.toml --no-banner` before each commit: no leaks.
- Prettier: run with the repo options minus `prettier-plugin-tailwindcss`, which is
  not installed in this worktree (see commit 421085b3e).
- No openapi, Dart SDK, migration or Prisma change was needed this round.

## US-03.1..US-03.6 (acceptance specs over the FR implementation, 2026-11-12)

Each user story now has a row-named acceptance spec in `backend/src/activities/`.
Every spec drives the real FR services end to end through
`testing/activities-us-acceptance.fixtures.ts`: an in-memory Prisma stand-in
(unique keys copied from schema.prisma, serialized transactions that roll back
their own writes, a log of every model read or written) plus programmable
consent/custody/eligibility/scan/corrector facts that are read fresh on every
call. The existing `activities-behaviour.fixtures.ts` was not edited. Written,
not run (owner order 2026-11-10: tests run after the whole platform is coded).

| Row | Acceptance spec | Scenario id | FR implementation exercised |
|---|---|---|---|
| US-03.1 | activities-us-03-1.acceptance.spec.ts | BP-ACTIVITY-PARTICIPATION-AC-001 | FR-001, FR-002 (activities-records.service.ts), FR-003 (activities-events.service.ts), FR-004 (activities-results.service.ts), FR-005 (activities-recognition.service.ts), FR-006 (activities-media.service.ts) |
| US-03.2 | activities-us-03-2.acceptance.spec.ts | BP-ACTIVITY-PARTICIPATION-RECORD-AC-001 | FR-002, FR-008, FR-009 (activities-records.service.ts, activities-participation-withdraw.helper.ts) |
| US-03.3 | activities-us-03-3.acceptance.spec.ts | BP-ACTIVITY-EVENT-SCHEDULE-AC-001 | FR-003, FR-009 (activities-events.service.ts, activities-event-window.helper.ts) |
| US-03.4 | activities-us-03-4.acceptance.spec.ts | BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001 | FR-004 (activities-results.service.ts, activities-result-correction.service.ts) |
| US-03.5 | activities-us-03-5.acceptance.spec.ts | BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001 | FR-004, FR-005 (activities-recognition.service.ts) |
| US-03.6 | activities-us-03-6.acceptance.spec.ts | BP-ACTIVITY-MEDIA-PUBLISH-AC-001 | FR-006 (activities-media.service.ts) |

No acceptance clause was found unmet by the implementation, so no service was
changed in this round. Notes from writing the specs:

- US-03.3 "notify only through separate admitted delivery": the schedule
  service emits no notification; the spec proves no notification, transport,
  consent or publication model is read or written. Delivery stays with
  BPA-COMMUNICATION-MODERATION.
- US-03.1 / US-03.5 consent re-read: recognition and media publication read
  consent at execution, immediately before the commit transaction (the facts
  port uses its own client, not the transaction client). The specs prove a
  revocation between review and publication denies. See open questions.
- Services are exercised directly; the controllers still answer 403
  ACTIVITY.CAPABILITY.NOT_GRANTED for every caller (OWNER-GRANT-001 open).

Open questions (US rows):

- US-03.1/US-03.5/US-03.6: should the consent re-read move inside the commit
  transaction (same snapshot as the publication insert), or is a read just
  before commit enough for "revocation between review and publication"?
- US-03.4: the feature spec says "correct it from a stale source" before the
  configured-actor correction, but CorrectResultDto requires base_version >= 1,
  so the spec proves staleness after a first correction. Confirm the intended
  order.
- US-03.3: which admitted delivery notifies affected people of a conflicted
  schedule change is not specified here; this feature emits nothing.
# PR notes: feature/p5-f04-20261110 (admissions, feature 04)

## Rows closed in this branch

- FR-018 school scope (ADR-006): commit 866f36a06. Every admissions write checks the caller's own school rows before any replay or read. Foreign school, foreign tenant, non-admissions role and unknown id all answer RESOURCE.NOT_FOUND with the resource's own message.
- FR-019 idempotency binding: commit c30601d1f. Effectful admissions routes require an Idempotency-Key. Intent replay with changed content answers IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST. The per-principal 30/min throttle is applied to all five effectful handlers (commit 0d855c480).
- FR-011 admission appeal: commit 73f8a2daa. Filing and independent resolution. The decision and application are never rewritten.
- FR-010 expiry (CTO round): commit 2d3a1d54e. A pending appeal or an accommodation state other than CLEAR holds a due offer. A scheduled sweep (internal/cron/admissions-offer-expiry) runs under CRON_SECRET and the release guard.
- Generated: backend/openapi.json (FR-008/FR-011 paths), packages/dart-sdk (fb30d8d2e).

- FR-005 capacity reservation: migration 20261110165515, route POST /admissions/offers/:id/capacity-reservations (10/min per principal, Idempotency-Key, capability admissions.capacity_reserve). Each active reservation holds one slot in 1..capacity of the latest published capacity version; the database refuses a second holder of a slot, a slot above the capacity, and a second active reservation per offer. Offer supersession releases (RELEASED) and offer expiry releases (EXPIRED) the held place in the same transaction, once.
- Capability gating: commit d97e6207e. ADMISSIONS_SCHOOL_ROLES is gone; capabilities live in backend/src/common/capabilities/admissions.capabilities.ts and the bound grant source denies everything (OWNER-GRANT-001 open) until a reviewed source is bound to ADMISSIONS_CAPABILITY_GRANTS.

- FR-021 outbox commit: migration 20261110170700 (admission_outbox). Every admissions transition now commits its state, intent row, audit row and one PENDING outbox fact in one transaction through recordAdmissionFact (admissions-fact.helper.ts); a failed audit or outbox write rolls the transition back. One fact per (aggregate, event) is a unique key. No relay or consumer exists: delivery is external work and belongs to the durable-process and communication features, so rows stay PENDING and nothing is reported as delivered or admitted.
- Test support moved to backend/src/admissions/testing/ (excluded from the production build by tsconfig.build.json), including the earlier admissions-scope-test-double.ts that had been shipping in dist.

## Skipped on purpose (not done in this branch)

- FR-007 offer acceptance, decline, withdrawal: P3, applicant-facing (LB-08). Not built.
- FR-009 application withdrawal: P3, applicant-facing (LB-08). Not built.
- FR-020 applicant application ceremony: applicant-facing (P3, LB-08) and owned by feature 05. Only its pre-authentication lead half is built (below).
- Applicant, guardian and payer facing surfaces are P3 (LB-08).

## Lead rows (FR-012 to FR-016, FR-020) built in this round

- FR-012/FR-013 lead capture: migration *_admission_leads (admission_lead_policies, admission_leads). POST /public/leads answers one generic acknowledgement (202) for a new lead, a duplicate and a spent per-contact budget, and one generic refusal (422 ADMISSIONS.LEAD.NOT_ACCEPTED) for every other cause. The school is derived by the server (ADMISSIONS_LEAD_INTAKE_TARGET, deny-all default), never from the body. The lead policy is append-only with no default row: until counsel publishes one (LB-08) nothing is accepted. Budgets: route 3/hour (spec), 5/day per contact digest and 200/hour per school (spec provisional values, LB-34), held in the shared rate_limit table, fail closed when it is unavailable.
- FR-014 conversion: POST /leads/:id/conversion creates one DRAFT application and one lineage row (unique per lead), atomically with audit and outbox. Nothing about the visitor is copied (the application has no applicant fields) and no account, guardian, payer or consent is linked.
- FR-015 follow-up: POST /leads/:id/follow-ups and GET /leads (keyset, limit <= 100). Purpose and channel must be the ones the visitor chose; the assigned owner must hold admissions.lead_follow_up in the school; OPT_OUT and WRONG_RECIPIENT close the lead and refuse later contact (422); a lead past retention answers the same 404 as an unknown lead.
- FR-016 analytics gate: backend/src/analytics/product-analytics-gate.ts. Denied by default (no approval source bound); wired into lead intake, which emits nothing unless an approved inventory lists admissions.lead_received.
- FR-020: the pre-auth ceremony is opaque, and audit and outbox facts carry no name or contact (tested).
- FR-017: POST /contact now answers 503 CONTACT_FORM_PAUSED (was 410); app.controller.spec assertions updated to the spec status.
- New capabilities (backend/src/common/capabilities/admissions.capabilities.ts): admissions.lead_review, admissions.lead_follow_up, admissions.lead_convert. Still deny-by-default (OWNER-GRANT-001).

## Not done this round (open rows)

- FR-001 school application, offer and settlement aggregate: application, decision, offer, capacity reservation and outbox exist as separate tables with their own ids, and fr-001-admission-aggregates.spec.ts plus admission_aggregates.test.mjs prove they point at no enrolment, student, guardian, invoice, payment or account. Not closed: the settlement aggregate belongs to finance collection (feature 19) and application submission to feature 05, so neither is built here.

## Spec gaps recorded (do not invent values)

- Lead approval step (FR-014): the spec says "approved lead" without naming who approves. Built fail-closed: the lead's latest follow-up disposition must be APPROVED_FOR_APPLICATION (a later OPT_OUT or other disposition withdraws it). Which role approves is an open question.
- Lead intake school mapping (FR-018/FR-020): which school a public purpose maps to needs an independently reviewed binding to ADMISSIONS_LEAD_INTAKE_TARGET; none exists, so public capture refuses.
- Lead purposes, channels, retention days, notice version, lawful basis and pending ceiling are all in the append-only admission_lead_policies record with no default and no writer route (LB-08). The three abuse budgets are the spec's provisional numbers.
- Lead deletion on request and the retention purge job are not built; the database allows deleting a lead only after retention_expires_at, and reads hide expired leads.
- Honeypot/bot challenge: not built; the spec names budgets only.
- DRAFT application state: added by the lead migration so a converted lead is not reviewable until applicant submission (feature 05).

- Capacity programme and period (FR-005): admission_applications has no programme_id or period_id, and no capacity source exists. admission_capacity_versions is an append-only record with no default and no writer route (a school-policy value, LB-07); the reserve DTO names programme_id and period_id as selectors, with no foreign key to a programme table. Which table owns programmes and periods for school admissions is an open question.
- Capacity release route (FR-005): the spec lists only the reserve route. Release happens through offer supersession and offer expiry; no separate release route was built.

- Proxy list contents (BP-ADMISSION review, CTO 09:34): no published list exists. Recorded as a gap; no list was invented.
- Accommodation source: no table exists. Expiry fails closed (UNEVALUATED port default, admissions-expiry-hold.ts). No offer expires until a reviewed source is bound to ADMISSIONS_ACCOMMODATION_STATE.
- Request digest (FR-019): intent replay compares stored fields, not a stored digest column. A digest column needs a migration per admissions table.
- Appeal evidence and notice content (FR-011): not built. The appeal records a stated ground only.

## Verification

- Jest, admissions specs: backend/src/admissions/fr-0*.spec.ts, 104 tests in 11 suites passing at the last run before the expiry commit. Each commit message quotes the count it proved.
- backend `npm run swagger:export` (runs nest build): passed after the expiry changes (exit 0).
- gitleaks: "no leaks found" before each commit.
- Not run: whole-backend suite, typecheck ratchet, semgrep, ci-local-gates.sh, canonical verification (per the owner rule for this round).
- Migration PGlite tests for admission_appeals and the expiry hold were NOT added. The spec tests run against the Prisma double only.
- packages/shared (TypeScript projection) was not regenerated; no request covered it.
