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
- FR-012, FR-013, FR-014, FR-015 public lead capture, pending lead intake, lead conversion, lead follow-up: P3 (LB-08). Not built.
- FR-016 product analytics gate: P3 (BP-PRODUCT-ANALYTICS-001 is never enabled). Not built.
- FR-020 pre-authentication lead and applicant ceremony: the lead part is P3 (LB-08); the applicant ceremony belongs to feature 05. Not built.

## Not done this round (open rows)

- FR-001 school application, offer and settlement aggregate: application, decision, offer, capacity reservation and outbox exist as separate tables with their own ids, and fr-001-admission-aggregates.spec.ts plus admission_aggregates.test.mjs prove they point at no enrolment, student, guardian, invoice, payment or account. Not closed: the settlement aggregate belongs to finance collection (feature 19) and application submission to feature 05, so neither is built here.

## Spec gaps recorded (do not invent values)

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
