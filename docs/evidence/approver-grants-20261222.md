# School/institution-named approver grants — 2026-12-22

OUT-OF-LANE: application/consumer module bindings, release catalogue, crypto inventory refresh, and the existing exit/GDPR grant adapters need their owners before activation. No operation is enabled by this branch.

## Verdict and boundary

PARTIAL. The in-lane nomination lifecycle and request-scoped checker are implemented and exercised. This is not application-wide integration, PostgreSQL contention proof, canonical backend closure or release admission. The task explicitly forbids Docker and whole-project verification during the shared pre-flight; the required real-PostgreSQL regression runner therefore was not run.

Base: `6260fbb9ddc872518091235970770d3698b9e831`, branch `feature/approver-grants-20261222`.

Decision applied: A2, the administrator names another person. Approval is never inferred from an administrator/operator title or an appointment in a different family. A1/A4 remain with the domain: this module neither invents policy values nor re-evaluates decisions made under earlier policy versions. A3 is represented here by immutable grant rows, append-only issue/revoke events, reasons, actor, finite effective window and predecessor lineage; no outside verification is implied.

## Reused, not a second grant system

- `backend/src/auth/principal-grant-issue.helper.ts:22-115`: the canonical in-transaction issuer, including self-grant, ceiling, duty-conflict, intent, grant and event writes. `ApproverGrantsLifecycle` calls `issueGrantIn`; it does not introduce another grant table or duplicate its issuer.
- `backend/src/auth/principal-grant.store.ts:125-242`: the existing Prisma grant/event adapter. Nomination specialization supplies an exact-school scoped read, revocation filtering, finite bounded reads, reason, and correction parent.
- `backend/src/auth/role-grants/role-grant-rules.helper.ts:100-130`: existing leaf-school validation and the SAME school-grant advisory lock used by role issue/revoke.
- `backend/src/auth/role-grants/role-grant.resolver.ts:99-137`: live school-administrator grants with effective windows and append-only revocation filtering; legacy `user_roles.role` is not issuer authority.
- `backend/src/auth/role-grants/role-grant-rules.helper.ts:202-212`: same-tenant grantee validation. A `user_roles` row is used only as the existing exact-school membership relation, never as approver authority.
- `supabase/migrations/20261110124426_30_principal_capabilities_grants.sql:28-103,188-202`: the existing grant/event tables, tenant columns, self-grant constraint, append-only events and deny-direct RLS.
- `supabase/migrations/20261117200000_30_first_school_role_grants.sql:75-127`: the existing append-only revocation fact and RLS. No revoked nomination is rewritten or reinstated; reappointment is a new grant.
- `docs/architecture/RBAC.md:15-57,73-124`: exact operation/scope/relationship/window, no role rank or platform God mode, retained grant history.
- `BLUEPRINT.md:402-419`, reconciled through `docs/architecture/BLUEPRINT_RECONCILIATION.md:31-37`: identity, membership, employment, application authority and relationship are separate.

The nomination ceiling is the current decision's narrow school-administrator mandate to name somebody else for ONE closed family. It is not a claim that the administrator may perform that family's approvals. It does not add these families to the first-school role catalogue or grant a domain capability.

## Existing policy publishers: observed, not assumed

At this base there is no direct Prisma writer for either `admission_policy_versions` or `progression_policy_versions` in `backend/src` (content search for create/createMany/update/updateMany on those delegates returned zero results). Do not call their readers ready publishers.

- Admissions consumes school-scoped offer-term versions and refuses missing configuration: `backend/src/admissions/admissions-offer.service.ts:74-88`. The admissions decision page names distinct evidence-criteria, offer-term, expiry and capacity publisher authorities; those are the separate families here, not authority borrowed from an offer issuer.
- Progression selects an explicitly approved, effective, same-tenant/school version: `backend/src/learner-membership/learner-membership-transition.helper.ts:54-89`. Its shipped capability source refuses: `backend/src/learner-membership/learner-membership-capability-grants.port.ts:21-25`. Its dependent decisions do not publish a policy.
- Conduct already appends a version, but authorizes through discipline-manage school role rows, not this new naming check: `backend/src/disciplinary/conduct/conduct-policy-version.service.ts:21-63`. That existing caller has NOT been silently migrated in this lane.
- Reusable signed-policy lifecycle: `backend/src/academic-publication/academic-publication-policy.service.ts:99-153`; existing publisher authority is the exact school `BP-ASSESSMENT-POLICY-001` grant at `backend/src/academic-publication/academic-publication-policy-actor.helper.ts:26-45`. That grant is not reused as permission for admissions, progression or conduct.

## Families and decision-page provenance

One additively extensible constant: `backend/src/approver-grants/approver-families.ts:7-52`. There are 44 entries; unknown strings, wildcard and prototype-property names refuse. These are nomination discriminators, NOT release-catalogue operation ids.

The source directory is the task's `.../notes/module-pages/`. Mapping:

- `admissions-20261222.md:22-52`: admissions.evidence_criteria, admissions.offer_terms, admissions.expiry, admissions.capacity.
- `progression-20261222.md:28-42`: progression.policy.
- `conduct-20261222.md:17-68`: conduct.purpose_grants, conduct.safety_appointments, conduct.retention_appointments. Naming an appointer is not a lawful retention plan or case-specific authority.
- `university-20261222.md:24-40`: university.research_panels, university.research_capabilities, university.research_progress, university.research_submission, university.research_ethics, university.research_examination, university.research_awards, university.exam_moderation, university.exam_results, university.exam_progression, university.exam_classification, university.qualification_verification, university.provider_admission, university.prior_achievement, university.waivers, university.conflict_clearance. Family names distinguish policy publication, research appointment and independent attestation; none activates research or supplies institutional rules.
- `boarding-people-20261222.md:29-34` and `security-identity-20261222.md:26-53`: boarding.placement_assignments, boarding.welfare_assignments, security.round_assignments, security.entry_procedures, security.work_order_types, security.facility_safety, access.duty_conflicts.
- `lms-20261222.md:28-54,70-79`: lms.external_resources, lms.guardian_access, lms.accommodations, lms.discussion_policy, lms.completion_evidence. These do not replace consent, accommodation evidence or the domain-specific relationship grant.
- `alumni-tvet-20261222.md:27-39`: tvet.competency_rules, tvet.evidence_invalidation, alumni.quiet_hours.
- `institution-analytics-20261222.md:18-21,30-33,48-51`: academic.publication_policy, academic.assessment_policy, institution.programme, analytics.participation_definition.
- `platform-integrations-20261222.md:31-35`: exchange.external_identifiers.

Explicit exclusions remain: public lead capture and its policy, transport lawful custody evidence, discussion holds/retention, commercial/platform catalogues, video, SMS, USSD, thesis counts, tertiary hostel scope, competency/employment disclosure, the four PDFs, lawful imports and existing-row reconciliation. Family vocabulary never supplies a legal basis or enables these workflows. `BP-COMMS-BLOCK-001` is not a family and is exercised as a refused unknown string.

## Built

- Internal Nest application service: finite-window issue, revoke, replay and correction through `supersedesGrantId`, all under the existing school-grant lock. Authorization is re-read after acquiring it. Changed request content under an existing intent refuses.
- Actor must have a current school-administrator grant in the exact authenticated tenant/leaf, be active and non-impersonated, and have caller-verified step-up. Nominee must be another active person belonging to this tenant and school.
- No mutation of a nomination row. Correction appends a revocation and a new grant linked through `parent_grant_id`; issue/revoke events and audit rows commit atomically. Correction withdraws the predecessor at the correction instant; a later replacement start leaves an explicit gap, not an implicit extension of old authority.
- `NamedApproverService.isNamedApprover(schoolOrInstitutionId, family, personId, at)` and the `NAMED_APPROVER` Nest token. Tenant comes only from authenticated request context, not those four arguments. Missing tenant/impersonation refuses. The school identifier is the ADR-006 leaf organization id, including for a university/institution; it is not an arbitrary `schools.id` or group root.
- Half-open effective interval, exact family/person/school/tenant, effective append-only revocations, active profile and school. Lookup failure never returns an allow. Candidate/duty reads hitting their bound refuse as incomplete.
- `requireNamedApprover` returns the explicit stable `APPROVER_NOT_NAMED_YET` refusal with `No approver named yet`. Authorization-denial logs contain constant codes/reasons, not protected identifiers.
- Additive migration `20261222171000_school_named_approver_grants.sql`: structural/immutable nomination trigger; deferred same-scope, actor/reason/intent/digest/effective-time history checks; correction requires the same-subject/family/scope revoked predecessor. Existing RLS is retained/enabled on the three reused tables. No Prisma scalar or table shape changes were needed.

## One-person school

With exactly one person, the administrator can perform independently authorized setup and invite/onboard another person through the existing governed workflows. They CANNOT name themselves, approve/publish/appoint/verify/waive through this grant, or ask an operator to bypass the rule. The refusal is `APPROVER_NOT_NAMED_YET` until another eligible person has actually been named. Once that second person belongs to the school, the administrator can nominate them. For the administrator to become an approver themselves, ANOTHER independently appointed school administrator must name them; an ordinary nominee cannot grant appointments.

## Verification receipts from this session

Install prerequisite: `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline` returned `Lockfile is up to date, resolution step is skipped` and generated Prisma from the pinned workspace. All heavy commands were memory-guarded and nice-prioritized; Jest used maxWorkers=3.

The module coverage command selects both spec and repo-contract filenames:

    NODE_PATH="$(pnpm root)/.pnpm/tslib@2.8.1/node_modules" nice -n 10 pnpm --filter backend exec jest src/approver-grants --testRegex='.*\.(spec|repo-contract\.test)\.ts$' --maxWorkers=3 --coverage --coverageDirectory="$TMPDIR/cov-approver-grants-verified" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='approver-grants/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Final module output (2026-12-22, command log):

    Tests:       39 passed, 39 total
    Statements   : 100% ( 185/185 )
    Branches     : 94.28% ( 99/105 )
    Functions    : 100% ( 36/36 )
    Lines        : 100% ( 173/173 )

Module base coverage is N/A, not an invented 0% or 100%: `git ls-tree` proves this module has zero source files at the cited base. No existing-module coverage number is claimed. Statement/function coverage JSON is checked for zero uncovered changed statements/functions.

Production persistence proof:

    NODE_PATH="$(pnpm root)/.pnpm/tslib@2.8.1/node_modules" nice -n 10 node --test docs/evidence/approver-grants-persistence.test.mjs

Observed lines include:

    PASS whole-chain PGlite replay: 736 migrations, zero failures
    PASS production persistence: 2 immutable nominations, 2 revocations, 4 events, 4 audits
    PASS database guards: immutable nominations and RLS on all 3 reused grant/history tables
    PASS family persistence: 44 closed families through the canonical issuer
    PASS database refusals: missing/blank history, self naming, invalid shape, unrevoked predecessor

The SQL transport invokes the REAL application service/canonical issuer and performs the actual parameterized writes on the replayed schema. Only parent fixture setup uses replica mode; every grant/event/revocation/audit write retains the guards. PGlite and the in-memory transaction scheduler do NOT prove lock contention between independent PostgreSQL sessions.

Other executed checks: focused strict non-incremental TypeScript over this module (not a whole-project check); per-package ESLint on every new TypeScript file; node syntax check of the persistence probe; tenancy selftest/check; backend Jest mount-scope check; script-test registration suite; migration review selftest/check; git diff whitespace and scope checks. Exact result lines are retained in the worker log/final report.

Mutation runs were EXPECTED failures, followed by restoration and a complete passing module run. Targets: tenant predicate; leaf predicate; effective-window predicates; revocation exclusion; administrator check; explicit self-naming refusal (the existing canonical issuer still supplies independent defence); school-lock ordering; closed family validation. Each was changed alone before its named test run. No passing mutation is claimed and no assertion/threshold was removed.

## not_built / module_registration_needed / catalogue_entries_needed

- Application/consumer registration: import `ApproverGrantsModule` through the designated module owner and bind each actual consuming port token with `useExisting: NamedApproverService`. The exported `NAMED_APPROVER` token is ready; no other module or app registration was edited here. Request scope carries the authenticated tenant. Jobs need an explicitly authenticated tenant-bound context, not a singleton with an ambient tenant.
- Public management journey: no controller, DTO, screen, list endpoint, generated projection or client was added. A future management route must enforce canonical authentication, bound step-up/CSRF/idempotency and release admission before invoking this internal service. Its empty/refusal screen should use `APPROVER_NOT_NAMED_YET`, not successful empty approval.
- Catalogue owner: review separate nomination issue, revoke, correction and read operation contracts and exact domain-family bindings; allocate the canonical ids there. No new list-A/C operation or release admission was created. The stored `school.named_approver.<family>` discriminators are not public endpoint registrations.
- Existing publishers: admissions/progression producer work and conduct's role-based publisher need their module owners to bind the new check without borrowing another family's authority.
- Legacy lifecycle compatibility is an ACTIVATION BLOCKER: `backend/src/auth/principal-exit-fence.helper.ts:104-105` calls mutable `applyRevocation`; `backend/src/auth/principal-grant.store.ts:219-235` updates grant state; `backend/src/gdpr/gdpr-canonical-membership.helper.ts:39-71` chooses mutable updates for role-null grants. Nomination rows are deliberately immutable. Their owners must route these nominations through append-only revocation facts/events and add real exit/GDPR regressions before this family can be used. This branch does not weaken immutability to hide that mismatch.
- `docs/security/inventories/crypto-inventory.json`: the executed checker reports it stale. Canonical regeneration belongs to the inventory owner; the job's hard path allowlist does not include that file. No baseline was raised and no inventory was hand-edited.
- Real-PostgreSQL regression/contention and whole-backend canonical coverage/type/build remain with the pre-flight owner, per the no-Docker/no-whole-suite brief. Full guard-by-guard mutation closure beyond the named critical mutations is not claimed.
- The persistence test is outside `scripts/` and `backend/`; its owner must register it in the appropriate migration/cross-repository gate. This lane cannot edit the gate file.

## LESSONS

- A Nest module compiled without the global Prisma provider in an isolated test | import `PrismaModule` explicitly | missing dependency declaration in the new module | real Nest token resolution test | first run failed with `Nest can't resolve dependencies of the ApproverGrantsService (?)`; restored module run passed.
- Shared trigger inspected a column absent from one table | branch by `TG_TABLE_NAME` before referencing table-specific fields | PostgreSQL resolves row-field references before Boolean short-circuiting can protect them | actual application writes through whole-chain replay | `record "new" has no field "reason"` became the production-persistence PASS line after repair.
- Generic parent fixture overfilled a bounded varchar | minimal typed placeholder plus explicit synthetic tenant country/type | fixture metadata omitted value bounds | actual replayed-schema inserts | `value too long for type character varying(2)` disappeared after repair; no production default was introduced.
- First focused tsc invocation omitted strict mode; later runs exposed nullable scope and fixture inference | use repository-equivalent strict flags, narrow school-grant scope and annotate the fixture transaction return | command/fixture typing, not a backend runtime defect | focused strict non-incremental check | final `PASS approver-grants focused strict TypeScript check`.
- Async ceiling supplier had no await | return `Promise.resolve(authority)` | unnecessary async on an in-memory supplier | per-package ESLint | first require-await finding, then `PASS eslint: all approver-grants TypeScript files`.
- Mutable generic exit/GDPR and stale inventory lie outside the hard lane | keep operations unadmitted and record exact owner handoffs | generic readers/writers predate the immutable nomination specialization | immutable database refusal plus source sweep / inventory checker | unresolved integration work, not falsely reported green.
- Tool move hint did not move the source | author the cohesive helper and leave a small Nest facade | patch tool did not implement the move directive | directory inspection, focused tsc, module tests and measured service-file caps | no oversized service remains.

No new package was installed, no pre-task migration was edited, no hosted provider was accessed, and no migration was applied to an external database. The only migration execution was the explicitly authorized in-process proof.
