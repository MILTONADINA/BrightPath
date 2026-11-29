# fixq-f18: the two unbuilt behaviours behind `it.todo` (FR-026 plan referral, FR-016 sponsor read)

Date 2026-11-29. Branch is the clone's current branch (unmerged line that carries the skip triage,
`docs/evidence/fixq-skips-47-20261129.md`, rows 43 and 44). Money-adjacent: every line is for CTO review.
Both rows are dark: the operations answer the single registered disabled response until a signed profile
admits them (FR-005), and neither has a role grant (see "Grants" below).

Loop per row: DETECT, CLASSIFY, SPECIFY, FIX, VERIFY, RECORD. Honest note on order: the implementation
and the test were written in the same sitting, and the test was not run red against an absent
implementation. Its failing run is shown instead by the mutation proofs (the guard removed, the test
fails). That is a weaker proof than red-first and is stated here so the reviewer can weigh it.

## Row 1 — finance-S2: US-18.6 / FR-026 (BP-FINANCE-PAYMENT-PLAN-001), the referral bullet

### 1. Still true on this tree
Yes. `git grep -il referral -- backend/src/finance-adjustments` named only the `it.todo` in
`f18-row-proofs-us18.6.spec.ts` and the NOT_PROVEN sibling spec; there was no referral table, DTO,
operation or allowlist. Not fixed elsewhere on this tree.

### 2. Clause
No clause states the general rule, so this is **NEW-CLAUSE** (clause id reserved by the CTO; proposed
text, not added to `PLATFORM_INVARIANTS_SPEC.md`):

> A disclosure to an actor outside the owning function (a referral recipient, a sponsor) MUST be a
> projection built from an explicit, named field allowlist over the authoritative record, never a
> spread or pick-by-exclusion of a persistence row; the actor's relationship MUST be re-read on every
> request so that its revocation ends the disclosure at the next request; and a refusal MUST be one
> answer that does not reveal whether the resource exists.

Existing clauses the build also rests on: INV-TENANCY-013 (a read carries tenant, school and resource
in the query), INV-AUTHZ-021 (discovery and authorization share one effective relationship),
INV-TENANCY-030 (new table: RLS, scoped index, restore path, append-only history).

### 3. Spec sentences built from
- FR-026 (`features/feature-18-finance-adjustments.md`, same text in PRODUCT_SPEC.md line 6746 for
  BP-FINANCE-PAYMENT-PLAN-AC-001): "A support or aid referral from a payment-plan case does not grant
  academic, counseling or conduct actors access to payer history, private terms or family finance
  evidence. Only the separately authorized minimum referral fields are disclosed; denial and later
  relationship revocation do not alter the agreed plan history."
- US-18.6 scenario: "And denial and later relationship revocation do not alter the agreed plan history".
- BLUEPRINT.md 9.8 (line ~2209): "Support/aid referral does not expose private finance data to academic,
  counseling or conduct roles."
- Task row: one referral record (tenant, school, plan, purpose, recipient, authority, created and revoked
  times, intent id); explicit minimum-field allowlist; revocation ends the read at once and is audited; no
  effect on the learner's school access; migration with RLS and restore note; DTOs; operations in the
  catalogue; durable idempotency.

### 4. Choices where the spec is open (most restrictive reading taken)
- Allowlist is exactly `referral_id, purpose, student_id, created_at` (`REFERRAL_DISCLOSURE_FIELDS`,
  `finance-plan-referral.helper.ts`). The learner id is the one field that makes a referral actionable;
  no payer, family, installment, balance, currency, plan id or plan state is disclosed. The wider
  alternative (plan state, so the recipient knows a case is in review) was refused: a missed-installment
  state is finance evidence.
- Purpose is the closed set `support | aid`.
- "Separately authorised recipient": the referral names one recipient actor, who must differ from the
  authorising actor (service refuses `FINANCE_SAME_ACTOR`; the table CHECK repeats it). At read time the
  recipient must hold the new capability `finance.plan.referral.read` (a different capability from
  `finance.plan.agree`) AND be the named recipient of an un-revoked referral in the same tenant and
  school. The creating staff need `finance.plan.agree`.
- "The authority that allowed it": `authority_capability`, taken server-side from the catalogue
  operation of the request (never from the body) plus `authorised_by` (the actor).
- Revocation is its own appended fact (`finance_plan_referral_revocations`, at most one per referral),
  so both tables stay append-only and nothing is updated. The referral's `revoked_at` is the revocation
  row's time. A second revocation with a new intent is refused `FINANCE_STATE_INVALID`.
- Every refusal on read (unknown id, other school, other tenant, other recipient, revoked) is the one
  uniform `FINANCE_RESOURCE_NOT_FOUND`.
- A referral may be made from a plan in any state: it discloses no plan term, so a state gate would
  protect nothing.
- Reads are audited (`finance.plan_referral.read`), which FR-004 does not require (it requires mutation
  audit), under the "audited" default of the task.
- Recipient existence is not verified at creation (no closed identity table to check against without
  widening the grant model); an unknown recipient simply can never read.

### 5. Fix
- `supabase/migrations/20261129100000_finance_plan_referrals.sql`: `finance_plan_referrals`,
  `finance_plan_referral_revocations`; tenant and school columns, composite same-scope FKs, RLS enabled,
  deny-direct policies, UPDATE/DELETE/TRUNCATE refused by the feature's existing raising function,
  scoped indexes, restore note. No reference to or change of `finance_plan_agreements` rows, plan
  events, or any table that gates school access.
- Prisma models for both tables (`backend/prisma/schema.prisma`).
- `finance-plan-referrals.service.ts` (create, revoke, read), `.controller.ts`, `.helper.ts`,
  `dto/finance-adjustments-referral.dto.ts`; responses are bound with `@ProjectedResponse` so the
  interceptor projects onto the DTO keys as well.
- Operations `finance.plan_referral.create`, `.revoke`, `.read` in the catalogue
  (`finance-adjustments.catalogue.ts`), the typed release catalogue entries
  (`release-catalogue.entries.ts`) and `backend/operation-catalogue.json` (regenerated with
  `node scripts/generate-operation-catalogue.mjs`: count 3302 to 3305 for this row).
- Durable idempotency: unique `(tenant_id, intent_id)` on both tables, semantic digest bound to
  operation, tenant, school, actor, plan or referral id and body; replay returns the same record; a
  reused intent with a different body is refused; a lost unique race replays the winner (`commitOnce`).

Sweep of the module for the same defect shape (a disclosure built from a wider row, or a relationship
not re-read): the module's other reads (`finance-corrections-read.service.ts`, reports, exports) are
staff reads under a capability grant with tenant and school predicates; none discloses to a non-finance
actor. No sibling needed a fix. The aid sponsor read (row 2) is the one sibling and is built with the
same allowlist pattern.

### 6. Tests (all in `f18-row-proofs-us18.6.spec.ts`, fixture `rows/referral-fixtures.ts`)
Nine rows titled `BP-FINANCE-PAYMENT-PLAN-001 BP-FINANCE-PAYMENT-PLAN-AC-001 FR-026 US-18.6 referral: ...`:
record fields and audit; recipient reads exactly the allowlist (and no payer id, currency, amount, due
date or plan id appears in the serialised body); only the named recipient reads and every refusal is
identical; revocation ends the read on the next request, audited, replay and double-revocation;
writes confined to referral, revocation and audit rows (any other model access fails the test), plan
agreement rows and plan events deep-equal before and after and the derived plan state stays `agreed`;
foreign plan and self-referral refused before any fact; idempotency including a lost race; DTO closed
vocabulary (unknown keys such as `authority_capability`, `organization_id`, `fields` are refused);
catalogue, dark, deny-by-default and the real admission guard answers `RELEASE_OPERATION_DISABLED`
with a real `Reflector`; controller delegation.

Mutation proofs (defect put back, test fails, restored, passes again):
- remove `revocations: { none: {} }` from `read`: `Tests: 1 failed, 3 skipped, 9 passed, 13 total`
  (the revocation test).
- remove `recipient_id: p.actorId` from `read`: `Tests: 2 failed, 3 skipped, 8 passed, 13 total`.
- spread the row into the projection (`...referral`): `Tests: 1 failed, 3 skipped, 9 passed, 13 total`.
- restored: `Tests: 13 passed, 13 total`.

## Row 2 — finance-S3: US-18.7 / FR-016 (BP-AID-CREDIT-001), the sponsor-facing read

### 1. Still true on this tree
Yes. No sponsor read existed in `backend/src/finance-adjustments`; the only hit was the `it.todo`.

### 2. Clause
**NEW-CLAUSE** (same proposed text as row 1: allowlisted disclosure, relationship re-read per request,
one non-revealing refusal). Existing: INV-TENANCY-013, INV-AUTHZ-021, INV-AUTHZ-007 (equivalent record
routes share relationship authority).

### 3. Spec sentences built from
- FR-016: "a credit is a distinct exact ledger fact and a sponsor cannot read family or academic details
  by funding it."
- Data Ownership table: "a sponsor sees only what a sponsor-purpose relationship allows (Feature 21) and
  never learner identity, family circumstances, grades or attendance by funding."
- US-18.1 story: "a role or sponsor can read only the purpose and resource it is entitled to".
- Scenario (feature line ~189): "list counts reveal no unauthorized learners"; (~195) "A sponsor funds a
  credit: the sponsor sees no family or academic details; the credit is a distinct ledger fact."
- FR-020/FR-022: "A finance role or sponsor cannot read a sibling school payer history ... relationship
  revocation denies new document capability issuance ... list counts reveal no unauthorized learners."
- Task row: paginated (max 100), scoped by tenant, granted school and the sponsor relationship, refused
  with one answer that does not reveal whether a learner exists.

### 4. Choices where the spec is open
- The "recorded relationship" is the Feature 21 `learner_relationships` row with `purpose = 'sponsor'`,
  resolved with the existing `resolveLiveLearnerSet` (live = active or narrowed, inside its effective
  interval, tenant and the one granted school; disputed, superseded and revoked never count). No award-to-
  sponsor link table exists, so a sponsor sees the credits of awards for learners it sponsors. Residual:
  if two sponsors fund one learner, each can read both sponsors' credits for that learner. See open
  question 2.
- Only a `principal`-type party equal to the caller is used; a `guardian`-type party is never a sponsor
  (more restrictive than `resolvePrincipalParties`).
- Fields: `credit_id, award_id, amount (exact decimal string), currency, status, awarded_at, applied_at`
  (`SPONSOR_CREDIT_FIELDS`). `status` is the constant `applied` because a credit is an immutable fact;
  there is no revoked or corrected credit state in the schema. No learner id, obligation id, payer,
  applier, intent or digest.
- Only decisions with `outcome = 'award'` count. No total or count in the page, so a count cannot reveal a
  learner; `completeness: 'COMPLETE'` follows the module's list convention.
- The optional `award_id` filter: an award the caller may not read answers `FINANCE_RESOURCE_NOT_FOUND`
  with the same message as an unknown award (first page only; any later empty page is just an empty page).
- Does not widen `PURPOSE_PROJECTIONS` (the sponsor purpose still projects only `sponsorship_proof`; the
  FR-024 invariant `assertSponsorProjectsNoObligations` is untouched). See open question 1.
- A disclosure is audited (`aid.credit.sponsor_read`, first returned credit id); an empty page discloses
  and audits nothing.

### 5. Fix
- `aid-sponsor-credits.service.ts` (list), `.controller.ts`, `.helper.ts`,
  `dto/finance-adjustments-sponsor-credit.dto.ts` (query: `award_id`, `after`, `limit` max 100).
  Query predicates tenant and school on the credit, its decision and its application, plus
  `student_id in <live sponsored learners>`.
- Prisma: relation `aid_credits.decision` / `aid_decisions.credits` over the existing composite
  foreign key `aid_credits_decision_fkey` (no database change, no migration).
- Operation `aid.credit.sponsor_read` (GET `/aid/sponsor-credits`) in the catalogue, the typed release
  catalogue and `backend/operation-catalogue.json`; capability `aid.credit.sponsor.read`.
- Sibling sweep: same shape (a read admitted by a relationship) in the module: none other. The
  `aid.credit.apply` write path is unchanged.

### 6. Tests (all in `f18-row-proofs-us18.7.spec.ts`, fixture `rows/sponsor-credit-fixtures.ts`)
Seven rows titled `BP-AID-CREDIT-001 BP-AID-CREDIT-AC-001 BP-BLUEPRINT-0273-R01-AC-001 FR-016 US-18.7
sponsor read: ...`: minimum disclosure and exact strings; never an unrelated learner, sibling school,
another tenant (the fixture holds mis-scoped rows for the same learner in the sibling school and another
tenant), non-award decision, guardian-type or non-sponsor relationship; ending a relationship stops the
next read; no count leaks and every refused award is the same answer; cap and keyset completeness and DTO
refusals; audit; catalogue, dark, deny-by-default, real guard, controller delegation.

Mutation proofs (restored after each, `cmp` identical to the original):
- drop `student_id in learnerIds`: `Tests: 5 failed, 6 skipped, 2 passed, 13 total`
- drop `outcome: 'award'`: `Tests: 5 failed, 6 skipped, 2 passed, 13 total`
- drop the school predicate everywhere: `Tests: 4 failed, 6 skipped, 3 passed, 13 total`
- drop the tenant predicate everywhere: `Tests: 4 failed, 6 skipped, 3 passed, 13 total`
- drop the limit clamp: `Tests: 1 failed, 6 skipped, 6 passed, 13 total`
- add a `guardian` party: `Tests: 5 failed, 6 skipped, 2 passed, 13 total`
- drop the award-refusal: `Tests: 1 failed, 6 skipped, 6 passed, 13 total`
- restored: `Tests: 13 passed, 13 total`

## Grants (both rows)
`FINANCE_ADJUSTMENTS_LIST_A` (`auth/role-grants/role-grant-module-adapters.ts`) holds only seven
operations; none of the existing plan or aid operations is in it, so the admission guard already denies
them (`capability_missing`) even if a profile admitted them. The five new operations are likewise absent
and a test asserts that. Registering a role-capability for them needs an owner decision (OWNER-GRANT-001
is undecided), so none was invented.

## Registry and ledger changes
- `scripts/masterpiece/state.json`: entries `finance-S2` and `finance-S3` removed (never on dev); the two
  `// skip-ledger:` markers removed with the `it.todo` calls.
- `scripts/.skip-ratchet-baseline.json` lowered with `node scripts/check-skip-ratchet.mjs --update`
  (backend 3 to 1 skips; two file entries removed).
- Count pins raised by the new routes (these are exact-count asserts, not floors):
  `rows/feature-18-fr-002-endpoint-inputs.spec.ts` (controllers 5 to 7, routes 23 to 27),
  `release-catalogue-finance-bindings.spec.ts` (feature 18 bindings 23 to 27, total 44 to 48),
  and the three aid-operation enumerations (`f18-row-proofs-us18.7.spec.ts`, `rows/US-18.7.spec.ts`,
  `rows/requirement-proofs-b.spec.ts`) now list `aid.credit.sponsor_read`.
- The existing `NOT_PROVEN` titles in `rows/US-18.6.spec.ts` stay: they also cover the collection-policy
  half of the row, which this job does not prove.

## Every new wire shape (nothing regenerated: `openapi.json` and the Dart SDK are the CTO's batch step)
New routes (all behind the admission guard, dark):
1. `POST /api/v1/finance/plan-agreements/:id/referrals` body `{intent_id, purpose: support|aid,
   recipient_id}`, 201 `FinanceAdjustmentsReferralResponseDto {id, agreement_id, purpose, recipient_id,
   authority_capability, authorised_by, created_at, revoked_at|null, replayed}`.
2. `POST /api/v1/finance/plan-referrals/:id/revoke` body `{intent_id}`, 200 same response DTO.
3. `GET /api/v1/finance/plan-referrals/:id`, 200 `FinanceAdjustmentsReferralDisclosureDto {referral_id,
   purpose, student_id, created_at}`.
4. `GET /api/v1/aid/sponsor-credits?award_id&after&limit` (limit 1..100, default 25), 200
   `FinanceAdjustmentsSponsorCreditPageDto {items: [{credit_id, award_id, amount, currency,
   status: 'applied', awarded_at, applied_at}], next_cursor|null, completeness: 'COMPLETE'}`.
New capability strings: `finance.plan.referral.read`, `aid.credit.sponsor.read`.
New operation ids: `finance.plan_referral.create|revoke|read`, `aid.credit.sponsor_read`.
No existing field, status or route changed. Until `openapi.json` is regenerated (CTO batch step) two
specs fail by construction, and the `openapi-freshness` CI gate will too:
`common/validation/G3.6.release-route-validation-census.spec.ts` (resolves a catalogue binding through
`openapi.json`; the four new bindings are unresolved) and
`common/validation/openapi-projected-response.spec.ts` (every `@ProjectedResponse` DTO must have a
published schema). Both clear at regeneration. The app was not booted to export the spec here, so
neither is verified green after regeneration. `backend/operation-catalogue.json` is regenerated and
matches the build (`verify-build-catalogue.js`): count 3302 to 3306.

## Open questions (product decisions no document gives)
1. Sponsor purpose vs credit read. Feature 21 FR-024 lets the sponsor purpose project only the
   sponsorship proof. The task asks for a funded-credit minimum disclosure. Built as a Feature 18
   projection gated on a live sponsor relationship, leaving `PURPOSE_PROJECTIONS` unchanged. Candidates:
   (a) keep as built (cost: Feature 21's statement "sponsor sees the sponsorship proof only" is read as
   scoped to Feature 21 reads); (b) add a `funded_credit` projection to the sponsor purpose in Feature 21
   (cost: edits an invariant that pins the sponsor purpose to one projection, and needs the Feature 21
   proofs reopened).
2. Award-to-sponsor link. No record says which sponsor funded which credit. Candidates: (a) as built,
   learner-level relationship (cost: two sponsors of one learner see each other's credits); (b) a new
   `aid_award_sponsors` link table written by an award-time operation (cost: new write operation,
   migration, and a change to the money path `aid.credit.apply`/`aid.decision.record`).
3. Referral recipient authority. Recipient is checked by naming plus the new read capability; there is no
   verification at creation that the recipient exists in the school. Candidate: verify membership through
   the role-grant store once OWNER-GRANT-001 defines which role holds `finance.plan.referral.read`.

## Checks run in this job (result lines)
- `NODE_OPTIONS=--max-old-space-size=6656 npm run build` ends with
  `PASS: backend build artifact is complete (7721 source modules, 7723 emitted modules, 28119 local edges)`
  and `PASS: operation catalogue matches the built artifact (sha256:cf640756...527b count=3306 built_routes=2898 withheld=324)`.
- `jest src/finance-adjustments src/release-catalogue src/common/validation src/common/capabilities`:
  `Tests: 3 failed, 1398 passed, 1401 total`. After that run the finance-bindings count pin was fixed and
  re-run green (`Tests: 5 passed, 5 total`); the two that remain red are the openapi-dependent specs named
  above (G3.6 census, openapi-projected-response), by construction until `openapi.json` is regenerated.
- vacuous ratchet: `backend vacuous tests: 27 (baseline 27) over 53600 tests in 6476 files` PASS.
- `node scripts/check-spec-traceability.mjs`: `spec traceability: 389 clauses, 101 gates, 374 mechanical, 15 PROCESS, 0 UNENFORCED, 389 falsifiable / 0 not, 389 justified` PASS.
- skip ratchet: PASS, total 43 skipped (was 45 on the parent commit), 0 unmarked.
- migration gates on the new file: `check-migration-review`, `check-migration-rls`, `check-migration-order` PASS
  (`check-migration-only-ddl.mjs` did not finish inside 180 s on the loaded host and was not re-run).
- `check-domain-persistence-contract`: `554 findings ... 554 recorded debt` (no new finding).
- gitleaks `origin/dev..HEAD`: `no leaks found`.
- Semgrep ratchet: could NOT complete. Two full runs under host load 55 to 117 refused the comparison
  with a scan error (`backend/src/financial/financial.service.spec.ts: Timeout`, a file this job does not
  touch; the first run also timed out on `release-catalogue.entries.ts`, the second did not). Semgrep run
  directly on the nine new or changed non-spec backend source files with the repository rule file printed
  no finding. The ratchet needs a re-run on a quiet host.
- Casts: the parent line already carried four `as any` in `backend/src/grades/grades.controller.spec.ts`
  (added by an earlier commit on this unmerged line, not by this job: `git diff cdc24f35e2...HEAD` count 0).
  Replaced with `as never` (the one-argument partial-double form); that spec is 58 passed.
