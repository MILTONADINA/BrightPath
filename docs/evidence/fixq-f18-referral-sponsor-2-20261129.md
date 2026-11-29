# fixq-f18 second pass: sponsor link (FR-016) and referral recipient capability (FR-026)

Date 2026-11-29. Follows `docs/evidence/fixq-f18-referral-sponsor-20261129.md` (first pass). Money-adjacent: every
line is for CTO review. Everything stays dark: the admission guard answers the single disabled response and no role is
mapped to any of these capabilities. Feature 21 is not changed: `learner_relationships` and its rules are only read
(`isRelationshipLive` is imported, not edited; no Prisma relation was added to the Feature 21 model).

Commits (one per row, plus a build fix, plus this record):
- `02d927eaa9` item 2, referral recipient capability
- `2dd370c416` item 2, build fix (the recipient helper's client type; Jest is transpile-only and did not see it, `nest build` did)
- `501cbc9623` item 1, sponsor link

Order note: both rows were written test-first. The red runs (before the fix) are quoted below.

## Item 2 — a referral recipient must hold `finance.plan.referral.read`

1. Still true on this tree: yes. `finance-plan-referrals.service.ts` `create` stored any `recipient_id` and `read` checked
   only that the caller was the named recipient (first-pass record, section "Recipient existence is not verified at creation").
2. Clause: NEW-CLAUSE (clause id reserved by the CTO). General text: "A disclosure to a named actor outside the owning
   function MUST require, at creation and at every read, that the actor holds a LIVE grant carrying the disclosing capability in the
   same tenant and school; a failing actor is refused with the answer used for an unknown resource." Existing clauses it rests on:
   INV-TENANCY-013, INV-AUTHZ-021.
3. Test first: `backend/src/finance-adjustments/rows/referral-recipient-capability.spec.ts` (12 tests). Red run before the fix:
   `Tests:       11 failed, 1 passed, 12 total`.
4. Fix. The capability id already exists in the vocabulary (`backend/src/common/capabilities/finance-adjustments.capabilities.ts`
   line 24, `'finance.plan.referral.read'`, added by the first pass), so nothing was added there and no role holds it.
   The lookup is `liveSchoolGrantRows` (`auth/role-grants/school-capability-grants.helper.ts`), the role-grant store's current-grant
   read (status ACTIVE, inside its interval, no revocation fact, active leaf school of the tenant), combined with the vocabulary's own
   role mapping `financeAdjustmentsCapabilitiesForRole` (`FINANCE_ADJUSTMENTS_GRANTS`, empty). Helper:
   `finance-plan-referral-recipient.helper.ts` `recipientHoldsReferralCapability`.
   Reading taken (one line): `schoolCapabilityGrants` is not used because its capability type is the closed list A catalogue, which
   this capability is not part of; the mapping is the vocabulary's, and no role is mapped, so today every recipient is refused.
   - creation: refused with `FINANCE_RESOURCE_NOT_FOUND` "Not found" (the module's answer for an unknown plan; identical message), before
     the transaction, so nothing is written (no referral, no audit, `writes` empty);
   - every read: the same check for the caller, after the referral lookup; a miss is the same not-found, with no read audit.
   - Optional injection token `REFERRAL_ROLE_GRANTS` lets a test supply a mapping; production resolves the default.
   Sweep for the same shape (a disclosure to a named actor whose standing is not re-read): the sponsor read (item 1) is the only
   sibling and re-reads the relationship on every request. No other module reader discloses to a non-finance actor.
5. Mutation proofs (restored afterwards, `cmp` identical): create check removed `Tests:       9 failed, 3 passed, 12 total`; read check
   removed `Tests:       2 failed, 10 passed, 12 total`; school match removed `Tests:       1 failed, 11 passed, 12 total`; capability match
   removed `Tests:       3 failed, 9 passed, 12 total`; restored `Tests:       12 passed, 12 total`.
   Also covered by separate tests: other school, other tenant, revoked grant, expired grant, not-yet-effective grant, deactivated school,
   non-ACTIVE grant, role without the capability, the real (empty) mapping, and a read after the mapping loses the capability.

## Item 1 — a sponsor reads only credits linked to its own sponsorship

1. Still true on this tree: yes (first-pass record, open question 2). The read used `resolveLiveLearnerSet`; red run:
   `Tests:       12 failed, 4 passed, 16 total` (two sponsors saw each other's credits; an unlinked award was shown).
2. Clause: NEW-CLAUSE (reserved). General text: "A disclosure to a funder MUST be admitted by a recorded link between the funder's own
   relationship and the specific resource it funded, never by a relationship to the learner alone; a resource with no link is disclosed
   to no funder; every request re-reads the relationship." Rests on INV-TENANCY-013, INV-AUTHZ-021, INV-TENANCY-030.
3. Database: `supabase/migrations/20261129140000_aid_award_sponsorships.sql` (new file; nothing already on `origin/dev` edited). Table
   `aid_award_sponsorships`: tenant, school, `award_id` (an `aid_decisions` row), `sponsor_relationship_id` (a `learner_relationships`
   row), `created_by`, `created_at`, `intent_id`, `request_digest`. Unique `(award_id, sponsor_relationship_id)` and `(tenant_id,
   intent_id)`; composite same-scope foreign keys to both parents; RLS with deny-direct policy; UPDATE/DELETE/TRUNCATE refused by
   `finance_adjustments_reject_mutation`; scoped indexes; restore note. Nothing is backfilled: every existing award has no link, so
   every sponsor reads an empty page. Name follows the module's `aid_*` convention. Prisma model `aid_award_sponsorships` with a
   relation to `aid_decisions` only.
   What the database does NOT check: that the relationship is a sponsor-purpose, principal-type relationship of the award's learner
   (a foreign key cannot join `aid_applications`); the service checks it before the insert.
4. Writers. Two places create a sponsored award or apply one: `AidAwardsService.decide` (approves; the only place an award exists) and
   `applyCredit` (applies). The sponsor identity belongs to the award, so it is carried by the decision: new OPTIONAL
   `sponsor_relationship_id` (UUID, validated) on `FinanceAdjustmentsAidDecisionDto`; the link is written in the decision's own
   transaction (`recordDecisionSponsor`), so a failing link rolls the decision back. A decision without it has no link. `applyCredit` is
   unchanged (it draws on an award whose link is already recorded, or is recorded later by the new operation); reading taken under
   standing clarification (e): one writer per award identity, no second field that could disagree with the first.
   A decline that names a sponsor is refused `FINANCE_STATE_INVALID` and nothing is recorded.
5. The new operation: `aid.award.sponsor_link`, `POST /api/v1/aid/decisions/:id/sponsorships`, body `{intent_id,
   sponsor_relationship_id}`, response the existing `FinanceAdjustmentsAidRecordResponseDto` with `record: 'sponsorship'`, `state:
   'linked'`. Capability: the existing `aid.decision.record` (no new capability: reading (e), fail closed; no role holds it either).
   Registered in `finance-adjustments.catalogue.ts`, `release-catalogue.entries.ts` and, through its generator
   `node scripts/generate-operation-catalogue.mjs`, `backend/operation-catalogue.json` (count 3306 to 3307). Durable idempotency
   (`commitOnce`, unique intent, semantic digest bound to operation, tenant, school, actor, award id and body); audit fact
   `aid.award.sponsorship_linked`. Refusals, all `FINANCE_RESOURCE_NOT_FOUND` "Not found" (same message as an unknown id): unknown or
   other-school or other-tenant award, unknown relationship, a relationship of another learner, school or tenant, another purpose, a
   guardian-type party, or one that is not live now. A decision with no award is `FINANCE_STATE_INVALID`. The same pair under a new
   intent is `FINANCE_STATE_INVALID`; the same intent with a changed body is `FINANCE_INTENT_REUSED`.
   Reading taken: the relationship must be live at link time (fail closed), so an ended relationship cannot be newly linked.
6. The read (`aid-sponsor-credits.service.ts`, `aid-sponsor-relationships.helper.ts`): the caller's live relationships
   (principal-type party, purpose `sponsor`, active or narrowed, inside its interval, tenant and the one granted school, re-read per
   request, rows re-checked in memory with `isRelationshipLive`) give pairs (relationship id, learner id). A credit is returned only if
   its decision (tenant, school, outcome `award`) matches one pair: the decision's application has that learner AND the decision has a
   link row to that relationship (tenant, school). An award with no link matches nothing. No total in the page; a named award the caller
   may not read is refused exactly like an unknown one (unchanged).
7. Tests: `rows/aid-award-sponsorship.spec.ts` (16 tests), fixture `rows/sponsor-credit-fixtures.ts` (extended; the 13 tests of
   `f18-row-proofs-us18.7.spec.ts` pass unchanged): two sponsors of one learner each see only their own (and a shared award, linked to
   both, shows to both); an unlinked award is invisible to both, refused like an unknown one, and no count or cursor position reveals it;
   a forged link between an award and a relationship of another learner discloses nothing; a revoked or ended relationship ends the read
   at the next request, the other sponsor unaffected; the write refusals above, nothing written; replay and a changed body; two
   concurrent first writes (same intent: one row, one audit, one replay; two intents for one pair: one row, one `FINANCE_STATE_INVALID`);
   money: the credits and every award amount are byte-identical before and after and the only models written are
   `aid_award_sponsorships` and `audit_logs` (the double records and refuses any write to a credit, invoice or ledger model); the
   decide path (link in the same transaction, decision rolled back with a failing link, no link without the field); DTOs; catalogue,
   dark, deny-by-default, real guard, controller delegation.
   What the unit double proves and what needs real PostgreSQL: the double evaluates the exact predicates the services send, enforces the
   two unique constraints in memory, rolls back only the failing transaction's own rows, and interleaves the two concurrent writes on
   one event loop. It proves the service asks the right question, fails closed and recovers from a lost unique race. It does NOT
   prove that two PostgreSQL connections racing the same first write are serialised by the unique indexes. That needs real
   PostgreSQL with two sessions; not run here. `supabase/migrations/tests/aid_award_sponsorships.test.mjs` (PGlite, ONE connection) proves
   the real migration's unique keys, same-scope foreign keys, RLS deny-direct and append-only triggers.
8. Mutation proofs (restored afterwards, `cmp` identical):
   - link predicate dropped from the read: `Tests:       5 failed, 24 passed, 29 total`
   - learner half of the pair dropped from the read: `Tests:       1 failed, 28 passed, 29 total`
   - liveness (state predicate and `isRelationshipLive`) dropped: `Tests:       2 failed, 27 passed, 29 total` (either layer alone is redundant by design)
   - relationship validation dropped from the write: `Tests:       2 failed, 27 passed, 29 total`; learner predicate of that validation dropped: `Tests:       2 failed, 27 passed, 29 total`
   - decide no longer writes the link: `Tests:       2 failed, 27 passed, 29 total`
   - award outcome check dropped from the link operation: `Tests:       1 failed, 28 passed, 29 total`
   - school predicate dropped from the award lookup: `Tests:       1 failed, 28 passed, 29 total`
   - replay lookup dropped: `Tests:       6 failed, 23 passed, 29 total`
   - migration: unique `(award_id, sponsor_relationship_id)` removed: `ℹ fail 1` (and `ℹ pass 4`); restored `ℹ pass 5`
   - restored: `Tests:       29 passed, 29 total`
   Two mutations first passed (outcome check, award-school predicate) because the default fixture world already contained the link or
   the relationship's learner mismatch refused first; the tests were tightened so each check is isolated, then the mutations failed as shown.

## Item 3
The funded-credit read stays a Feature 18 projection (`aid.credit.sponsor_read`, `PURPOSE_PROJECTIONS` untouched). No file under
`backend/src/identity/` was changed.

## Every wire-shape change (openapi.json and the Dart SDK are NOT regenerated: the CTO's batch step)
1. New route `POST /api/v1/aid/decisions/:id/sponsorships`, body `{intent_id (uuid), sponsor_relationship_id (uuid)}`, 201
   `FinanceAdjustmentsAidRecordResponseDto {id, record: 'sponsorship', state: 'linked', replayed}`.
2. `POST /api/v1/aid/decisions` body: one new OPTIONAL field `sponsor_relationship_id` (uuid). Additive.
3. `FinanceAdjustmentsAidRecordResponseDto.record` documented enum gains `'sponsorship'`. Additive.
4. New operation id `aid.award.sponsor_link` (capability `aid.decision.record`, existing). No new capability string.
5. Behaviour change (named by the task): `GET /api/v1/aid/sponsor-credits` returns only credits of linked awards; every existing award has
   no link, so every sponsor now reads an empty page until links are recorded. Response shape unchanged.
No existing field, status or route was removed or renamed.

## Still red until the CTO regenerates `openapi.json` (by construction)
- `src/common/validation/G3.6.release-route-validation-census.spec.ts` (resolves a catalogue binding through `openapi.json`)
- `src/common/validation/openapi-projected-response.spec.ts` (every `@ProjectedResponse` DTO needs a published schema)
Run in this job: `Tests:       2 failed, 8 passed, 10 total`.

## Checks run in this job
See the final report for the quoted result lines (build, module folder, ratchets, traceability, gitleaks, cast count).
