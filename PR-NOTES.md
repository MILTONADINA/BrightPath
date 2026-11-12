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
