# b1229 cloud proof: J046

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base `dev`. Delivery branch `feature/cloud-b1229-proof-j046`; push only that branch; open no pull request. Call no MCP tool.

Do exactly what `docs/evidence/cloud-tasks/proof-generic.md` (briefs branch) says, for item J046. Its STOP lines BLOCKED and DEFECT apply.
Point 6 is NOT yet met on the screen for this item (a typed id is on the path; a separate build removes it). Say so in your final line: the item is
not entered on the proof alone. The test itself still takes every id from a real answer.

## Audit row (dev 0359a2d4a9; points 1-6 as in proof-generic)

| Item | Verdict | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|---|
| 120 J046 supersede cohort | STILL LACKS | no HTTP test of supersede (FR-005.cohort-level-reads-both covers create); portal version-actions | no | ids fixed to BP-* on the screen; stand-in in tests | no | yes: menu "Classes and Cohorts" | NO: cohort is created with typed "Published calendar version (UUID)" (CohortVersionsPage.tsx:137); calendar page types "Academic year (UUID)" |
| 121 J047 / 122 J048 assignment supersede, end | STILL LACKS | no HTTP test | no | as J046 | no | yes: "Teaching Assignments" | NO: typed "Staff member (UUID)" and "Published cohort version (UUID)" (StaffAssignmentsPage.tsx:148-150) |

## Scout record (feature/cloud-b1229-scout-proofs 2f481026c0)

```json
{
 "item": "120 J046 cohort supersede",
 "routes": [
  "POST /api/v1/academic/cohorts/:cohortKey/supersede (backend/src/academic-versions/academic-cohort-version.controller.ts:86)"
 ],
 "capability": "BP-ACADEMIC-COHORT-001",
 "role": "school_administrator",
 "chain_can_write_grant": "yes",
 "grant_evidence": "backend/src/auth/role-grants/first-school-role.catalogue.ts:207 school_administrator holds it; backend/src/auth/role-grants/first-school-role.catalogue.ts:308 the platform operator grants that role. No staff row or class needed for the grant.",
 "closest_test": "backend/src/academic-versions/FR-005.cohort-level-reads-both.repo-contract.test.ts (covers create, not supersede; overrides SupabaseGuard :184)",
 "way_in": "yes",
 "way_in_evidence": "apps/portal/src/hooks/useRoleNavigation/nav-bound-screens.ts:39 \"Classes and Cohorts\"",
 "typed_id": "yes: \"Published calendar version (UUID)\" (apps/portal/src/pages/academic/versions/CohortVersionsPage.tsx:137)",
 "note": "The calendar screen also takes \"Academic year (UUID)\" (CalendarVersionsPage.tsx:127).",
 "guard": "backend/src/academic-versions/academic-cohort-version.controller.ts:61-62"
}
```
