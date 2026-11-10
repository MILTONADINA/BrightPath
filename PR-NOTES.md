# PR notes: feature/p5-f04-20261110 (admissions, feature 04)

## Rows closed in this branch

- FR-018 school scope (ADR-006): commit 866f36a06. Every admissions write checks the caller's own school rows before any replay or read. Foreign school, foreign tenant, non-admissions role and unknown id all answer RESOURCE.NOT_FOUND with the resource's own message.
- FR-019 idempotency binding: commit c30601d1f. Effectful admissions routes require an Idempotency-Key. Intent replay with changed content answers IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST. The per-principal 30/min throttle is applied to all five effectful handlers (commit 0d855c480).
- FR-011 admission appeal: commit 73f8a2daa. Filing and independent resolution. The decision and application are never rewritten.
- FR-010 expiry (CTO round): commit 2d3a1d54e. A pending appeal or an accommodation state other than CLEAR holds a due offer. A scheduled sweep (internal/cron/admissions-offer-expiry) runs under CRON_SECRET and the release guard.
- Generated: backend/openapi.json (FR-008/FR-011 paths), packages/dart-sdk (fb30d8d2e).

## Skipped on purpose (not done in this branch)

- FR-007 offer acceptance, decline, withdrawal: P3, applicant-facing (LB-08). Not built.
- FR-009 application withdrawal: P3, applicant-facing (LB-08). Not built.
- FR-012, FR-013, FR-014, FR-015 public lead capture, pending lead intake, lead conversion, lead follow-up: P3 (LB-08). Not built.
- FR-016 product analytics gate: P3 (BP-PRODUCT-ANALYTICS-001 is never enabled). Not built.
- FR-020 pre-authentication lead and applicant ceremony: the lead part is P3 (LB-08); the applicant ceremony belongs to feature 05. Not built.

## Not done this round (open rows)

- FR-021 state, idempotency and outbox commit: audit and intent are committed in the same transaction for every mutation (each service spec proves rollback on audit failure). No admission outbox exists, because no admissions path has an external effect yet. Outbox is an open gap, not closed.
- FR-005 capacity reservation: not started (L).
- FR-001 school application, offer and settlement aggregate: not started (L).

## Spec gaps recorded (do not invent values)

- Proxy list contents (BP-ADMISSION review, CTO 09:34): no published list exists. Recorded as a gap; no list was invented.
- Accommodation source: no table exists. Expiry fails closed (UNEVALUATED port default, admissions-expiry-hold.ts). No offer expires until a reviewed source is bound to ADMISSIONS_ACCOMMODATION_STATE.
- Request digest (FR-019): intent replay compares stored fields, not a stored digest column. A digest column needs a migration per admissions table.
- Capacity-reservation throttle (10/min): not applied, because the route does not exist (FR-005 not started).
- Appeal evidence and notice content (FR-011): not built. The appeal records a stated ground only.

## Verification

- Jest, admissions specs: backend/src/admissions/fr-0*.spec.ts, 104 tests in 11 suites passing at the last run before the expiry commit. Each commit message quotes the count it proved.
- backend `npm run swagger:export` (runs nest build): passed after the expiry changes (exit 0).
- gitleaks: "no leaks found" before each commit.
- Not run: whole-backend suite, typecheck ratchet, semgrep, ci-local-gates.sh, canonical verification (per the owner rule for this round).
- Migration PGlite tests for admission_appeals and the expiry hold were NOT added. The spec tests run against the Prisma double only.
- packages/shared (TypeScript projection) was not regenerated; no request covered it.
