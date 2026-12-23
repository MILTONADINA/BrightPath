# Bounded job queue

Status: proposed local handoff queue, not external mission-board admission. Jobs are ordered first-school prerequisites first, then reviewed wider-product gaps, then source-verification candidates. Every job has at most seven linked requirement rows and six acceptance checks. A small size is one contract/decision or one authority mapping; medium is one persistence lifecycle. None grants permission to deploy, migrate production, sign or activate.

Milton owns product scope, exact authority holders and legal/retention choices; CTO/architect owns canonical-store and contract design; the school supplies signed local policy values. VERIFY_BEFORE_BUILD means do the source trace first and cancel disproved candidates, not implement speculative CRUD. Backend wildcard lanes are deliberately NOT builder-ready: CTO must narrow them after locating the actual owner. These unresolved lane/owner choices are part of the PARTIAL verdict.

## J001 — Decide and reconcile the enabled enrolment store

Gap: The enabled membership endpoint targets enrolment_memberships while legacy enrolment readers/writers still use student_enrollments; do not mislabel all legacy writers absent (backend/src/enrolment-create/enrolment-create.controller.ts:34; backend/src/students/students-create-helpers.service.ts:185).

State: DECISION_REQUIRED; size: small; risk: neither; evidence: source-reviewed.

Rows: BP-ENROLMENT-CREATE-001

Lane: backend/prisma/schema.prisma, backend/src/enrollments/**, backend/src/enrolment-create/**, backend/src/students/**, supabase/migrations/**

Depends: Owner/CTO canonical-store ADR; identify enabled readers and writers before code

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J002 — Wire the single-learner enrolment membership action

Gap: POST enrolment-memberships exists, but no portal route string or generated operation reference was found (backend/src/enrolment-create/enrolment-create.controller.ts:34).

State: READY_AFTER_DEPENDENCIES; size: medium; risk: neither; evidence: source-reviewed.

Rows: BP-ENROLMENT-CREATE-001

Lane: apps/portal/src/lib/api/**, apps/portal/src/pages/academic/**, apps/portal/src/routes/**

Depends: J001 canonical-store decision; configured/published prerequisite policy; J003 prerequisite authority

Before code: No new scope decision if J001 settles the store; CTO approves wire/UI contract

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J003 — Wire governed enrolment prerequisite authorization

Gap: The prerequisite authorization handler has no portal binding found by route/name search (backend/src/enrolment-create/enrolment-prerequisite.controller.ts:33).

State: DECISION_REQUIRED; size: medium; risk: security; evidence: source-reviewed.

Rows: BP-ENROLMENT-CREATE-001

Lane: apps/portal/src/lib/api/**, apps/portal/src/pages/academic/**, backend/src/enrolment-create/**

Depends: J001; owner-approved basis kinds and authority; existing EnrolmentPolicyPanel is reused, not duplicated

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J004 — Connect school academic policy draft and sign to the grade journey

Gap: Draft/sign handlers exist with school capability, but the portal has no academic-publication/policy binding; the catalogue explicitly defers admission pending the two-store decision (backend/src/academic-publication/academic-publication-policy.controller.ts:67, :83; backend/src/release-catalogue/release-catalogue.entries.ts:3566).

State: DECISION_REQUIRED; size: medium; risk: security; evidence: source-reviewed.

Rows: BP-ASSESSMENT-POLICY-001

Lane: apps/portal/src/lib/api/academic-publication/**, apps/portal/src/pages/academic/**, backend/src/academic-publication/**, backend/src/release-catalogue/**, packages/dart-sdk/**, packages/shared/**

Depends: Owner/CTO chooses assessment_policy_versions versus academic_publication_policies, then catalogue/admission and school signer decisions

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J005 — Authorize commercial offer drafting and independent approval

Gap: Activation uses approved offers but catalogue manage/approve cannot resolve from the closed lifecycle grant map (backend/src/tenancy-lifecycle/commercial-offer.controller.ts:68; backend/src/auth/role-grants/role-grant-module-adapters.ts:22).

State: DECISION_REQUIRED; size: medium; risk: money; evidence: source-reviewed.

Rows: BP-SAAS-CATALOG-001, BP-SAAS-ACTIVATE-001

Lane: backend/src/auth/role-grants/**, backend/src/release-catalogue/**, backend/src/tenancy-lifecycle/**, features/feature-36-tenancy-lifecycle.md

Depends: Milton: BP-SAAS-CATALOG-001 is list C; decide whether an operator-only prerequisite profile/ceremony is admitted, exact holders, separate approval duty, and bootstrap source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J006 — Replace the portal grade-list route mismatch

Gap: The portal calls GET grades/list, while the current grade reader is GET grades (apps/portal/src/lib/api/grades/reports.ts:204; backend/src/grades/grades-read.controller.ts:45).

State: DECISION_REQUIRED; size: small; risk: neither; evidence: source-reviewed.

Rows: BP-REPORT-VIEW-001

Lane: apps/portal/src/components/grades/**, apps/portal/src/lib/api/grades/reports.ts

Depends: CTO verifies intended staff-only report scope and pagination/response shape; do not expose disabled learner grade channels

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J007 — Repair stale route/call census evidence before dispatching speculative builds

Gap: Two of ten stored missing-handler candidates have current source handlers, and nine of ten name-only screen candidates have path/wrapper calls (docs/evidence/unbuilt-product-audit-20261221/sample-checks.json:160, :215).

State: READY_READ_ONLY; size: small; risk: neither; evidence: sample-falsification.

Rows: Unassigned: catalogue/owner decision required

Lane: docs/evidence/unbuilt-product-audit-20261221/**

Depends: Read-only follow-up: current-source/composite-decorator inventory and wrapper dataflow; no product changes

Before code: None: evidence-only follow-up

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J008 — Resolve deferred mean-score and transcript-request product scope

Gap: Mean-score/transcript wrappers call absent paths and deliberately render empty/coming-soon states (apps/portal/src/lib/api/grades/reports.ts:24, :154).

State: DECISION_REQUIRED; size: small; risk: neither; evidence: source-reviewed.

Rows: BP-REPORT-VIEW-001, BP-REPORT-CARD-ISSUE-001

Lane: apps/portal/src/lib/api/grades/**, apps/portal/src/pages/**, backend/src/grades/**, backend/src/university/**

Depends: Milton decides enable/reuse/retire; compare existing registrar transcript flow, do not implement duplicate transcript issuance

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J009 — Create purpose-bound communication audiences and members

Gap: Dispatch reads audiences/members but no backend, edge or migration writer was detected (backend/src/communication/outbox/comm-dispatch-capability.guard.ts:47; comm-dispatch-audience.helper.ts:56).

State: DECISION_REQUIRED; size: medium; risk: security; evidence: source-reviewed.

Rows: BP-COMMS-PROVIDER-CHANNEL-001

Lane: apps/portal/src/lib/api/communication/**, backend/src/communication/dto/**, backend/src/communication/outbox/**

Depends: Milton enables communication for a later profile and chooses audience-authoring authority; privacy/purpose review; grant source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J010 — Add signed school quiet-hours policy authoring

Gap: The worker suppresses without a signed policy, but no writer for the policy read was detected (backend/src/communication/cross-cutting/comm-quiet-hours.helper.ts:133, :96).

State: DECISION_REQUIRED; size: medium; risk: security; evidence: source-reviewed.

Rows: BP-COMMS-PROVIDER-CHANNEL-001

Lane: apps/portal/src/pages/communication/**, backend/src/communication/**, backend/src/communication/cross-cutting/**

Depends: Milton approves later communication profile and policy signers; school supplies its timezone/window; no compiled defaults

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J011 — Provide approved authority for research.ethics.approve

Gap: The asserted research.ethics.approve has no positive grant source in the reviewed closed resolver/store (backend/src/university/university-research-capability.service.ts:32).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth/role-grants/**, backend/src/common/capabilities/**

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J012 — Provide approved authority for research.supervisor.assign

Gap: The asserted research.supervisor.assign has no positive grant source in the reviewed closed resolver/store (backend/src/university/university-research-capability.service.ts:32).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth/role-grants/**, backend/src/common/capabilities/**

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J013 — Provide approved authority for research.result.issue

Gap: The asserted research.result.issue has no positive grant source in the reviewed closed resolver/store (backend/src/university/university-research-capability.service.ts:32).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth/role-grants/**, backend/src/common/capabilities/**

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J014 — Provide approved authority for research.examiner.appoint

Gap: The asserted research.examiner.appoint has no positive grant source in the reviewed closed resolver/store (backend/src/university/university-research-capability.service.ts:32).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth/role-grants/**, backend/src/common/capabilities/**

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J015 — Provide approved authority for research.grant.issue

Gap: The asserted research.grant.issue has no positive grant source in the reviewed closed resolver/store (backend/src/university/university-research-capability.service.ts:32).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth/role-grants/**, backend/src/common/capabilities/**

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J016 — Supply the governed research_panel_members lifecycle

Gap: research_panel_members is read at backend/src/university/university-research-review.helper.ts:102, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is a reviewed static gap.

State: DECISION_REQUIRED; size: medium; risk: neither; evidence: source-reviewed-static-no-writer.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/university-research-review.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J017 — Supply the governed research_capability_grants lifecycle

Gap: research_capability_grants is read at backend/src/university/university-research-capability.service.ts:32, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is a reviewed static gap.

State: DECISION_REQUIRED; size: medium; risk: security; evidence: source-reviewed-static-no-writer.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/university-research-capability.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J018 — Supply the governed staff_research_qualifications lifecycle

Gap: staff_research_qualifications is read at backend/src/university/research-supervisor-facts.helper.ts:44, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is a reviewed static gap.

State: DECISION_REQUIRED; size: medium; risk: neither; evidence: source-reviewed-static-no-writer.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/research-supervisor-facts.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J019 — Supply the governed supervisor_conflict_declarations lifecycle

Gap: supervisor_conflict_declarations is read at backend/src/university/research-supervisor-facts.helper.ts:48, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is a reviewed static gap.

State: DECISION_REQUIRED; size: medium; risk: neither; evidence: source-reviewed-static-no-writer.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/research-supervisor-facts.helper.ts, backend/src/university/university-research-examiner.service.ts, backend/src/university/university-research-supervision-read.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J020 — Supply the governed decision_vocabularies lifecycle

Gap: decision_vocabularies is read at backend/src/university/university-research-decision.service.ts:109, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is a reviewed static gap.

State: DECISION_REQUIRED; size: medium; risk: neither; evidence: source-reviewed-static-no-writer.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/university-research-decision.service.ts, backend/src/university/university-research-defence.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J021 — Supply the governed examiner_rules lifecycle

Gap: examiner_rules is read at backend/src/university/university-research-examiner.service.ts:98, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is a reviewed static gap.

State: DECISION_REQUIRED; size: medium; risk: neither; evidence: source-reviewed-static-no-writer.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/university-research-examiner.service.ts, backend/src/university/university-research-review-receipt.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J022 — Supply the governed research_family_activations lifecycle

Gap: research_family_activations is read at backend/src/university/university-research-authority.helper.ts:137, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is a reviewed static gap.

State: DECISION_REQUIRED; size: medium; risk: security; evidence: source-reviewed-static-no-writer.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/university-research-authority.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J023 — Provide approved authority for profile.claims.read

Gap: The asserted profile.claims.read has no positive grant source in the reviewed closed resolver/store (backend/src/cohort-profiles/profile-claims.controller.ts:65).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth/role-grants/**, backend/src/cohort-profiles/profile-claims.controller.ts, backend/src/common/capabilities/**

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J024 — Provide approved authority for profile.claims.check

Gap: The asserted profile.claims.check has no positive grant source in the reviewed closed resolver/store (backend/src/cohort-profiles/profile-claims.controller.ts:89).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth/role-grants/**, backend/src/cohort-profiles/profile-claims.controller.ts, backend/src/common/capabilities/**

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J025 — Provide approved authority for profile.budget.record

Gap: The asserted profile.budget.record has no positive grant source in the reviewed closed resolver/store (backend/src/cohort-profiles/profile-evidence.controller.ts:65).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth/role-grants/**, backend/src/cohort-profiles/profile-evidence.controller.ts, backend/src/common/capabilities/**

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J026 — Provide approved authority for profile.locale.admit

Gap: The asserted profile.locale.admit has no positive grant source in the reviewed closed resolver/store (backend/src/cohort-profiles/profile-evidence.controller.ts:92).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth/role-grants/**, backend/src/cohort-profiles/profile-evidence.controller.ts, backend/src/common/capabilities/**

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J027 — Provide approved authority for ops.signal_inventory.approve

Gap: The asserted ops.signal_inventory.approve has no positive grant source in the reviewed closed resolver/store (backend/src/cohort-profiles/ops-signals.controller.ts:76).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth/role-grants/**, backend/src/cohort-profiles/ops-signals.controller.ts, backend/src/common/capabilities/**

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J028 — Provide approved authority for release.manifest.admit

Gap: The asserted release.manifest.admit has no positive grant source in the reviewed closed resolver/store (backend/src/cohort-profiles/release-control.controller.ts:86).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth/role-grants/**, backend/src/cohort-profiles/release-control.controller.ts, backend/src/common/capabilities/**

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J029 — Provide approved authority for release.manifest.transition

Gap: The asserted release.manifest.transition has no positive grant source in the reviewed closed resolver/store (backend/src/cohort-profiles/release-control.controller.ts:107).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth/role-grants/**, backend/src/cohort-profiles/release-control.controller.ts, backend/src/common/capabilities/**

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J030 — Provide approved authority for release.manifest.read

Gap: The asserted release.manifest.read has no positive grant source in the reviewed closed resolver/store (backend/src/cohort-profiles/release-control.controller.ts:126).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth/role-grants/**, backend/src/cohort-profiles/release-control.controller.ts, backend/src/common/capabilities/**

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J031 — Provide approved authority for release.cohort.read

Gap: The asserted release.cohort.read has no positive grant source in the reviewed closed resolver/store (backend/src/cohort-profiles/release-control.controller.ts:145).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth/role-grants/**, backend/src/cohort-profiles/release-control.controller.ts, backend/src/common/capabilities/**

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J032 — Provide approved authority for saas.trial.start

Gap: The asserted saas.trial.start has no positive grant source in the reviewed closed resolver/store (backend/src/tenancy-lifecycle/tenant-subscription-terms.controller.ts:147).

State: DECISION_REQUIRED; size: small; risk: money; evidence: source-reviewed.

Rows: BP-SAAS-TRIAL-001

Lane: backend/src/auth/role-grants/**, backend/src/common/capabilities/**, backend/src/tenancy-lifecycle/tenant-subscription-terms.controller.ts

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J033 — Provide approved authority for school.rename

Gap: The asserted school.rename has no positive grant source in the reviewed closed resolver/store (backend/src/tenancy-lifecycle/school-rename.controller.ts:71).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: BP-SCHOOL-RENAME-001

Lane: backend/src/auth/role-grants/**, backend/src/common/capabilities/**, backend/src/tenancy-lifecycle/school-rename.controller.ts

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J034 — Provide approved authority for saas.suspend

Gap: The asserted saas.suspend has no positive grant source in the reviewed closed resolver/store (backend/src/tenancy-lifecycle/entitlement-suspension.controller.ts:83).

State: DECISION_REQUIRED; size: small; risk: money; evidence: source-reviewed.

Rows: BP-SAAS-SUSPEND-001

Lane: backend/src/auth/role-grants/**, backend/src/common/capabilities/**, backend/src/tenancy-lifecycle/entitlement-suspension.controller.ts

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J035 — Provide approved authority for tenant.cancel

Gap: The asserted tenant.cancel has no positive grant source in the reviewed closed resolver/store (backend/src/tenancy-lifecycle/tenant-cancellation.controller.ts:77).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: BP-TENANT-CANCEL-001

Lane: backend/src/auth/role-grants/**, backend/src/common/capabilities/**, backend/src/tenancy-lifecycle/tenant-cancellation.controller.ts

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J036 — Provide approved authority for tenant.lifecycle.read

Gap: The asserted tenant.lifecycle.read has no positive grant source in the reviewed closed resolver/store (backend/src/platform/tenant-lifecycle/deletion-plan.controller.ts:98).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth/role-grants/**, backend/src/common/capabilities/**, backend/src/platform/tenant-lifecycle/deletion-plan.controller.ts

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J037 — Provide approved authority for school.move

Gap: The asserted school.move has no positive grant source in the reviewed closed resolver/store (backend/src/tenancy-lifecycle/school-move.controller.ts:77).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: BP-SCHOOL-MOVE-001

Lane: backend/src/auth/role-grants/**, backend/src/common/capabilities/**, backend/src/tenancy-lifecycle/school-move.controller.ts

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J038 — Provide approved authority for staff.school.transfer

Gap: The asserted staff.school.transfer has no positive grant source in the reviewed closed resolver/store (backend/src/tenancy-lifecycle/school-move.controller.ts:79).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: BP-STAFF-SCHOOL-TRANSFER-001

Lane: backend/src/auth/role-grants/**, backend/src/common/capabilities/**, backend/src/tenancy-lifecycle/school-move.controller.ts, backend/src/tenancy-lifecycle/staff-transfer.controller.ts

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J039 — Provide approved authority for school.create

Gap: The asserted school.create has no positive grant source in the reviewed closed resolver/store (backend/src/tenancy-lifecycle/school-create.controller.ts:73).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: BP-SCHOOL-CREATE-001

Lane: backend/src/auth/role-grants/**, backend/src/common/capabilities/**, backend/src/tenancy-lifecycle/school-create.controller.ts

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J040 — Provide approved authority for school.archive

Gap: The asserted school.archive has no positive grant source in the reviewed closed resolver/store (backend/src/tenancy-lifecycle/school-archive.controller.ts:83).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: BP-SCHOOL-ARCHIVE-001

Lane: backend/src/auth/role-grants/**, backend/src/common/capabilities/**, backend/src/tenancy-lifecycle/school-archive.controller.ts

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J041 — Provide approved authority for tenant.slug.claim

Gap: The asserted tenant.slug.claim has no positive grant source in the reviewed closed resolver/store (backend/src/platform/tenant-lifecycle/slug-claim.controller.ts:62).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: BP-TENANT-SLUG-CLAIM-001

Lane: backend/src/auth/role-grants/**, backend/src/common/capabilities/**, backend/src/platform/tenant-lifecycle/slug-claim.controller.ts

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J042 — Provide approved authority for tenant.domain.claim

Gap: The asserted tenant.domain.claim has no positive grant source in the reviewed closed resolver/store (backend/src/platform/tenant-lifecycle/domain-claim.controller.ts:67).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: BP-TENANT-DOMAIN-VERIFY-001

Lane: backend/src/auth/role-grants/**, backend/src/common/capabilities/**, backend/src/platform/tenant-lifecycle/domain-claim.controller.ts

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J043 — Provide approved authority for tenant.delete

Gap: The asserted tenant.delete has no positive grant source in the reviewed closed resolver/store (backend/src/platform/tenant-lifecycle/deletion-plan.controller.ts:81).

State: DECISION_REQUIRED; size: small; risk: security; evidence: source-reviewed.

Rows: BP-TENANT-DELETE-001

Lane: backend/src/auth/role-grants/**, backend/src/common/capabilities/**, backend/src/platform/tenant-lifecycle/deletion-plan.controller.ts

Depends: Milton approves exact principals, scope, delegation/revocation and activation; an outside-list-A grant must not be inserted into the closed list A catalogue; For research: design separate capability bootstrap/issuance; the existing data-purpose grant API is not that source

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J044 — Trace portal reachability for AttendanceCorrectionController_correct

Gap: The generated name has zero portal references but wrappers can call POST /api/v1/attendance/commits/{id}/corrections; absence of a screen is not established (backend/src/release-catalogue/release-catalogue.entries.ts:4511).

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: name-only-candidate.

Rows: BP-ATTENDANCE-CORRECT-001

Lane: apps/portal/src/**, backend/src/attendance/attendance-correction.controller.ts

Depends: J007; trace dynamic URL wrappers and route components; only build if no existing call is confirmed; CTO approves a narrower UI lane; Milton decides any changed public scope

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J045 — Trace portal reachability for AttendanceCommitReadController_committed

Gap: The generated name has zero portal references but wrappers can call GET /api/v1/attendance/configured-sessions/{id}/commit; absence of a screen is not established (backend/src/release-catalogue/release-catalogue.entries.ts:4630).

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: name-only-candidate.

Rows: BP-ATTENDANCE-CORRECT-001

Lane: apps/portal/src/**, backend/src/attendance/attendance-commit-read.controller.ts

Depends: J007; trace dynamic URL wrappers and route components; only build if no existing call is confirmed; CTO approves a narrower UI lane; Milton decides any changed public scope

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J046 — Trace portal reachability for AcademicCohortVersionController_supersede

Gap: The generated name has zero portal references but wrappers can call POST /api/v1/academic/cohorts/{cohortKey}/supersede; absence of a screen is not established (backend/src/release-catalogue/release-catalogue.entries.ts:3937).

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: name-only-candidate.

Rows: BP-ACADEMIC-COHORT-001

Lane: apps/portal/src/**, backend/src/academic-versions/academic-cohort-version.controller.ts

Depends: J007; trace dynamic URL wrappers and route components; only build if no existing call is confirmed; CTO approves a narrower UI lane; Milton decides any changed public scope

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J047 — Trace portal reachability for AcademicAssignmentVersionController_supersede

Gap: The generated name has zero portal references but wrappers can call POST /api/v1/academic/assignments/{assignmentKey}/supersede; absence of a screen is not established (backend/src/release-catalogue/release-catalogue.entries.ts:4017).

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: name-only-candidate.

Rows: BP-ACADEMIC-ASSIGNMENT-001

Lane: apps/portal/src/**, backend/src/academic-versions/academic-assignment-version.controller.ts

Depends: J007; trace dynamic URL wrappers and route components; only build if no existing call is confirmed; CTO approves a narrower UI lane; Milton decides any changed public scope

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J048 — Trace portal reachability for AcademicAssignmentVersionController_end

Gap: The generated name has zero portal references but wrappers can call POST /api/v1/academic/assignments/{assignmentKey}/end; absence of a screen is not established (backend/src/release-catalogue/release-catalogue.entries.ts:4057).

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: name-only-candidate.

Rows: BP-ACADEMIC-ASSIGNMENT-001

Lane: apps/portal/src/**, backend/src/academic-versions/academic-assignment-version.controller.ts

Depends: J007; trace dynamic URL wrappers and route components; only build if no existing call is confirmed; CTO approves a narrower UI lane; Milton decides any changed public scope

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J049 — Trace portal reachability for LocalePolicyLevelStructureController_supersede

Gap: The generated name has zero portal references but wrappers can call POST /api/v1/academic/level-structures/{id}/supersede; absence of a screen is not established (backend/src/release-catalogue/release-catalogue.entries.ts:3742).

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: name-only-candidate.

Rows: BP-ACADEMIC-LEVEL-001

Lane: apps/portal/src/**, backend/src/locale-policy/locale-policy-level-structure.controller.ts

Depends: J007; trace dynamic URL wrappers and route components; only build if no existing call is confirmed; CTO approves a narrower UI lane; Milton decides any changed public scope

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J050 — Trace portal reachability for LocalePolicySubjectController_supersede

Gap: The generated name has zero portal references but wrappers can call POST /api/v1/academic/subject-versions/{id}/supersede; absence of a screen is not established (backend/src/release-catalogue/release-catalogue.entries.ts:3821).

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: name-only-candidate.

Rows: BP-ACADEMIC-SUBJECT-001

Lane: apps/portal/src/**, backend/src/locale-policy/locale-policy-subject.controller.ts

Depends: J007; trace dynamic URL wrappers and route components; only build if no existing call is confirmed; CTO approves a narrower UI lane; Milton decides any changed public scope

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J051 — Trace portal reachability for AcademicPublicationReviewsController_decide

Gap: The generated name has zero portal references but wrappers can call POST /api/v1/academic-publication/grades/{versionId}/decision; absence of a screen is not established (backend/src/release-catalogue/release-catalogue.entries.ts:5091).

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: name-only-candidate.

Rows: BP-GRADE-APPROVE-001

Lane: apps/portal/src/**, backend/src/academic-publication/academic-publication-reviews.controller.ts

Depends: J007; trace dynamic URL wrappers and route components; only build if no existing call is confirmed; CTO approves a narrower UI lane; Milton decides any changed public scope

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J052 — Trace portal reachability for AcademicPublicationPublicationController_publish

Gap: The generated name has zero portal references but wrappers can call POST /api/v1/academic-publication/grades/{versionId}/publication; absence of a screen is not established (backend/src/release-catalogue/release-catalogue.entries.ts:5133).

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: name-only-candidate.

Rows: BP-GRADE-PUBLISH-001

Lane: apps/portal/src/**, backend/src/academic-publication/academic-publication-publication.controller.ts

Depends: J007; trace dynamic URL wrappers and route components; only build if no existing call is confirmed; CTO approves a narrower UI lane; Milton decides any changed public scope

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J053 — Trace portal reachability for AcademicPublicationPublicationController_correct

Gap: The generated name has zero portal references but wrappers can call POST /api/v1/academic-publication/grades/{versionId}/corrections; absence of a screen is not established (backend/src/release-catalogue/release-catalogue.entries.ts:4943).

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: name-only-candidate.

Rows: BP-GRADE-CORRECT-001

Lane: apps/portal/src/**, backend/src/academic-publication/academic-publication-publication.controller.ts

Depends: J007; trace dynamic URL wrappers and route components; only build if no existing call is confirmed; CTO approves a narrower UI lane; Milton decides any changed public scope

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J054 — Trace portal reachability for AcademicPublicationPublicationController_withdraw

Gap: The generated name has zero portal references but wrappers can call POST /api/v1/academic-publication/grades/{versionId}/withdrawal; absence of a screen is not established (backend/src/release-catalogue/release-catalogue.entries.ts:4987).

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: name-only-candidate.

Rows: BP-GRADE-WITHDRAW-001

Lane: apps/portal/src/**, backend/src/academic-publication/academic-publication-publication.controller.ts

Depends: J007; trace dynamic URL wrappers and route components; only build if no existing call is confirmed; CTO approves a narrower UI lane; Milton decides any changed public scope

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J055 — Trace portal reachability for PlatformAdministratorInvitationsController_issue

Gap: The generated name has zero portal references but wrappers can call POST /api/v1/platform/tenants/{tenantId}/administrator-invitations; absence of a screen is not established (backend/src/release-catalogue/release-catalogue.entries.ts:3110).

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: name-only-candidate.

Rows: BP-INVITATION-ISSUE-001

Lane: apps/portal/src/**, backend/src/identity/platform-administrator-invitations.controller.ts

Depends: J007; trace dynamic URL wrappers and route components; only build if no existing call is confirmed; CTO approves a narrower UI lane; Milton decides any changed public scope

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J056 — Resolve portal binding GET /api/v1/platform/performance

Gap: The portal calls GET /api/v1/platform/performance at apps/portal/src/hooks/usePlatformPerformance.ts:62; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/hooks/usePlatformPerformance.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J057 — Resolve portal binding GET /api/v1/tvet/competency-rule-versions/:param

Gap: The portal calls GET /api/v1/tvet/competency-rule-versions/:param at apps/portal/src/hooks/useTvet/competencyAttempts.ts:59; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/hooks/useTvet/competencyAttempts.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J058 — Resolve portal binding GET /api/v1/tvet/students/:param/units/:param/attempts

Gap: The portal calls GET /api/v1/tvet/students/:param/units/:param/attempts at apps/portal/src/hooks/useTvet/competencyAttempts.ts:79; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/hooks/useTvet/competencyAttempts.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J059 — Resolve portal binding GET /api/v1/tvet/accommodations

Gap: The portal calls GET /api/v1/tvet/accommodations at apps/portal/src/hooks/useTvet/competencyAttempts.ts:99; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/hooks/useTvet/competencyAttempts.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J060 — Resolve portal binding GET /api/v1/tvet/students/:param/awards/decisions

Gap: The portal calls GET /api/v1/tvet/students/:param/awards/decisions at apps/portal/src/hooks/useTvet/competencyAwards.ts:60; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/hooks/useTvet/competencyAwards.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J061 — Resolve portal binding GET /api/v1/analytics/risk/scores

Gap: The portal calls GET /api/v1/analytics/risk/scores at apps/portal/src/lib/api/analytics/risk-and-advanced.ts:74; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/api/analytics/risk-and-advanced.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J062 — Resolve portal binding GET /api/v1/analytics/risk/scores/:param

Gap: The portal calls GET /api/v1/analytics/risk/scores/:param at apps/portal/src/lib/api/analytics/risk-and-advanced.ts:85; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/api/analytics/risk-and-advanced.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J063 — Resolve portal binding GET /api/v1/communication/capabilities

Gap: The portal calls GET /api/v1/communication/capabilities at apps/portal/src/lib/api/comm-safety.ts:127; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/api/comm-safety.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J064 — Resolve portal binding POST /api/v1/communication/notifications/bulk

Gap: The portal calls POST /api/v1/communication/notifications/bulk at apps/portal/src/lib/api/communication/integrations-and-workflows.ts:180; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/api/communication/integrations-and-workflows.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J065 — Resolve portal binding PATCH /api/v1/grades/transcripts/requests/:param

Gap: The portal calls PATCH /api/v1/grades/transcripts/requests/:param at apps/portal/src/lib/api/grades/reports.ts:68; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/api/grades/reports.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J066 — Resolve portal binding GET /api/v1/hod/department/:param/analytics/mean-scores

Gap: The portal calls GET /api/v1/hod/department/:param/analytics/mean-scores at apps/portal/src/lib/api/hod/analytics.ts:111; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/api/hod/analytics.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J067 — Resolve portal binding POST /api/v1/platform/custom-reports

Gap: The portal calls POST /api/v1/platform/custom-reports at apps/portal/src/lib/api/platform/directory-and-reports.ts:181; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/api/platform/directory-and-reports.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J068 — Resolve portal binding POST /api/v1/platform/custom-reports/:param/run

Gap: The portal calls POST /api/v1/platform/custom-reports/:param/run at apps/portal/src/lib/api/platform/directory-and-reports.ts:207; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/api/platform/directory-and-reports.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J069 — Resolve portal binding POST /api/v1/security/login-attempts

Gap: The portal calls POST /api/v1/security/login-attempts at apps/portal/src/lib/api/sessions/mfa-and-devices.ts:166; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: security; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/api/sessions/mfa-and-devices.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J070 — Resolve portal binding GET /api/v1/storage/list

Gap: The portal calls GET /api/v1/storage/list at apps/portal/src/lib/api/storage.ts:53; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/api/storage.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J071 — Resolve portal binding POST /api/v1/university/course-registrations

Gap: The portal calls POST /api/v1/university/course-registrations at apps/portal/src/lib/api/tertiary.ts:200; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/api/tertiary.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J072 — Resolve portal binding PATCH /api/v1/university/course-registrations/:param/grade

Gap: The portal calls PATCH /api/v1/university/course-registrations/:param/grade at apps/portal/src/lib/api/tertiary.ts:227; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/api/tertiary.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J073 — Resolve portal binding GET /api/v1/university/transcripts/:param

Gap: The portal calls GET /api/v1/university/transcripts/:param at apps/portal/src/lib/api/tertiary.ts:241; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/api/tertiary.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J074 — Resolve portal binding POST /api/v1/consents/bulk-check

Gap: The portal calls POST /api/v1/consents/bulk-check at apps/portal/src/lib/consents/consentService.ts:127; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: security; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/consents/consentService.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J075 — Resolve portal binding GET /api/v1/platform/feature-flags

Gap: The portal calls GET /api/v1/platform/feature-flags at apps/portal/src/lib/featureFlags.ts:136; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/featureFlags.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J076 — Resolve portal binding GET /api/v1/payments/status/:param

Gap: The portal calls GET /api/v1/payments/status/:param at apps/portal/src/lib/payments/PaymentProvider/airtel-money-provider.ts:49; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: money; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/payments/PaymentProvider/airtel-money-provider.ts, apps/portal/src/lib/payments/PaymentProvider/mpesa-provider.ts, apps/portal/src/lib/payments/PaymentProvider/mtn-momo-provider.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J077 — Resolve portal binding GET /api/v1/reports/report-card-data/:param/:param

Gap: The portal calls GET /api/v1/reports/report-card-data/:param/:param at apps/portal/src/lib/pdf/pdf-generator/academic.ts:25; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/pdf/pdf-generator/academic.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J078 — Resolve portal binding GET /api/v1/reports/transcript-data/:param

Gap: The portal calls GET /api/v1/reports/transcript-data/:param at apps/portal/src/lib/pdf/pdf-generator/academic.ts:134; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/pdf/pdf-generator/academic.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J079 — Resolve portal binding GET /api/v1/reports/timetable-data/:param

Gap: The portal calls GET /api/v1/reports/timetable-data/:param at apps/portal/src/lib/pdf/pdf-generator/academic.ts:196; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/pdf/pdf-generator/academic.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J080 — Resolve portal binding GET /api/v1/reports/invoice-data/:param

Gap: The portal calls GET /api/v1/reports/invoice-data/:param at apps/portal/src/lib/pdf/pdf-generator/invoice.ts:13; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/pdf/pdf-generator/invoice.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J081 — Resolve portal binding POST /api/v1/students/:param/validate-option-group

Gap: The portal calls POST /api/v1/students/:param/validate-option-group at apps/portal/src/lib/subjects.ts:178; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/lib/subjects.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J082 — Resolve portal binding GET /api/v1/staff/:param/employment-transitions/current

Gap: The portal calls GET /api/v1/staff/:param/employment-transitions/current at apps/portal/src/pages/employment/employmentApi.ts:223; no same-method static source or stored route match was found.

State: VERIFY_BEFORE_BUILD; size: small; risk: neither; evidence: unreviewed-static-candidate.

Rows: Unassigned: catalogue/owner decision required

Lane: apps/portal/src/pages/employment/employmentApi.ts, backend/src/**

Depends: J007 resolves composite/computed routes, parameter aliases, BFF-only routes and wildcard shadowing before any new handler; Milton chooses reuse, retire, remain deferred, or approved new operation; CTO supplies narrow backend lane after owner choice

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J083 — Resolve external ownership of audit_log_entries

Gap: audit_log_entries is read at backend/src/platform/platform-audit-jobs.service.ts:27, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is provider-owned inventory, not a product-gap claim.

State: EXTERNAL_OWNERSHIP_REVIEW; size: medium; risk: security; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/platform/**, backend/src/platform/platform-audit-jobs.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J084 — Supply the governed academic_programs lifecycle

Gap: academic_programs is read at backend/src/institution-rules/institution-rules-programme.helper.ts:39, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/institution-rules/**, backend/src/institution-rules/institution-rules-programme.helper.ts, backend/src/university/university-dashboard.service.ts, backend/src/university/university-dean-dashboard.helper.ts, backend/src/university/university-department-delete.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J085 — Supply the governed attachment_placements lifecycle

Gap: attachment_placements is read at backend/src/tvet/tvet-industry.service.ts:74, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/tvet/**, backend/src/tvet/tvet-industry.service.ts, backend/src/tvet/tvet-trades.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J086 — Supply the governed course_enrollments lifecycle

Gap: course_enrollments is read at backend/src/timetable/timetable-version-projection.helper.ts:11, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/timetable/**, backend/src/timetable/timetable-version-projection.helper.ts, backend/src/university/university-courses-read.service.ts, backend/src/university/university-dashboard.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J087 — Supply the governed developmental_milestones lifecycle

Gap: developmental_milestones is read at backend/src/institution/services/portal-compat.service.ts:128, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/institution/services/**, backend/src/institution/services/portal-compat.service.ts, backend/src/institution/services/pre-primary-milestones.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J088 — Supply the governed hostel_allocations lifecycle

Gap: hostel_allocations is read at backend/src/boarding/mess-bill-payment-state.ts:69, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: money; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/boarding/**, backend/src/boarding/mess-bill-payment-state.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J089 — Supply the governed kcpe_prep_modules lifecycle

Gap: kcpe_prep_modules is read at backend/src/exams/practice-tests.service.ts:40, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/exams/**, backend/src/exams/practice-tests.service.ts, backend/src/institution/services/institution-primary-homework.service.ts, backend/src/institution/services/kcpe-stats-query.helper.ts, backend/src/institution/services/primary.service.ts, backend/src/institution/services/secondary-university-idor-guard.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J090 — Supply the governed medical_records lifecycle

Gap: medical_records is read at backend/src/boarding/boarding-catering.service.ts:180, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/boarding/**, backend/src/boarding/boarding-catering.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J091 — Supply the governed plan_entitlements lifecycle

Gap: plan_entitlements is read at backend/src/platform/platform-quota-breaches.helper.ts:64, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/platform/**, backend/src/platform/platform-quota-breaches.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J092 — Supply the governed supervision_rules lifecycle

Gap: supervision_rules is read at backend/src/university/research-supervisor-facts.helper.ts:33, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/research-supervisor-facts.helper.ts, backend/src/university/university-research-supervision-read.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J093 — Supply the governed capstone_rules lifecycle

Gap: capstone_rules is read at backend/src/university/university-research-capstone.helper.ts:61, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/university-research-capstone.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J094 — Supply the governed semesters lifecycle

Gap: semesters is read at backend/src/grades/grades-enrollments.service.ts:119, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/grades/**, backend/src/grades/grades-enrollments.service.ts, backend/src/university/university-dean-dashboard.helper.ts, backend/src/university/university-exam-schedule.helper.ts, backend/src/university/university-exams.service.ts, backend/src/university/university-registration-sources.helper.ts, backend/src/university/university-registration-transition-state.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J095 — Supply the governed sports_team_members lifecycle

Gap: sports_team_members is read at backend/src/activities/activities-sports.service.ts:15, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/activities/**, backend/src/activities/activities-sports.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J096 — Supply the governed staff_departments lifecycle

Gap: staff_departments is read at backend/src/departments/department-delete-guard.ts:46, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/departments/**, backend/src/departments/department-delete-guard.ts, backend/src/departments/departments-stats.helper.ts, backend/src/hod/hod-announcement-write.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J097 — Supply the governed staff_leave_requests lifecycle

Gap: staff_leave_requests is read at backend/src/principal/principal-approvals-list.service.ts:91, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/principal/**, backend/src/principal/principal-approvals-list.service.ts, backend/src/principal/principal-approvals.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J098 — Supply the governed student_achievements lifecycle

Gap: student_achievements is read at backend/src/students/students-profile-records.helper.ts:54, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/students/**, backend/src/students/students-profile-records.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J099 — Supply the governed student_certificates lifecycle

Gap: student_certificates is read at backend/src/students/students-profile-records.helper.ts:25, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/students/**, backend/src/students/students-profile-records.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J100 — Supply the governed subscription_plans lifecycle

Gap: subscription_plans is read at backend/src/finance/finance-platform-writes.service.ts:65, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: money; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/finance/**, backend/src/finance/finance-platform-writes.service.ts, backend/src/finance/finance-subscription-catalog.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J101 — Supply the governed thesis_submissions lifecycle

Gap: thesis_submissions is read at backend/src/university/university-dvc-dashboard.helper.ts:47, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/university-dvc-dashboard.helper.ts, backend/src/university/university-dvc-pending.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J102 — Supply the governed transport_handover_authorities lifecycle

Gap: transport_handover_authorities is read at backend/src/transport/transport-authorities.helper.ts:32, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/transport/**, backend/src/transport/transport-authorities.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J103 — Supply the governed university_courses lifecycle

Gap: university_courses is read at backend/src/university/university-chair-dashboard.helper.ts:27, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/university-chair-dashboard.helper.ts, backend/src/university/university-chair-page.helper.ts, backend/src/university/university-chair-sections.service.ts, backend/src/university/university-dashboard.service.ts, backend/src/university/university-dean-dashboard.helper.ts, backend/src/university/university-department-delete.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J104 — Supply the governed university_hostels lifecycle

Gap: university_hostels is read at backend/src/boarding/boarding-hostels.service.ts:31, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/boarding/**, backend/src/boarding/boarding-hostels.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J105 — Supply the governed user_2fa lifecycle

Gap: user_2fa is read at backend/src/auth-ceremonies/credential-material-inventory.helper.ts:52, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth-ceremonies/**, backend/src/auth-ceremonies/credential-material-inventory.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J106 — Supply the governed invoice_items lifecycle

Gap: invoice_items is read at backend/src/finance/fee-structure-update.helper.ts:89, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: money; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/finance/**, backend/src/finance/fee-structure-update.helper.ts, backend/src/finance/finance-exact-relation-guard.helper.ts, backend/src/finance/finance-organization-scope.helper.ts, backend/src/finance/invoice-list-generation.helper.ts, backend/src/financial/invoice-create.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J107 — Supply the governed staff_subject_assignments lifecycle

Gap: staff_subject_assignments is read at backend/src/hod/hod-department-staff.service.ts:88, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/hod/**, backend/src/hod/hod-announcement-write.helper.ts, backend/src/hod/hod-department-staff.service.ts, backend/src/messages/conversation-recipient-directory.helper.ts, backend/src/record-boundaries/messages/message-class-audience.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J108 — Supply the governed plan_instances lifecycle

Gap: plan_instances is read at backend/src/auth-calendar-billing/auth-calendar-billing.service.ts:156, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: money; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth-calendar-billing/**, backend/src/auth-calendar-billing/auth-calendar-billing.service.ts, backend/src/finance/finance-subscription-catalog.service.ts, backend/src/finance/finance-subscriptions.service.ts, backend/src/owner/owner-invoice.helper.ts, backend/src/owner/owner-usage.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J109 — Supply the governed purchase_orders lifecycle

Gap: purchase_orders is read at backend/src/finance/finance-procurement-analytics.helper.ts:62, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: money; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/finance/**, backend/src/finance/finance-procurement-analytics.helper.ts, backend/src/finance/procurement-applied-schema.helper.ts, backend/src/finance/procurement-list.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J110 — Supply the governed suppliers lifecycle

Gap: suppliers is read at backend/src/finance/finance-procurement-analytics.helper.ts:69, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: money; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/finance/**, backend/src/finance/finance-procurement-analytics.helper.ts, backend/src/finance/procurement-list.helper.ts, backend/src/finance/procurement-order-rows.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J111 — Supply the governed plan_feature_catalog lifecycle

Gap: plan_feature_catalog is read at backend/src/billing/billing-catalog.service.ts:16, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: money; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/billing/**, backend/src/billing/billing-catalog.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J112 — Supply the governed plan_parameter_catalog lifecycle

Gap: plan_parameter_catalog is read at backend/src/billing/billing-catalog.service.ts:25, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: money; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/billing/**, backend/src/billing/billing-catalog.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J113 — Supply the governed plan_addon_catalog lifecycle

Gap: plan_addon_catalog is read at backend/src/billing/billing-catalog.service.ts:34, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: money; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/billing/**, backend/src/billing/billing-catalog.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J114 — Supply the governed plan_pricing_rules lifecycle

Gap: plan_pricing_rules is read at backend/src/billing/billing-catalog.service.ts:43, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: money; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/billing/**, backend/src/billing/billing-catalog.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J115 — Supply the governed subject_catalog lifecycle

Gap: subject_catalog is read at backend/src/billing/billing-subject-catalog.helper.ts:19, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: money; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/billing/**, backend/src/billing/billing-subject-catalog.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J116 — Supply the governed kcse_results lifecycle

Gap: kcse_results is read at backend/src/analytics/kcse-analytics-scope.helper.ts:23, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/analytics/**, backend/src/analytics/kcse-analytics-scope.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J117 — Supply the governed participation_indicator_definitions lifecycle

Gap: participation_indicator_definitions is read at backend/src/analytics/participation-indicator-prisma.store.ts:66, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/analytics/**, backend/src/analytics/participation-indicator-prisma.store.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J118 — Supply the governed admission_policy_versions lifecycle

Gap: admission_policy_versions is read at backend/src/admissions/admissions-decision-helper.ts:232, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/admissions/**, backend/src/admissions/admissions-decision-helper.ts, backend/src/admissions/admissions-evidence-item-helper.ts, backend/src/admissions/admissions-evidence-request.service.ts, backend/src/admissions/admissions-offer.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J119 — Supply the governed admission_expiry_policy_versions lifecycle

Gap: admission_expiry_policy_versions is read at backend/src/admissions/admissions-expiry.service.ts:58, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/admissions/**, backend/src/admissions/admissions-expiry.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J120 — Supply the governed admission_capacity_versions lifecycle

Gap: admission_capacity_versions is read at backend/src/admissions/admissions-capacity.service.ts:89, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/admissions/**, backend/src/admissions/admissions-capacity.service.ts, backend/src/admissions/admissions-decision-helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J121 — Supply the governed admission_lead_policies lifecycle

Gap: admission_lead_policies is read at backend/src/admissions/admissions-lead-intake.service.ts:62, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/admissions/**, backend/src/admissions/admissions-lead-intake.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J122 — Supply the governed boarding_welfare_assignments lifecycle

Gap: boarding_welfare_assignments is read at backend/src/boarding/boarding-placement-list.helper.ts:91, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: security; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/boarding/**, backend/src/boarding/boarding-placement-list.helper.ts, backend/src/boarding/boarding-welfare-capability.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J123 — Supply the governed boarding_placement_assignments lifecycle

Gap: boarding_placement_assignments is read at backend/src/boarding/boarding-placement-capability.helper.ts:28, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: security; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/boarding/**, backend/src/boarding/boarding-placement-capability.helper.ts, backend/src/boarding/boarding-placement-list.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J124 — Supply the governed profile_cells lifecycle

Gap: profile_cells is read at backend/src/cohort-profiles/profile-claims.service.ts:87, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/cohort-profiles/**, backend/src/cohort-profiles/profile-claims.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J125 — Supply the governed cohort_members lifecycle

Gap: cohort_members is read at backend/src/cohort-profiles/profile-claims.service.ts:51, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/cohort-profiles/**, backend/src/cohort-profiles/profile-claims.service.ts, backend/src/cohort-profiles/release-control-read.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J126 — Supply the governed institution_schema_variants lifecycle

Gap: institution_schema_variants is read at backend/src/locale-policy/locale-policy-level-structure.helper.ts:77, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/locale-policy/**, backend/src/locale-policy/locale-policy-level-structure.helper.ts, backend/src/settings/locale-policy.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J127 — Supply the governed jurisdiction_profiles lifecycle

Gap: jurisdiction_profiles is read at backend/src/settings/locale-policy.helper.ts:30, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/settings/**, backend/src/settings/locale-policy.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J128 — Supply the governed privacy_legal_holds lifecycle

Gap: privacy_legal_holds is read at backend/src/locale-policy/locale-policy-erasure.helper.ts:117, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/locale-policy/**, backend/src/locale-policy/locale-policy-erasure.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J129 — Supply the governed security_entry_procedures lifecycle

Gap: security_entry_procedures is read at backend/src/security-ops/security-visitor-entries.helper.ts:46, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: security; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/security-ops/**, backend/src/security-ops/security-visitor-entries.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J130 — Supply the governed security_round_assignments lifecycle

Gap: security_round_assignments is read at backend/src/security-ops/security-round-observations.helper.ts:59, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: security; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/security-ops/**, backend/src/security-ops/security-round-observations.helper.ts, backend/src/security-ops/security-round-observations.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J131 — Supply the governed security_retention_policies lifecycle

Gap: security_retention_policies is read at backend/src/security-ops/security-incident-evidence.helper.ts:80, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: security; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/security-ops/**, backend/src/security-ops/security-incident-evidence.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J132 — Supply the governed facility_work_order_types lifecycle

Gap: facility_work_order_types is read at backend/src/security-ops/facility-work-orders.helper.ts:79, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: security; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/security-ops/**, backend/src/security-ops/facility-work-orders.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J133 — Supply the governed facility_work_order_safety_decisions lifecycle

Gap: facility_work_order_safety_decisions is read at backend/src/security-ops/facility-work-orders.helper.ts:161, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: security; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/security-ops/**, backend/src/security-ops/facility-work-orders.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J134 — Supply the governed security_profile_versions lifecycle

Gap: security_profile_versions is read at backend/src/common/session-custody/security-profile-version.service.ts:38, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: security; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/common/session-custody/**, backend/src/common/session-custody/security-profile-version.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J135 — Supply the governed entitlement_operation_maps lifecycle

Gap: entitlement_operation_maps is read at backend/src/tenancy-lifecycle/entitlement-suspension.helper.ts:51, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/tenancy-lifecycle/**, backend/src/tenancy-lifecycle/entitlement-suspension.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J136 — Supply the governed tenant_cancellation_policies lifecycle

Gap: tenant_cancellation_policies is read at backend/src/tenancy-lifecycle/tenant-cancellation.helper.ts:68, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/tenancy-lifecycle/**, backend/src/tenancy-lifecycle/tenant-cancellation.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J137 — Supply the governed alumni_directory_disclosure_policies lifecycle

Gap: alumni_directory_disclosure_policies is read at backend/src/alumni/alumni-directory-mentorship.helper.ts:183, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/alumni/**, backend/src/alumni/alumni-directory-mentorship.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J138 — Supply the governed provider_operation_contracts lifecycle

Gap: provider_operation_contracts is read at backend/src/integrations/provider-callback.service.ts:140, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: BP-BLUEPRINT-0472-001

Lane: backend/src/integrations/**, backend/src/integrations/provider-callback.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J139 — Supply the governed provider_callback_accounts lifecycle

Gap: provider_callback_accounts is read at backend/src/integrations/provider-callback-routing.helper.ts:24, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/integrations/**, backend/src/integrations/provider-callback-routing.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J140 — Supply the governed operation_evidence_links lifecycle

Gap: operation_evidence_links is read at backend/src/audit/api-provider-observability.service.ts:44, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/audit/**, backend/src/audit/api-provider-observability.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J141 — Supply the governed conduct_purpose_grants lifecycle

Gap: conduct_purpose_grants is read at backend/src/disciplinary/conduct/conduct-allegation-read.service.ts:73, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/disciplinary/conduct/**, backend/src/disciplinary/conduct/conduct-allegation-read.service.ts, backend/src/disciplinary/conduct/conduct-evidence-disclosure.service.ts, backend/src/disciplinary/conduct/conduct-purpose-access.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J142 — Supply the governed conduct_safety_assignments lifecycle

Gap: conduct_safety_assignments is read at backend/src/disciplinary/conduct/conduct-measure-review.helper.ts:51, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: security; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/disciplinary/conduct/**, backend/src/disciplinary/conduct/conduct-measure-review.helper.ts, backend/src/disciplinary/conduct/conduct-safety-authority.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J143 — Supply the governed lms_capability_profile lifecycle

Gap: lms_capability_profile is read at backend/src/lms/lms-content-config.helper.ts:68, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: security; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/lms/**, backend/src/lms/lms-content-config.helper.ts, backend/src/lms/lms-guardian-grant.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J144 — Supply the governed lms_external_resource_registry lifecycle

Gap: lms_external_resource_registry is read at backend/src/lms/lms-content-config.helper.ts:44, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/lms/**, backend/src/lms/lms-content-config.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J145 — Supply the governed lms_material_guardian_grants lifecycle

Gap: lms_material_guardian_grants is read at backend/src/lms/lms-guardian-grant.helper.ts:48, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: security; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/lms/**, backend/src/lms/lms-guardian-grant.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J146 — Supply the governed lms_accommodation_partitions lifecycle

Gap: lms_accommodation_partitions is read at backend/src/lms/lms-accommodation-partition.helper.ts:31, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/lms/**, backend/src/lms/lms-accommodation-partition.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J147 — Supply the governed tertiary_attendance_capability_grants lifecycle

Gap: tertiary_attendance_capability_grants is read at backend/src/attendance/tertiary-attendance-decisions.helper.ts:86, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/attendance/**, backend/src/attendance/tertiary-attendance-decisions.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J148 — Supply the governed tertiary_attendance_policy_rules lifecycle

Gap: tertiary_attendance_policy_rules is read at backend/src/attendance/tertiary-policy-rules.helper.ts:45, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/attendance/**, backend/src/attendance/tertiary-policy-rules.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J149 — Supply the governed engagement_indicators lifecycle

Gap: engagement_indicators is read at backend/src/attendance/tertiary-engagement.service.ts:60, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/attendance/**, backend/src/attendance/tertiary-engagement.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J150 — Supply the governed tertiary_lecturer_qualifications lifecycle

Gap: tertiary_lecturer_qualifications is read at backend/src/university/university-catalogue-reads.helper.ts:176, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/university-catalogue-reads.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J151 — Supply the governed tertiary_delivery_providers lifecycle

Gap: tertiary_delivery_providers is read at backend/src/university/university-offering-publication.helper.ts:120, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/university-offering-publication.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J152 — Supply the governed tertiary_workload_rule_versions lifecycle

Gap: tertiary_workload_rule_versions is read at backend/src/university/university-lecturer-assignment.helper.ts:19, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/university-lecturer-assignment.helper.ts, backend/src/university/university-offering-publication-write.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J153 — Supply the governed tertiary_section_policies lifecycle

Gap: tertiary_section_policies is read at backend/src/university/university-registration-draft.service.ts:100, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/university-registration-draft.service.ts, backend/src/university/university-section-allocation.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J154 — Supply the governed tertiary_browse_policies lifecycle

Gap: tertiary_browse_policies is read at backend/src/university/university-offering-browse.service.ts:93, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/university-offering-browse.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J155 — Supply the governed tertiary_achievement_evidence lifecycle

Gap: tertiary_achievement_evidence is read at backend/src/university/university-catalogue-reads.helper.ts:200, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/university-catalogue-reads.helper.ts, backend/src/university/university-registration-sources.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J156 — Supply the governed tertiary_prerequisite_waivers lifecycle

Gap: tertiary_prerequisite_waivers is read at backend/src/university/university-prerequisite-evaluation.helper.ts:113, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/university-prerequisite-evaluation.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J157 — Supply the governed tertiary_waitlist_policies lifecycle

Gap: tertiary_waitlist_policies is read at backend/src/university/university-waitlist.helper.ts:45, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/university-waitlist.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J158 — Supply the governed tertiary_registration_policies lifecycle

Gap: tertiary_registration_policies is read at backend/src/university/university-course-draft.helper.ts:134, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/university-course-draft.helper.ts, backend/src/university/university-registration-sources.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J159 — Supply the governed tertiary_late_transition_policies lifecycle

Gap: tertiary_late_transition_policies is read at backend/src/university/university-registration-late-override.helper.ts:137, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/university/**, backend/src/university/university-registration-late-override.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J160 — Supply the governed competency_rule_versions lifecycle

Gap: competency_rule_versions is read at backend/src/tvet/competency/tvet-competency-awards.helper.ts:23, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/tvet/competency/**, backend/src/tvet/competency/tvet-competency-awards.helper.ts, backend/src/tvet/competency/tvet-competency-scope.ts, backend/src/tvet/competency/tvet-competency-units.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J161 — Supply the governed competency_assessor_qualifications lifecycle

Gap: competency_assessor_qualifications is read at backend/src/tvet/competency/tvet-competency-attempts.helper.ts:67, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/tvet/competency/**, backend/src/tvet/competency/tvet-competency-attempts.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J162 — Supply the governed competency_outcome_invalidations lifecycle

Gap: competency_outcome_invalidations is read at backend/src/tvet/competency/tvet-competency-projection.helper.ts:98, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/tvet/competency/**, backend/src/tvet/competency/tvet-competency-projection.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J163 — Supply the governed evidence_holds lifecycle

Gap: evidence_holds is read at backend/src/files/usage/files-cleanup.helper.ts:191, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/files/usage/**, backend/src/files/usage/files-cleanup.helper.ts, backend/src/messages/message-versions/message-retract.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J164 — Supply the governed hr_staff_assignments lifecycle

Gap: hr_staff_assignments is read at backend/src/staff/employment-relationships-read.service.ts:52, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/staff/**, backend/src/staff/employment-relationships-read.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J165 — Supply the governed progression_policy_versions lifecycle

Gap: progression_policy_versions is read at backend/src/learner-membership/learner-membership-transition.helper.ts:65, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/learner-membership/**, backend/src/learner-membership/learner-membership-transition.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J166 — Supply the governed surface_offline_boundary lifecycle

Gap: surface_offline_boundary is read at backend/src/offline/offline-boundaries.helper.ts:146, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/offline/**, backend/src/offline/offline-boundaries.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J167 — Supply the governed payroll_payee_accounts lifecycle

Gap: payroll_payee_accounts is read at backend/src/staff/payroll/payroll-payee-scope.helper.ts:22, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: money; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/staff/payroll/**, backend/src/staff/payroll/payroll-payee-scope.helper.ts, backend/src/staff/payroll/payroll-run-hydrate.helper.ts, backend/src/staff/payroll/payroll-run.repository.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J168 — Supply the governed access_duty_conflicts lifecycle

Gap: access_duty_conflicts is read at backend/src/auth/principal-grant.store.ts:204, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: security; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth/**, backend/src/auth/principal-grant.store.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J169 — Supply the governed report_card_issue_deliveries lifecycle

Gap: report_card_issue_deliveries is read at backend/src/record-boundaries/report-cards/report-card-issue-read.service.ts:135, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/record-boundaries/report-cards/**, backend/src/record-boundaries/report-cards/report-card-issue-read.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J170 — Supply the governed release_operation_catalogue lifecycle

Gap: release_operation_catalogue is read at backend/src/release-control/release-control.helper.ts:136, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/release-control/**, backend/src/release-control/release-control.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J171 — Supply the governed ux_evidence_records lifecycle

Gap: ux_evidence_records is read at backend/src/common/guards/release-evidence-reader.provider.ts:118, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/common/guards/**, backend/src/common/guards/release-evidence-reader.provider.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J172 — Supply the governed capture_capabilities lifecycle

Gap: capture_capabilities is read at backend/src/staff/work-leave/work-leave-capture.helper.ts:72, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/staff/work-leave/**, backend/src/staff/work-leave/work-leave-capture.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J173 — Supply the governed alumni_quiet_hours_policies lifecycle

Gap: alumni_quiet_hours_policies is read at backend/src/alumni/alumni-consent-dispatch.helper.ts:107, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: security; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/alumni/**, backend/src/alumni/alumni-consent-dispatch.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J174 — Supply the governed alumni_cost_owner_approvals lifecycle

Gap: alumni_cost_owner_approvals is read at backend/src/alumni/alumni-consent-dispatch.helper.ts:44, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: security; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/alumni/**, backend/src/alumni/alumni-consent-dispatch.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J175 — Supply the governed restricted_funds lifecycle

Gap: restricted_funds is read at backend/src/finance/restricted-fund-allocation.helper.ts:185, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: money; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/finance/**, backend/src/finance/restricted-fund-allocation.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J176 — Supply the governed alumni_event_feedback_grants lifecycle

Gap: alumni_event_feedback_grants is read at backend/src/alumni/alumni-event-feedback.helper.ts:151, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/alumni/**, backend/src/alumni/alumni-event-feedback.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J177 — Supply the governed alumni_metric_values lifecycle

Gap: alumni_metric_values is read at backend/src/alumni-outcomes/alumni-metrics-state.helper.ts:31, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/alumni-outcomes/**, backend/src/alumni-outcomes/alumni-metrics-state.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J178 — Supply the governed alumni_geography_projection lifecycle

Gap: alumni_geography_projection is read at backend/src/alumni-outcomes/alumni-geography.service.ts:50, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/alumni-outcomes/**, backend/src/alumni-outcomes/alumni-geography.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J179 — Supply the governed alumni_journey_evidence lifecycle

Gap: alumni_journey_evidence is read at backend/src/alumni-outcomes/alumni-journeys.service.ts:29, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/alumni-outcomes/**, backend/src/alumni-outcomes/alumni-journeys.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J180 — Supply the governed alumni_wire_prerequisites lifecycle

Gap: alumni_wire_prerequisites is read at backend/src/alumni-outcomes/alumni-wires.service.ts:72, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/alumni-outcomes/**, backend/src/alumni-outcomes/alumni-wires.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J181 — Supply the governed alumni_field_visibility_grants lifecycle

Gap: alumni_field_visibility_grants is read at backend/src/alumni/alumni-profile-history.helper.ts:50, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/alumni/**, backend/src/alumni/alumni-profile-history.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J182 — Supply the governed alumni_purpose_grants lifecycle

Gap: alumni_purpose_grants is read at backend/src/alumni/alumni-profile-history.helper.ts:64, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/alumni/**, backend/src/alumni/alumni-profile-history.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J183 — Supply the governed lms_discussion_policy_versions lifecycle

Gap: lms_discussion_policy_versions is read at backend/src/lms/lms-discussion-policy.helper.ts:31, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/lms/**, backend/src/lms/lms-discussion-policy.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J184 — Supply the governed lms_discussion_holds lifecycle

Gap: lms_discussion_holds is read at backend/src/lms/lms-discussion-retention.service.ts:139, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/lms/**, backend/src/lms/lms-discussion-retention.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J185 — Supply the governed lms_discussion_retention_plan_items lifecycle

Gap: lms_discussion_retention_plan_items is read at backend/src/lms/lms-discussion-retention.service.ts:73, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/lms/**, backend/src/lms/lms-discussion-retention.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J186 — Supply the governed lms_completion_evidence lifecycle

Gap: lms_completion_evidence is read at backend/src/lms/lms-unlocking-override.service.ts:60, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/lms/**, backend/src/lms/lms-unlocking-override.service.ts, backend/src/lms/lms-unlocking-state.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J187 — Supply the governed lms_offline_quiz_proofs lifecycle

Gap: lms_offline_quiz_proofs is read at backend/src/lms/lms-offline-quiz.service.ts:79, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/lms/**, backend/src/lms/lms-offline-quiz.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J188 — Supply the governed lms_measurement_evidence lifecycle

Gap: lms_measurement_evidence is read at backend/src/lms/lms-offline-claims.service.ts:93, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/lms/**, backend/src/lms/lms-offline-claims.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J189 — Supply the governed lms_media_representations lifecycle

Gap: lms_media_representations is read at backend/src/lms/lms-offline-media.service.ts:49, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/lms/**, backend/src/lms/lms-offline-media.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J190 — Supply the governed lms_transfer_limits lifecycle

Gap: lms_transfer_limits is read at backend/src/lms/lms-offline-transfer.service.ts:68, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/lms/**, backend/src/lms/lms-offline-transfer.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J191 — Supply the governed lms_channel_authorizations lifecycle

Gap: lms_channel_authorizations is read at backend/src/lms/lms-offline-channel.service.ts:70, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/lms/**, backend/src/lms/lms-offline-channel.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J192 — Supply the governed lms_video_provider_profiles lifecycle

Gap: lms_video_provider_profiles is read at backend/src/integrations/lms-video-provider-profile.service.ts:36, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/integrations/**, backend/src/integrations/lms-video-provider-profile.service.ts, backend/src/lms/video/lms-video-lessons.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J193 — Supply the governed exchange_connections lifecycle

Gap: exchange_connections is read at backend/src/export/provider-data-exchange-submission.helper.ts:66, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/export/**, backend/src/export/provider-data-exchange-submission.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J194 — Supply the governed exchange_schema_versions lifecycle

Gap: exchange_schema_versions is read at backend/src/export/provider-data-exchange-submission.helper.ts:79, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/export/**, backend/src/export/provider-data-exchange-submission.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J195 — Supply the governed identifier_mappings lifecycle

Gap: identifier_mappings is read at backend/src/export/provider-data-exchange-import.helper.ts:82, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/export/**, backend/src/export/provider-data-exchange-import.helper.ts, backend/src/export/provider-data-exchange-submission.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J196 — Supply the governed provider_operation_decisions lifecycle

Gap: provider_operation_decisions is read at backend/src/finance/gateway-operation-admission-status.helper.ts:81, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: money; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/finance/**, backend/src/finance/gateway-operation-admission-status.helper.ts, backend/src/finance/provider-operation-store.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J197 — Supply the governed webhook_event_types lifecycle

Gap: webhook_event_types is read at backend/src/integrations/integrations-webhooks-ceremony.helper.ts:29, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/integrations/**, backend/src/integrations/integrations-webhooks-ceremony.helper.ts, backend/src/queues/webhook-outbox.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J198 — Supply the governed webhook_retention_policies lifecycle

Gap: webhook_retention_policies is read at backend/src/queues/webhook-retention.helper.ts:15, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/queues/**, backend/src/queues/webhook-retention.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J199 — Supply the governed redirect_allowlist lifecycle

Gap: redirect_allowlist is read at backend/src/common/security-content/redirect-allowlist.service.ts:34, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: security; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/common/security-content/**, backend/src/common/security-content/redirect-allowlist.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J200 — Supply the governed release_evidence lifecycle

Gap: release_evidence is read at backend/src/auth/security-release-evidence.service.ts:43, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: security; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/auth/**, backend/src/auth/security-release-evidence.service.ts, backend/src/security/security-supply-chain-posture.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J201 — Supply the governed subscription_policies lifecycle

Gap: subscription_policies is read at backend/src/subscriptions/lifecycle/saas-lifecycle-store.helper.ts:190, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: money; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/subscriptions/lifecycle/**, backend/src/subscriptions/lifecycle/saas-lifecycle-store.helper.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J202 — Supply the governed job_retention_policies lifecycle

Gap: job_retention_policies is read at backend/src/queues/job-retention-purge.service.ts:48, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/queues/**, backend/src/queues/job-retention-purge.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## J203 — Supply the governed sync_retained_reports lifecycle

Gap: sync_retained_reports is read at backend/src/sync/sync-retained-report.service.ts:49, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

State: VERIFY_BEFORE_BUILD; size: medium; risk: neither; evidence: not-individually-reviewed.

Rows: Unassigned: catalogue/owner decision required

Lane: backend/src/sync/**, backend/src/sync/sync-retained-report.service.ts

Depends: Read all model-name/mapped-table/raw-SQL references before code; rule out aliases, provider custody and configured imports; Milton/CTO must name the product owner, creation ceremony, retention and release row; catalogue entry before implementation; J007 fresh route census

Before code: Milton (product/authorization owner), with CTO/architecture review

1. Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved.
2. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission.
3. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice.
4. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator.
5. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators.
6. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.
