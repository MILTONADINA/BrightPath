# Admissions read-without-writer trace

Verdict: PARTIAL — source audit delivered; four publishing-authority questions remain.
Base: 63fd42fbbc. Branch: feature/module-admissions-20261221.
No product implementation, route, DTO, grant, catalogue binding, schema or migration changed.

## Scope and method

Read the Admissions entries in the sibling audit's tables.md (52–55) and jobs.md
(J118–J121). Those entries are VERIFY_BEFORE_BUILD candidates, not assigned writer
requirements. Followed the references against this checkout rather than treating
that audit as proof. No database or deployed runtime was queried; this report does
not claim that any hosted table is empty.

Reproduce the named-reference census:

    python3 docs/evidence/module-admissions-census.py

It enumerates 21 Admissions Prisma models, resolves @@map when present, searches
tracked backend, edge, scripts and client source plus SQL for direct Prisma reads,
mutations and raw INSERT/UPDATE/DELETE/MERGE writers, excludes tests/seeds/fixtures,
and emits remaining named references for manual alias/provider/DDL review. No model
in this module has a different mapped table name. The legacy
admission_number_settings model belongs to Settings, not this module. The scanner
is an audit aid, not a gate or a proof about arbitrarily constructed dynamic SQL.
A source-line conservation assertion protects the emitted citations.

Repository-wide model/table-name searches found only the listed runtime readers,
DTO/type projections, test fixtures, migration DDL/constraints/policies and the
capacity trigger read described below for the four candidates. None of those
remaining references is a product publisher. In particular, an INSERT RLS policy
is permission metadata, not a writer; later migration
20261118200100_close_browser_tenant_policies.sql:114–157,177–184,214–221 revokes
direct browser access to these stores. Do not repair this by client Supabase writes.

## Four confirmed source gaps; no publisher authority invented

### admission_policy_versions — question

Schema: backend/prisma/schema.prisma:11664–11678.
Readers:
- backend/src/admissions/admissions-evidence-request.service.ts:79–96
- backend/src/admissions/admissions-evidence-item-helper.ts:344–361
- backend/src/admissions/admissions-decision-helper.ts:232–242
- backend/src/admissions/admissions-offer.service.ts:74–88

FR-002 / BP-APPLICATION-EVIDENCE-REQUEST-001 requires requests within approved
criteria. FR-004 / BP-ADMISSION-DECIDE-001 requires current policy at decision.
FR-006 / BP-ADMISSION-OFFER-ISSUE-001 requires current offer terms. These are
consuming operations, not authority to publish EVIDENCE_CRITERIA or OFFER_TERMS.
The school supplies signed configuration under LB-07-VALUES
(features/feature-04-admissions.md:415); the principal supplies policy at :1239.
Neither the API table (:254–271) nor capability list
(backend/src/common/capabilities/admissions.capabilities.ts:10–36) defines a
publisher operation, actor predicate or approval ceremony.

If empty, a domain call that reaches evidence request/receipt refuses with
ADMISSIONS_POLICY_NOT_CONFIGURED; offer issue refuses the same code; a decision
basis referencing a nonexistent policy is stale (after capacity validation).
This is not an empty applications queue. Reader needs include policy kind, latest
version, purpose allowlist, deadline reference and non-null offer terms. The
original migration explicitly has no default policy (:12–14).

Exact question: Which exact scoped capability and actor may publish each
EVIDENCE_CRITERIA and OFFER_TERMS version, through what school-signoff/approval
ceremony and immutable provenance, and which requirement owns that operation?

### admission_expiry_policy_versions — question

Schema: backend/prisma/schema.prisma:11775–11785.
Reader: backend/src/admissions/admissions-expiry.service.ts:58–64.
FR-010 / BP-APPLICATION-EXPIRE-001 (feature spec :136–137) requires an approved
versioned deadline/recovery policy; it authorizes expiry evaluation, not policy
publication. The same LB-07 school-signoff requirement applies. The original
migration 20261110124251_admission_offer_expiry.sql:1–6 explicitly refuses
expiry without a published policy and :49–61 makes versions append-only.

If empty, a current ISSUED offer reaching evaluation cannot expire; it throws
ADMISSIONS_POLICY_NOT_CONFIGURED (admissions-expiry-helper.ts:27–31). A terminal
offer returns before the policy lookup (:54–55). Reader needs are latest
school-scoped version and deadline_policy_ref, retained in the audit fact
(:107–110); no default deadline or automatic expiry is appropriate.

Exact question: Which exact school-scoped capability/actor publishes an expiry
policy version, how is the approved deadline/recovery policy signed and linked,
and which requirement defines publication and supersession?

### admission_capacity_versions — question

Schema: backend/prisma/schema.prisma:11834–11846.
Readers:
- backend/src/admissions/admissions-capacity.service.ts:89–102
- backend/src/admissions/admissions-decision-helper.ts:216–230
- supabase/migrations/20261110124321_admission_capacity_reservations.sql:116
  (reservation trigger reads the referenced version; not a writer).

FR-005 / BP-ADMISSION-CAPACITY-RESERVE-001 (feature spec :121–122) owns reservation
and release, not publication of the school's programme/period capacity.
FR-004 owns freshness checks. Migration :1–7 says a school publishes an
append-only capacity version; it supplies no authenticated publisher ceremony.
The existing admissions.capacity_reserve capability is not permission to invent
or increase capacity. Reader needs are the latest scoped programme/period version
and capacity, with existing reservations preserving their referenced version.

If empty, reserve refuses ADMISSIONS_CAPACITY_NOT_CONFIGURED; decision basis
validation refuses stale capacity. An existing offer does not imply a published
capacity value or permission to allocate a slot.

Exact question: Which exact scoped actor/capability may publish programme/period
capacity, what approved source and school signoff bind the number, and what rule
reconciles a new lower capacity with already-reserved slots?

### admission_lead_policies — question

Schema: backend/prisma/schema.prisma:11938–11954.
Reader: backend/src/admissions/admissions-lead-intake.service.ts:62–80.
FR-012 / BP-LEAD-001 and FR-013 / BP-LEAD-CAPTURE-001 (feature spec :140–146)
require approved purpose/channel, adult boundary, lawful basis, notice and
retention. FR-015 governs follow-up, not policy publication. Counsel sets basis
and retention (feature spec :395,413–414,571). Migration
20261110124341_admission_leads.sql:6–8 explicitly supplies no default/seed policy;
published_by (:57) is a data column, not an authorization contract.

If empty and server-derived target scope is otherwise available, intake gives
the generic ADMISSIONS_LEAD_NOT_ACCEPTED refusal; no lead or follow-up is created.
The default target source already refuses before this read
(admissions-lead-intake-target.ts:21–24; admissions-lead-intake.service.ts:52–53).
The reader needs latest purpose-specific version, allowed channels, matching
notice version, retention_days and max_pending_leads, not a permissive default.

Exact question: Which exact operator/school-scoped capability and actor may
publish counsel-approved purpose/channel/basis/notice/retention/budget versions,
what signoff evidence must publication retain, and which requirement owns it?

## What a school sees now versus a conditional empty-store symptom

FIRST_SCHOOL_PORTAL_V1 admits none of the Admissions rows
(admissions-release-profile.ts:30–45). AdmissionsReleaseGuard denies before domain
reads (:20–35), using RELEASE.OPERATION.DISABLED (:98–105 in the profile helper).
NoAdmissionsCapabilityGrants also grants nobody anything
(admissions-school-scope.helper.ts:28–36). Therefore the existing release behavior
is typed refusal, not four observed empty school screens. The conditional domain
outcomes above apply only when execution reaches the reader in an appropriately
admitted, authorized future context. A publisher alone would not admit this module.

These readers are not uncalled dead code: evidence controller delegates at
admissions-evidence.controller.ts:86; loadOpenRequest is used by evidence custody;
decision service invokes assertCurrentBasis at admissions-decision.service.ts:82;
offer controller delegates at admissions-offer.controller.ts:84; capacity and
expiry services have mounted handlers/jobs; lead public controller delegates at
admissions-lead-public.controller.ts:57. No dead reader was deleted.

## Existing writers: disproved gaps, skipped (not claimed enabled)

Paths below are relative to backend/src/admissions/. Commits are existing history,
not commits created by this task. These are product writers even though profile
and grant containment remains; seeds/mocks do not establish enabled writers.

| Table | Existing creator file:line | Existing implementation commit |
|---|---|---|
| admission_applications | admissions-lead-conversion.service.ts:95 | fcb7d9855e (DRAFT lineage only; applicant submission is feature 05) |
| admission_evidence_requests | admissions-evidence-request.service.ts:102 | 01b346d2c6 |
| admission_reviews | admissions-review.service.ts:89 | 078dac6b35 |
| admission_decisions | admissions-decision.service.ts:87 | 210535ef54 |
| admission_offers | admissions-offer.service.ts:129 | d94545f28f |
| admission_corrections | admissions-correction.service.ts:106 | 3dadd1198e |
| admission_appeals | admissions-appeal.service.ts:64 | 73f8a2daa1 |
| admission_capacity_reservations | admissions-capacity.service.ts:137 | 6ba2859861 |
| admission_offer_responses | admissions-offer-response-helper.ts:187 | 6526f4c2b7 |
| admission_withdrawals | admissions-withdrawal-helper.ts:207 | 6526f4c2b7 |
| admission_outbox | admissions-fact.helper.ts:30 | 87e13b0ace |
| admission_leads | admissions-lead-intake.service.ts:117 | fcb7d9855e |
| admission_lead_followups | admissions-lead-followup.service.ts:104 | fcb7d9855e |
| admission_lead_conversions | admissions-lead-conversion.service.ts:102 | fcb7d9855e |
| admission_evidence_items | admissions-evidence-item-helper.ts:563 | 4edec20d42 |
| admission_evidence_verifications | admissions-evidence-item-helper.ts:634 | 4edec20d42 |
| admission_notice_delivery_attempts | admissions-outbox-relay-helper.ts:146 | 5ec0c50146 |

## Executed verification

Dependency prerequisite: CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
Output: Lockfile is up to date, resolution step is skipped
Output: Already up to date
Memory guard before Jest and tsc: python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600
Outputs: OK level=1 swap_rate=0p/s available=69.8GB swap_used=0.0GB
         OK level=1 swap_rate=0p/s available=62.6GB swap_used=0.0GB

Each selected backend suite ran once, combined in this command:

    nice -n 10 pnpm --filter backend exec jest src/admissions/fr-002-evidence-request.spec.ts src/admissions/fr-004-decision-conflict-and-staleness.spec.ts src/admissions/fr-005-capacity-reservation.spec.ts src/admissions/fr-010-application-expiry.spec.ts src/admissions/fr-013-lead-intake.spec.ts src/admissions/fr-017-admissions-release-gate.spec.ts --maxWorkers=2

Output: Test Suites: 6 passed, 6 total
Output: Tests:       95 passed, 95 total
Last line: Ran all test suites matching src/admissions/fr-002-evidence-request.spec.ts|src/admissions/fr-004-decision-conflict-and-staleness.spec.ts|src/admissions/fr-005-capacity-reservation.spec.ts|src/admissions/fr-010-application-expiry.spec.ts|src/admissions/fr-013-lead-intake.spec.ts|src/admissions/fr-017-admissions-release-gate.spec.ts.

Type check, from backend, once:

    NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit --incremental false -p tsconfig.json && printf 'PASS: backend tsc --noEmit --incremental false -p tsconfig.json\n'

Last line: PASS: backend tsc --noEmit --incremental false -p tsconfig.json

    node scripts/check-backend-jest-mount-scope.mjs

Last line: PASS: 7056 backend jest specs read only inside backend/ (INV-VERIFY-097)

    node --test scripts/script-tests-registered.test.mjs

Output: ℹ pass 15
Output: ℹ fail 0
Last line: ℹ duration_ms 204.424458

No backend production/test file changed, so module coverage comparison and new
product mutation proofs are not applicable. No new database write needs replay.
No Docker, whole backend suite, browser, production call or migration apply ran.
The canonical backend receipt remains unrun:
node scripts/canonical-backend-verification.mjs run (orchestrator-owned Docker gate).

## Audit-tool anomaly and break/restore proof

LESSONS: audit citations shifted | preserved newlines during comment removal |
module-admissions-census.py:40 used a whitespace expression that could consume
newlines | :41 now asserts source-line conservation | reintroduced the old
expression, ran python3 docs/evidence/module-admissions-census.py, and observed:

AssertionError: Comment stripping moved source lines: apps/flutter/integration_test/adr012_device_custody_test.dart

Restored the horizontal-whitespace expression and ran the census once:
CENSUS: 21 admissions models; 4 read-without-detected-writer candidates
GAP: admission_policy_versions; readers=5; detected_writers=0
GAP: admission_expiry_policy_versions; readers=1; detected_writers=0
GAP: admission_capacity_versions; readers=3; detected_writers=0
Last line: GAP: admission_lead_policies; readers=1; detected_writers=0

The first exploratory census output had shifted citations in comment-heavy
files; it is superseded by this restored run and is not used as line evidence.
A tool-kernel eviction also required re-importing search helpers; subsequent
lookup cells explicitly imported their dependencies. Neither affected repo code.

## Owner handoff

catalogue_entries_needed: [] (no routes added; names/operation ids must follow
the owner-approved publisher contracts, not invented placeholders).
regen_needed: [] (no controller/DTO/wire/schema change).
baseline_changes_needed: [] (none requested or edited).
New invariant text: none.

Follow-ups: owner/CTO to assign the four publication requirements, scoped actors,
signoff/provenance and supersession rules; then implement the governed writers
with failing-first, scope/idempotency/audit, real persistence and mutation proofs,
and hand new routes to the catalogue owner before any release admission.
Existing feature consumers and the school's supply of policy values do not by
themselves authorize arbitrary staff CRUD over authoritative policy stores.
