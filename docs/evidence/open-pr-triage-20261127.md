# Open pull-request triage — 2026-11-27

Read-only triage of the open pull requests that predate the current batch work.
I did not close, merge, comment on, label or push anything. Each pull request
head was fetched as a local `pr-<n>` ref (`git fetch origin pull/<n>/head:pr-<n>`)
and compared with `origin/dev` at `ece696d1665ce0f99bad00b48d3af5ce0c84df9f`
(merge of #814). #815 and #816 are current and were excluded.

How to read this: "on dev" means the behaviour exists on `origin/dev` today. I
checked it with `git grep`/`git show` on `origin/dev`, not from titles. Almost
none of the old pull requests landed by ancestry. The work was rebuilt: most of
it reached dev through #566 ("Batch 1: combined integration tree") under new
file names and new migration timestamps (`2026111012xxxx_<feature>_...`). For
that reason "present by path" is low for most pull requests even when the
behaviour is on dev.

## Summary table

Age is measured from the creation date to 2026-11-27.

| PR | Title (6 words) | Age | Class | Carried on dev by | Reason |
|---|---|---|---|---|---|
| 521 | Portal on ADR-005 BFF cookie session | 17 d | SUPERSEDED | #568 (`9068095e21` "rebuild of #521 on dev") | Rebuilt on dev; 3 of 4 review defects fixed, cross-tab CSRF defect still present |
| 530 | Pure Ed25519 release manifest verifier | 17 d | SUPERSEDED | `557e6bd08b` via #566 | Dev has the verifier, and it is wired (the pull request left it unwired); 2 latent review findings remain |
| 532 | Per-learner batch enrolment, required withdraw date | 17 d | SUPERSEDED | #566 (`57cadd2111`), #683, #691 | `enrollments/batches` module and required `effective_at` on dev |
| 533 | Payment reversal currency guard, portal action | 17 d | PARTLY_SUPERSEDED | #747 (`7fb1d47191`), #764 | Portal request/queue on dev; approval-time invoice-currency check absent |
| 534 | Invoices from fee version, settlement, corrections | 17 d | SUPERSEDED | #566 (`8a6bc45913`, `7810f13878`), #757 | `finance-adjustments` settlements and corrections on dev |
| 535 | BFF recovery, invitation, TOTP ceremonies | 17 d | SUPERSEDED | #566 (`8ffce5f3b9`), #626, #628, #574 | `web-ceremonies` on dev; a recovery revocation gap from review is still present |
| 537 | Fee-policy draft/publish portal screens, audit | 17 d | SUPERSEDED | #566 (`0f66cc4731`) | Collection fee-draft editor and audit rows on dev |
| 538 | Clear 25 portal hook type errors | 17 d | SUPERSEDED | #572, #610 | Portal typecheck baseline is 0 on dev |
| 539 | Operator audit search control-plane only | 17 d | PARTLY_SUPERSEDED | allowlist pre-existing (`60f59c9abf`), #681 | Allowlist on dev; metadata-only projection and denial audit absent |
| 540 | Scoped list counts, cohort export | 17 d | SUPERSEDED | #566 (`58b8f8663d`, `adb316495f`) | `52_cohort_export_lifecycle` and export module on dev |
| 541 | Clear 34 unused-local portal type errors | 17 d | SUPERSEDED | #566 (`da50d723e9`), #572 | Same `selector-option-types` on dev; baseline 0 |
| 544 | Rebind product task write scopes | 17 d | STILL_NEEDED | none | Spec says the rebind "has not landed"; must be redone, not rebased |
| 545 | Tenant activation gated on approved terms | 17 d | SUPERSEDED | #566 (`928c413b70`) | `36_tenancy_lifecycle*` migrations, activation service, retired upsert |
| 546 | Nullable surname, field errors, UX | 17 d | PARTLY_SUPERSEDED | #566 (`58b8f8663d`) | Mononyms stored as `''`, not NULL; no nullable-column migration |
| 547 | Versioned level structures, school subjects | 17 d | SUPERSEDED | #566 (`da031ce981`, `decbf7152e`) | `24_locale_policy` with school-scoped `academic_subject_versions` |
| 549 | Calendar draft/publish, cohort, assignment versions | 17 d | PARTLY_SUPERSEDED | #566 (`72ff662db8`), #762, #777 | Versions on dev; cohort draft→publish state absent |
| 552 | Grade publication draft/submit/approve | 17 d | SUPERSEDED | #566 (`bc736323bc`) | `academic-publication` submissions with `base_versions` |
| 556 | Enforce INV-AUTHZ-003 and INV-MONEY-005 | 17 d | SUPERSEDED | #625 (`4e1bacba78`), #609 (`e4e64278f3`) | Both clauses enforced on dev by other gates |
| 557 | MUI ui shims forward sx | 17 d | SUPERSEDED | #572, #610 | Typecheck baseline 0; review defect not present on dev |
| 564 | P5 batch 1, six features | 17 d | PARTLY_SUPERSEDED | #566 | 56/57 migrations on dev; two review-thread fixes never landed |
| 615 | Recorded V1 staff grade journey | 6 d | SUPERSEDED | #677 (`b3c18ba045`), #708 | Grade journey is a browser e2e on dev |
| 670 | Purge surviving reinstall custody (F9) | 4 d | PARTLY_SUPERSEDED | `f57f01640a` (F9 purge) | Bootstrap wiring on dev; legacy-accessibility read-back absent |
| 673 | create-github-app-token 3.2.0→3.4.0 | 4 d | DEPENDENCY_UPDATE | — | Touches an approved privileged-action pin; fails workflow-guards |
| 674 | trufflehog 3.99.2→3.100.1 | 4 d | DEPENDENCY_UPDATE | — | Current, one line, no pin conflict |
| 796 | Flutter riverpod/freezed/drift_dev bumps | 0 d | DEPENDENCY_UPDATE | — | Includes freezed major 3→4; CI job ran 0 steps |
| 797 | 17 development-dependency updates | 0 d | DEPENDENCY_UPDATE | — | Bumps `@lhci/cli`, which a gate test pins to 0.15.1 |
| 798 | 35 production-dependency updates | 0 d | DEPENDENCY_UPDATE | — | Minor/patch production bumps; needs gates run |
| 324 | supabase_flutter 2.16.0→2.18.3 (to main) | 39 d | DEPENDENCY_UPDATE | — | Dev and main locks are already at 2.18.3 |
| 342 | json_serializable 6.14.1→6.15.2 (to main) | 32 d | DEPENDENCY_UPDATE | — | Targets `main`; the branch policy forbids it |

## Mechanical state (all old pull requests)

Commands:
- `git merge-base --is-ancestor pr-<n> origin/dev`
- `git log --oneline origin/dev..pr-<n> | wc -l`
- `git cherry origin/dev pr-<n>`
- `git merge-tree --write-tree origin/dev pr-<n>`

Decisive output: none of the pull requests is an ancestor of dev, and none has
a commit with an equivalent patch on dev (`cherry_eq=0` for all of them). Only
615 and the five dependency pull requests 673/674/796/797/798 still merge
cleanly. Conflicts per pull request:

```
PR 521 ancestor=no ahead=13 cherry_eq=0 cherry_new=12 mergetree_exit=1 files=66   conflicts=39
PR 530 ancestor=no ahead=2  cherry_eq=0 cherry_new=2  mergetree_exit=1 files=4    conflicts=2
PR 532 ancestor=no ahead=9  cherry_eq=0 cherry_new=9  mergetree_exit=1 files=94   conflicts=16
PR 533 ancestor=no ahead=2  cherry_eq=0 cherry_new=2  mergetree_exit=1 files=32   conflicts=3
PR 534 ancestor=no ahead=14 cherry_eq=0 cherry_new=14 mergetree_exit=1 files=58   conflicts=11
PR 535 ancestor=no ahead=14 cherry_eq=0 cherry_new=13 mergetree_exit=1 files=59   conflicts=8
PR 537 ancestor=no ahead=3  cherry_eq=0 cherry_new=3  mergetree_exit=1 files=41   conflicts=4
PR 538 ancestor=no ahead=8  cherry_eq=0 cherry_new=8  mergetree_exit=1 files=85   conflicts=37
PR 539 ancestor=no ahead=4  cherry_eq=0 cherry_new=4  mergetree_exit=1 files=41   conflicts=10
PR 540 ancestor=no ahead=54 cherry_eq=0 cherry_new=52 mergetree_exit=1 files=230  conflicts=22
PR 541 ancestor=no ahead=2  cherry_eq=0 cherry_new=2  mergetree_exit=1 files=33   conflicts=10
PR 544 ancestor=no ahead=1  cherry_eq=0 cherry_new=1  mergetree_exit=1 files=101  conflicts=4
PR 545 ancestor=no ahead=26 cherry_eq=0 cherry_new=26 mergetree_exit=1 files=111  conflicts=26
PR 546 ancestor=no ahead=10 cherry_eq=0 cherry_new=10 mergetree_exit=1 files=55   conflicts=23
PR 547 ancestor=no ahead=23 cherry_eq=0 cherry_new=23 mergetree_exit=1 files=65   conflicts=3
PR 549 ancestor=no ahead=20 cherry_eq=0 cherry_new=19 mergetree_exit=1 files=84   conflicts=23
PR 552 ancestor=no ahead=1  cherry_eq=0 cherry_new=1  mergetree_exit=1 files=69   conflicts=11
PR 556 ancestor=no ahead=2  cherry_eq=0 cherry_new=2  mergetree_exit=1 files=6    conflicts=3
PR 557 ancestor=no ahead=10 cherry_eq=0 cherry_new=10 mergetree_exit=1 files=114  conflicts=51
PR 564 ancestor=no ahead=8  cherry_eq=0 cherry_new=7  mergetree_exit=1 files=694  conflicts=286
PR 615 ancestor=no ahead=1  cherry_eq=0 cherry_new=1  mergetree_exit=0 files=1    conflicts=0
PR 670 ancestor=no ahead=2  cherry_eq=0 cherry_new=2  mergetree_exit=1 files=8    conflicts=2
```

Pull requests 521–564 are 5,773–5,933 commits behind dev
(`git rev-list --count pr-<n>..origin/dev`), so rebasing any of them is not
realistic. Anything still wanted from them has to be cherry-picked as a new
`feature/*` change.

Migration presence: `migobjs.sh` lists each `CREATE TABLE/FUNCTION/TYPE` name
in a pull request's added migrations and greps dev's migrations for the same
name. Results per pull request (objects / absent on dev): 532 2/2, 534 2/2,
540 12/6, 545 16/8, 546 2/1, 547 7/3, 549 4/3, 564 78/0. Most "absent" names are
trigger functions, which dev names differently. The tables that exist only in a
pull request are named in its section below.

Review threads: I queried them with the GraphQL `reviewThreads` field. Every
old pull request's review threads are unresolved except 564's. 564's two
threads are resolved, but neither fix reached dev (see the defects list).

## Per pull request

### 521 — SUPERSEDED (rebuilt by #568)
- `git log origin/dev --grep 'rebuild of #521'` → `9068095e21 feat(portal): run the portal on the ADR-005 BFF cookie session (rebuild of #521 on dev)` (merge `037da756bf`, #568).
- On dev: `apps/portal/src/lib/auth/supabase-client.ts:13` `persistSession: false, autoRefreshToken: false`; `backend/src/auth/bff-web-session.controller.ts:60` `@Controller('auth/web-session')`, `:99` `@Get('status')`.
- Review threads (4 unresolved), checked against dev:
  - MFA lookup via `supabase.auth.getUser()`: fixed. `apps/portal/src/lib/auth/authService.ts:62` `const principal = currentWebSessionPrincipal() ?? (await webSessionStatus());`
  - Realtime toast keyed on the provider token: fixed. `apps/portal/src/components/common/RealtimeToast.tsx:78` `enabled: !!user?.id,`
  - Cross-tab CSRF after handle rotation: **still present** (see defects list).
  - Reload after JWT expiry: not verified in this pass.

### 530 — SUPERSEDED (`557e6bd08b`, first on dev via #566)
- On dev: `backend/src/common/release-manifest-verifier.ts:176` `export function verifyQuorum(`, `:226` `export function verifyReleaseManifest(`. It is wired: `backend/src/cohort-profiles/release-manifest-admission.service.ts:94` `const result = verifyReleaseManifest(`.
- Review threads (2 unresolved): both conditions still exist in dev's verifier, but neither is reachable today (see the latent findings in the defects list).

### 532 — SUPERSEDED (learner-batch module, #566 + #683 + #691)
- On dev: `backend/src/enrollments/learner-batch/learner-batch.controller.ts:59` `@Controller('enrollments/batches')`; `backend/src/enrollments/dto/withdraw-enrollment.dto.ts:29` `effective_at!: string;` (required, explicit offset); `supabase/migrations/20261110124431_96_learner_batches_invitation_revocations.sql:22` `CREATE TABLE IF NOT EXISTS public.learner_batches (`.
- Migrations that exist only in this pull request: `20261109200000_learner_onboarding_intents.sql` (`learner_onboarding_intents`) and `20261110100000_enrollment_batch_intents.sql` (`enrollment_batch_intents`). Not needed: dev keeps per-item intent in `learner_batch_items`.
- Review thread "soft-deleted learners in admission-number conflicts": not present on dev. `learner-batch-validate.helper.ts:196` queries `where: { tenant_id: scope.tenantId, admission_number: { in: numbers } }` with no `deleted_at` filter. The other three threads target this pull request's own helpers, which are not on dev.

### 533 — PARTLY_SUPERSEDED
- On dev: `apps/portal/src/pages/finance/collection/ReversalsPage.tsx`, `ReversalRequestForm.tsx`, `ReversalQueue.tsx` (added `7fb1d47191`, via #747); #764 `fix(portal): keep the recorded reversal decision on screen ...`.
- Not on dev: the approval-time refusal "Payment currency does not match the invoice currency" (`payment-reversal-decision.helper.ts` in the pull request). `git grep -i currency` returns nothing in dev's `finance-exact-relation-guard.helper.ts` or `refund-invoice-reversal.helper.ts`.
- Probably not needed. On dev the payment currency is derived from the invoice at creation (`backend/src/finance/manual-payment-create.helper.ts:100` `// Currency is backend-derived, not an HTTP input. For invoice-linked rows,`), so a mismatch cannot be created through that path. Decision: finance owner, whether a defence-in-depth re-check is wanted.

### 534 — SUPERSEDED (finance-adjustments, #566 + #757)
- On dev: `backend/src/finance-adjustments/finance-settlements.controller.ts:48` `@Post('settlements/manual')`, `:75` `@Post('corrections')`, `:90` `@Post('corrections/:id/approve')`; `backend/src/finance/bulk-invoice-generation.helper.ts:237` `fee_policy_version_id: feePolicyVersionId,`; `backend/prisma/schema.prisma:12963` `@@unique([tenant_id, organization_id, bank_reference], ...)`.
- Migrations that exist only in this pull request: `20261110120000_invoice_corrections.sql` (`invoice_corrections` table), `20261110103000_fee_policy_invoice_issue.sql`, `20261110140000_manual_settlement_source_reference.sql`. Dev models corrections and settlements in the collection ledger instead.
- The review thread (balance coherence after a correction) targets this pull request's `invoice-correction-decision.helper.ts`, which is not on dev.

### 535 — SUPERSEDED (web-ceremonies, #566 + #626 + #628 + #574)
- On dev: `backend/src/auth/web-ceremonies/recovery-ceremony.helper.ts:137` `if (!PasswordPolicy.validate(newPassword).valid)`; `backend/src/auth/web-ceremonies/invitation-setup.helper.ts:124` `if (!PasswordPolicy.validate(input.newPassword).valid) {`. This fixes the review thread "enforce the password policy before accepting an invitation".
- "Connect provider MFA completion to the global MFA policy" was fixed by #574: `489ea3f915 Merge pull request #574 from MILTONADINA/fix/bff-mfa-elevation-20261119`.
- "Revoke backend bearer authority during password recovery": **still present** (see defects list).

### 537 — SUPERSEDED (#566)
- On dev: `apps/portal/src/pages/finance/collection/FeeDraftEditor.tsx` (added `0f66cc4731`); `apps/portal/src/pages/finance/collection/collection-api.ts:64` `headers: { 'Idempotency-Key': intentId },`; `backend/src/finance/fee-policy-publish.helper.ts:104` `export function writeFeePolicyAudit(`.
- The review thread about colon-separated idempotency keys targets this pull request's own client. Dev sends an intent id, which `backend/src/finance/fee-policy-controller.helper.ts:118` `const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{8,128}$/;` accepts.

### 538, 541, 557 — SUPERSEDED (portal typecheck to 0, #572 / #610)
- `git show origin/dev:apps/portal/.typecheck-baseline` → `0`; merges `0c1db3e23b Merge pull request #572 ...` (`fix(portal): portal typecheck 2654 -> 0 errors`) and `f33aa8d47a Merge pull request #610 ...` (`typecheck back to baseline 0`).
- 541: dev already imports the same helper module, `apps/portal/src/components/shared/Selectors.tsx:17` `import type { ClassOption, HouseOption, PeriodOption, SubjectOption } from './selector-option-types';`.
- 557 review thread (function-valued `sx` passed to a state setter in `SelectParts.tsx`): not present. `git grep -E 'setContentSx|contentSx'` on dev `apps/portal/src/components/ui` returns nothing.

### 539 — PARTLY_SUPERSEDED
- On dev: `backend/src/platform/platform-audit-pagination.helper.ts:19` `const allowed: string[] = [...CONTROL_PLANE_AUDIT_RESOURCE_TYPES];`. Support elevation is absent from release 1: `backend/src/auth/auth.module.ts:108` `// O-05-2 (feature 05): /auth/impersonation/* is absent from the release-1`.
- Not on dev:
  - The metadata-only projection. Dev's `searchAuditLogPage` calls `prisma.audit_logs.findMany({ where, orderBy, ... })` with no `select` (`platform-audit-pagination.helper.ts:64-69`), so `changes`, `ip_address` and `user_agent` are returned to the operator.
  - The `AUDIT_SEARCH_SCOPE_DENIED` denial fact in `audit-search.service.ts`.
- Spec: `features/feature-37-tenant-isolation.md:69` (FR-002) requires control-plane facts only and does not mention payload redaction; FR-013 (`:80`) requires "minimum projection" for exceptional support access. Decision: security owner, whether operator audit search must omit payloads.

### 540 — SUPERSEDED (#566)
- On dev: `supabase/migrations/20261110124425_52_cohort_export_lifecycle.sql` creates `export_jobs`, `export_artifacts`, `export_recipients`, `export_retrievals`, `export_disclosure_receipts`, `export_snapshot_members`; `backend/src/academic/courses-page.helper.ts:17` `/** Stable, bounded course page with authoritative completeness metadata. */`.
- Tables that exist only in this pull request: `export_physical_issues` (`20261110101423_feature52_physical_issue_custody.sql`) and `export_retained_reports` (`20261110102403_feature52_retained_report_policy.sql`). Dev covers official issue in `backend/src/export/cohort-export-official-issue.helper.ts` and retained reports in `sync_retained_reports` (`20261110124201_sync_retained_reports.sql`).

### 544 — STILL_NEEDED (but redo, do not rebase)
- The diff outside the anchors is four one-line generated JSON files (`docs/product/PRODUCT_DEVELOPMENT_TASKS.json`, `PRODUCT_TASK_BOUNDARIES.json`, `BLUEPRINT_RECONCILIATION*.json`) plus 97 new `docs/product/feature-anchors/*.txt`.
- On dev: 0 anchor files, and `backend/prisma/schema.prisma` appears 0 times in either task JSON (1 time in the pull request's copy).
- The spec still says the rebind is pending: `features/README.md:86` "It is executed by the catalogue-rebind lane ... and has not landed here."
- To land it: regenerate through the governed GRAPH-TASKS lane on current dev. The pull request's JSON is from a base 5,902 commits old, so a rebase cannot preserve it. Decision: owner / graph maintainer, whether the rebind is still wanted now that the D3 work merged without it.

### 545 — SUPERSEDED (#566)
- On dev: `backend/src/tenancy-lifecycle/subscription-activation.service.ts:27` `* BP-SAAS-ACTIVATE-001 (feature 36 FR-006, FR-007). Terms activate only from`, `:62` `const offer = await requireOfferAsTerms(tx, tenantId, dto, now);`; `backend/src/platform/platform-tenants.service.ts:88` `if (isReservedSlug(slug)) throw slugConflict();`. `school_name_versions`, `quota_reservations`, `commercial_offers`, `tenant_subscription_terms` are in `20261110124452_36_tenancy_lifecycle.sql`, and `school_moves`, `staff_school_transfers`, `tenant_domain_claims`, `authority_generations` are in `20261110124517_36_tenancy_lifecycle_controls.sql`.
- Tables that exist only in this pull request: `controlled_release_agreements`, `platform_reserved_slugs`, `tenant_restriction_transitions`. Dev uses `tenant_restrictions` / `tenant_restriction_events` and a reserved-word catalogue instead.
- The review thread (lifecycle-only `past_due` write grants access without terms) is not present: `backend/src/platform/platform-subscriptions.controller.ts:68` `throw legacySubscriptionUpsertRetired();`.

### 546 — PARTLY_SUPERSEDED
- On dev:
  - Field errors: `backend/src/common/filters/http-exception.filter.ts:98` `let fieldErrors: UxFieldError[] = [];`.
  - Reconcile code: `backend/src/common/errors/error-codes.ts:2819` `[ErrorCode.UX_RECONCILE_REQUIRED]: 409,`.
  - `ux_evidence_records` table: `20261110124440_40_ux_evidence_records.sql:45`.
  - Mononyms: `backend/src/students/students-mutations.service.ts:118` `last_name: data.last_name ?? '', // FR-016: single-part name`, with `@HasSinglePartName` at `backend/src/students/dto/create-student.dto.ts:47`.
- Not on dev: the migration `20261110081010_students_last_name_nullable.sql` (NULL plus a non-blank CHECK). Dev's `students.last_name` is still `String @db.VarChar(100)` (not null) and stores `''`. Spec `features/feature-40-ux-accessibility.md:74` (FR-016) only requires that single-part names remain valid, so dev meets it in a different form. The pull request body cites a CTO decision for NULL. Decision: CTO / data owner, `''` versus NULL.
- Review threads: "blank surnames before the CHECK" and "renderers print null" both depend on the nullable migration, which is not on dev. "Guidance codes" targets `error-user-guidance.ts`, which is not on dev.

### 547 — SUPERSEDED (#566)
- On dev: `supabase/migrations/20261110124451_24_locale_policy.sql:144` `CREATE TABLE IF NOT EXISTS public.academic_subject_versions (` with `:147` `organization_id uuid NOT NULL,`; `backend/src/locale-policy/locale-policy-subject.controller.ts:45` `@Controller('academic/subject-versions')`; `academic_level_structures`, `academic_levels`, `institution_schema_variants`, `jurisdiction_profiles` are all in the 24_locale_policy migration. This meets US-24.2 "school-scoped, versioned definitions" (`features/feature-24-locale-policy.md:27`).
- Review threads target this pull request's own `subjects-*` changes. Dev's legacy `subjects` table stays tenant-scoped (`@@unique([tenant_id, code])`).

### 549 — PARTLY_SUPERSEDED
- On dev: the `backend/src/academic-versions/*` calendar, cohort and assignment services (first on dev via #566). The review defects are fixed:
  - `backend/src/attendance/attendance-configured-commit-guard.helper.ts:66` `assertMarksEnabled(published.configuration, dto.marks);`
  - `attendance-configured-session-read.helper.ts:33` `* school the route-authorizing role rows cover, never the profile school alone: a`
  - roster drift: #777 `roster drift refuses stale commits`.
- Not on dev: the cohort draft→publish state. The pull request adds `@Post(':cohort_key/versions/:version_id/publish')` and migration `20261110130100_academic_cohort_drafts.sql` (function `academic_cohort_publish`). Dev's cohort controller has only `@Post()` (`:65`) and `@Post(':cohortKey/supersede')` (`:85`). The pull request's `academic_version_intents` table is also absent (dev uses `academic_resource_versions`, `20261110124411_31_academic_version_intents.sql`).
- Spec `features/feature-31-record-boundaries.md:247` describes academic setup with "draft errors listed, Publish disabled until valid". Decision: product owner, whether cohorts need a draft state.

### 552 — SUPERSEDED (#566)
- On dev: `backend/src/academic-publication/academic-publication-grades.controller.ts:110` `@Post('submissions')`; `backend/src/academic-publication/dto/academic-publication-grade-submit.dto.ts:43` `base_versions!: AcademicPublicationLearnerBaseVersionDto[];`; `academic-publication-publication.controller.ts:53` `@Post(':versionId/publication')`.
- The review thread about timestamp precision in the CAS targets this pull request's `grades-submission.service.ts`. Dev uses integer versions.

### 556 — SUPERSEDED (#625 + #609)
- On dev: `scripts/check-grant-before-rls.mjs` (added `4e1bacba78`, #625) handles `ALL PRIVILEGES` (`:202` `'(?:SELECT|INSERT|UPDATE|DELETE|TRUNCATE|REFERENCES|TRIGGER|ALL(?:\\s+PRIVILEGES)?)'`). This fixes the review thread "Recognize ALL PRIVILEGES". `backend/src/common/invariants/money-statutory-rate-config.spec.ts:83` `describe('INV-MONEY-005 ...` (#609).
- `scripts/.spec-unenforced-baseline` lists `"INV-AUTHZ-003"` (line 6) and `"INV-MONEY-005"` (line 90) under `"enforced"`.

### 564 — PARTLY_SUPERSEDED (two review fixes never landed)
- On dev: 56 of 57 added migrations exist with the same suffix under new timestamps; all 78 created schema objects exist; 287 of 355 added product files exist at the same path.
- Not on dev (from `git cherry -v origin/dev pr-564`):
  - `19c2db5776 fix(research): require research.grant.issue capability and refuse self-grants on POST /university/research/:id/grants`
  - `b8753f19a5` (its migration `20261110174257_research_grant_issue_capability.sql`, the only one of the 57 migrations that exists only in this pull request)
  - `2af4df366f fix(clinical): let GDPR erasure cascade through append-only clinic_visit_versions`
- Both fixes answer resolved P1/P2 review threads, and both defects are still on dev (see the defects list). The spec still wants them: the fix messages cite OWNER-GRANT-001 and GDPR erasure. To land: cherry-pick the three commits onto a `feature/*` branch from dev. Expect small conflicts, because the migration needs a new timestamp and the service was split after #566.

### 615 — SUPERSEDED (#677 / #708)
- On dev: `apps/portal/e2e/list-a-grades.spec.ts:170` `test('BP-GRADE-APPROVE-001: ...`, `:193` `test('BP-GRADE-PUBLISH-001: ...` (added `b3c18ba045`, via #677). #708 "list A journeys pass 20/20 on local staging (grades, ...)".
- `deploy/selfhost/staging-proofs/grade-journey.test.mjs` exists only in this pull request. It still merges cleanly (exit 0), but later staging runs (#801, #812) replaced it as evidence.

### 670 — PARTLY_SUPERSEDED
- On dev: the bootstrap already runs the purge. `apps/flutter/lib/app_bootstrap.dart:57` `await admitAuthAfterReinstallPurge(`, `:59` `marker: SandboxInstallMarker(getApplicationSupportDirectory),`.
- Not on dev: the read-back of legacy-accessibility Keychain entries after the purge. Dev's `apps/flutter/lib/core/auth/install_marker.dart:62` `final remaining = await storage.readAll();` reads only the default options. `apps/flutter/SESSION_CUSTODY_STATUS.md` is also absent.
- Still wanted per `docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:511` (F9: "Fail if Auth is admitted before every entry is deleted"). To land: 2 conflicts; drop the `app_bootstrap.dart` hunk, which is already on dev.
- Review before taking: the pull request also empties `KNOWN_AUTHORITY_NON_CONFORMANCES` in `scripts/session-custody-store-scan.mjs`. Dev still lists `refresh_only_session.dart` there, so that change needs its own proof.

### Dependency updates
Commands: `git diff origin/dev...pr-<n>`, `gh pr checks <n>`, `gh api repos/<r>/releases/latest`, `git grep` for pins on dev.

Policy (`docs/ops/BRANCHING_STRATEGY.md:161-163`): limits are npm `1`, GitHub Actions `0`, Flutter pub `1`, Dart SDK pub `0`, "an aggregate cap of two open PRs".

CI baseline: CI is red broadly, including on the current #815 (9 failing) and #816 (27 failing). A red check on a dependency pull request is therefore not attributable to the bump unless the log names it.

- **673** — bumps `actions/create-github-app-token` from `bcd2ba49…` (v3.2.0) to `f418cff399f7aef4c2f0ad47e25ca7a6abbdd6fc` (v3.4.0, which is the latest release and the tag's SHA).
  - It touches a governance-pinned privileged action: `.github/branch-governance-root.json:52` and `scripts/test-verification-workflow-guards.py:253`.
  - workflow-guards fails because of exactly that: `.github/workflows/pr-spec-contract.yml uses an unapproved privileged action: actions/create-github-app-token@f418cff399f7aef4c2f0ad47e25ca7a6abbdd6fc`.
  - Landing it requires an owner change to the governance root. **Close.**
- **674** — bumps `trufflesecurity/trufflehog` from `e76dff8a…` (v3.99.2) to `4ef51f69ca6347aaa76a5e64a87eac9c0c909f71` (v3.100.1: latest release, and that SHA is the tag's).
  - The only use on dev is `.github/workflows/security-scan.yml:167`; there is no governance pin.
  - Its workflow-guards failure is environmental: `gitleaks must be on PATH: Error: spawnSync gitleaks ENOENT`.
  - **Take** (one of the two).
- **796** — Flutter: `flutter_riverpod` ^3.3.2→^3.5.0, `riverpod_annotation` ^4.0.3→^4.0.8, `crypto` ^3.0.6→^3.0.8, `test` ^1.31.0→^1.32.0, `drift_dev` ^2.34.0→^2.35.3, `freezed` ^3.2.6-dev.1→^4.0.1, `riverpod_generator` ^4.0.4→^4.0.10.
  - The `freezed` change is a major version, which `.github/dependabot.yml` says requires manual review, and it implies regenerating the `*.freezed.dart` files.
  - Its `analyze-and-test` run `45961632117` failed with 0 steps executed, so there is no signal.
  - **Close.** Let the next monthly pub update come without the major, or do freezed 4 as a reviewed change.
- **797** — 17 development dependencies, including `@lhci/cli` 0.15.1→0.16.1 and `@electric-sql/pglite` 0.4.3→0.6.0 (a 0.x minor, effectively breaking).
  - A gate pins the first: `scripts/lighthouse-ci.test.mjs:88` `assert.equal(packageJson.devDependencies?.['@lhci/cli'], '0.15.1');`.
  - **Close.**
- **798** — 35 production minor/patch updates: `next` ^16.4.5→^16.4.6, `axios` 1.20.0→1.21.1, `nodemailer` 10.1.4→10.6.1, `@nestjs/*` 11.1.28→11.2.11, `prisma` 7.9.1→7.10.1, `@nestjs/swagger` 11.4.6→11.4.8, and others.
  - No gate test pins these versions (searched `scripts`, `.github`).
  - It will need `swagger:export` and the local gates run after merging. I did not verify whether any of these patches fixes a security advisory.
  - **Take** (the second one). It fills the npm slot, so 797 waits.
- **324** — targets `main`. `supabase_flutter` is already `"2.18.3"` in both the dev and main `pubspec.lock`. **Close** as already applied.
- **342** — targets `main` (`json_serializable` ^6.14.1→^6.15.2). The branch policy allows only `dev`→`main` pull requests (`AGENTS.md`, Canonical branch topology), and the pub ecosystem now targets `dev`. **Close**; the monthly dev-targeted pub update will propose it again.

## Safe to close now (with closing sentence)

- #521 — "Superseded by #568, which rebuilt this BFF cookie-session cutover on dev (9068095e21); the remaining cross-tab CSRF issue is tracked separately."
- #530 — "Superseded: the release manifest verifier landed and is wired on dev (557e6bd08b via #566, backend/src/common/release-manifest-verifier.ts)."
- #532 — "Superseded by the learner-batch module on dev (enrollments/batches, #566, #683, #691) with a required withdrawal effective_at."
- #534 — "Superseded by finance-adjustments manual settlements and corrections on dev (#566, #757)."
- #535 — "Superseded by the web-ceremonies recovery, invitation and MFA ceremonies on dev (#566, #626, #628, #574)."
- #537 — "Superseded by the collection fee-draft editor and fee-policy audit rows on dev (#566)."
- #538 — "Superseded: portal typecheck is at baseline 0 on dev (#572, #610)."
- #540 — "Superseded by the feature-52 cohort export lifecycle and scoped course paging on dev (#566)."
- #541 — "Superseded: portal typecheck is at baseline 0 on dev and selector-option-types already landed (#566, #572)."
- #545 — "Superseded by the feature-36 tenancy-lifecycle activation, offers and controls on dev (#566); the legacy subscription upsert is retired."
- #547 — "Superseded by the feature-24 locale-policy level structures and school-scoped subject versions on dev (#566)."
- #552 — "Superseded by academic-publication grade submissions, review and publication on dev (#566)."
- #556 — "Superseded: INV-AUTHZ-003 and INV-MONEY-005 are enforced on dev by check-grant-before-rls.mjs (#625) and money-statutory-rate-config.spec.ts (#609)."
- #557 — "Superseded: portal typecheck is at baseline 0 on dev (#572, #610)."
- #615 — "Superseded by the list-A grade browser journeys on dev (#677, #708) and later staging journey runs."
- #673 — "Closing: the bump changes an approved privileged-action pin in .github/branch-governance-root.json and fails workflow-guards; Actions version updates are limited to 0."
- #796 — "Closing under the two-PR monthly cap: includes a freezed major (3→4) that needs a reviewed codegen change."
- #797 — "Closing under the two-PR monthly cap: @lhci/cli is pinned to 0.15.1 by scripts/lighthouse-ci.test.mjs."
- #324 — "Already applied: supabase_flutter is 2.18.3 in the dev and main lockfiles."
- #342 — "Closing: dependency PRs target dev, never main; the monthly pub update will propose it against dev."

## Needs a decision (and whose)

- #564 — cherry-pick `19c2db5776` + `b8753f19a5` + `2af4df366f` onto a new `feature/*` branch, then close #564. These are real defects (below). Owner: engineering, under feature 77 / GDPR erasure. Recommended: yes.
- #670 — land the legacy-accessibility read-back (ADR-012 F9) and decide on the non-conformance list change. Owner: native custody slice / ADR-012 owner.
- #544 — whether STRUCT-CATALOGUE-REBIND is still wanted. It must be regenerated through the GRAPH-TASKS lane, not rebased. Owner: owner / graph maintainer.
- #533 — whether an approval-time invoice-currency re-check is wanted on top of creation-time derivation. Owner: finance owner.
- #539 — whether operator audit search must return metadata only (no `changes`/`ip_address`/`user_agent`), plus a denial audit fact. Owner: security owner (feature 37).
- #546 — `''` versus NULL for a missing surname; dev uses `''`, the pull request cites a CTO decision for NULL. Owner: CTO / data owner.
- #549 — whether cohorts need a draft→publish state. Owner: product owner (feature 31).
- #674 and #798 — recommended as the two dependency pull requests to take this month. Owner: repository owner (merge authority).

## Real defects found in old review threads that are still on dev

1. **Research data grants need no capability and allow self-grants** (#564 thread on `backend/src/university/university-research-grants.service.ts:55`, P1, resolved in the pull request by `19c2db5776`, never landed).
   - Thread: "a school-scoped HOD or registrar can POST `/university/research/:id/grants` to grant themselves `draft_access` or `participant_data` on any project in that school. The controller checks only role labels".
   - Dev: `backend/src/university/university-research-grants.controller.ts:57` `@Roles(...GRANTING_ROLES)` is the only authority. `university-research-grants.service.ts:27-68` creates the `research_data_grants` row with no capability check and no `holder_user_id !== userId` refusal, and `'research.grant.issue'` appears nowhere on dev.
2. **GDPR clinical erasure fails once a visit has a version** (#564 thread on `supabase/migrations/20261110124004_clinic_visit_versions.sql:61`, P2, resolved in the pull request by `2af4df366f`, never landed).
   - Thread: "GDPR erasure cannot complete: `eraseClinicalRecords()` ... deletes the subject's `clinic_visits`, whose foreign key cascades deletion into `clinic_visit_versions`. This unconditional `BEFORE DELETE` trigger raises during that cascade".
   - Dev: `backend/src/gdpr/gdpr-clinical-erasure.helper.ts:30` `tx.clinic_visits.deleteMany({ where }),`; `supabase/migrations/20261110124007_clinic_visit_versions.sql:48` `REFERENCES public.clinic_visits (id, tenant_id) ON DELETE CASCADE,`; `:62` `RAISE EXCEPTION 'clinic visit versions are append-only'` inside a `BEFORE UPDATE OR DELETE` trigger (`:69`). No later dev migration redefines `clinic_visit_versions_immutable`.
3. **Cross-tab CSRF goes stale after a handle rotation** (#521 thread on `apps/portal/src/lib/auth/bff-web-session.ts:180`).
   - Thread: "refreshing in one tab replaces that cookie for both tabs, but `adopt(data)` updates only the refreshing tab's in-memory CSRF token ... rejects that combination with 403, and the shared client only invokes session refresh on 401".
   - Dev has the same shape:
     - Rotation kills the old handle: `backend/src/auth/bff-web-session.controller.ts:120` `@BffSessionRouteDoc('Rotate the session handle (old handle is dead)')`.
     - CSRF is derived per handle: `backend/src/auth/bff-http-policy.helper.ts:153` `return this.crypto.csrfToken(handle, this.#origin);`.
     - A mismatch is a 403: `:14-15` `throw new ForbiddenException('Web session request refused');`.
     - The portal refetches CSRF only when it holds none: `apps/portal/src/lib/api/backend-api-client.ts:84` `if (!currentCsrfToken()) {`.
     - The shared client refreshes only on 401: `packages/shared/src/api/client.ts:274` `error.response?.status === 401 &&`.
     - No `BroadcastChannel` or `storage` listener in non-test `apps/portal/src`.
   - Not reproduced in a browser here.
4. **Password recovery does not cut off bearer sessions** (#535 thread on `backend/src/auth/bff-recovery.helper.ts:108`).
   - Thread: "`store.revokeAll()` only revokes BFF custody ... Invoke the canonical `revokeAllUserSessions()` cutoff".
   - Dev: `backend/src/auth/web-ceremonies/recovery-ceremony.helper.ts:178` `await this.revokeSessions(claim.userId);` → `:187` `await this.deps.sessions.revokeAll(userId)` (the BFF store only). `revokeAllUserSessions` (`backend/src/auth/session-tracking.helper.ts:193`) is not called from recovery.
   - Impact today is limited, because the native release profile is disabled. Whether recovery must end bearer sessions is a spec decision for the feature-05 owner.

Latent, not reachable today (the #530 threads, in dev's own verifier):
- `backend/src/common/release-manifest-verifier.ts:189-190` deduplicates by `key_id` only, so one public key registered under two ids could count twice. It is unreachable: `backend/src/common/release-trust-registry.ts:52` pins `keys: Object.freeze([])`, and every threshold is 1 (`:54-58`).
- `:193` `const at = now.getTime();` and `:247` are not checked for `NaN`, so an invalid `Date` would pass both the window and the revocation comparisons. The callers default `now: Date = new Date()` (`release-manifest-admission.service.ts:56`, `release-manifest-transition.service.ts:58`).

## Totals

| Class | Count | Pull requests |
|---|---|---|
| SUPERSEDED | 15 | 521, 530, 532, 534, 535, 537, 538, 540, 541, 545, 547, 552, 556, 557, 615 |
| PARTLY_SUPERSEDED | 6 | 533, 539, 546, 549, 564, 670 |
| STILL_NEEDED | 1 | 544 |
| OBSOLETE | 0 | — |
| DEPENDENCY_UPDATE | 7 | 673, 674, 796, 797, 798, 324, 342 |
| **Total** | **29** | (#815, #816 excluded as current) |
