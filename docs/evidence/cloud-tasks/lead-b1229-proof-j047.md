# b1229 cloud proof: J047

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base `dev`. Delivery branch `feature/cloud-b1229-proof-j047`; push only that branch; open no pull request. Call no MCP tool.

Do exactly what `docs/evidence/cloud-tasks/proof-generic.md` (briefs branch) says, for item J047. Its STOP lines BLOCKED and DEFECT apply.
Point 6 is NOT yet met on the screen for this item (a typed id is on the path; a separate build removes it). Say so in your final line: the item is
not entered on the proof alone. The test itself still takes every id from a real answer.

## Audit row (dev 0359a2d4a9; points 1-6 as in proof-generic)

| Item | Verdict | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|---|
| 121 J047 / 122 J048 assignment supersede, end | STILL LACKS | no HTTP test | no | as J046 | no | yes: "Teaching Assignments" | NO: typed "Staff member (UUID)" and "Published cohort version (UUID)" (StaffAssignmentsPage.tsx:148-150) |

## Scout record (feature/cloud-b1229-scout-proofs 2f481026c0)

```json
{
 "item": "121 J047 assignment supersede",
 "routes": [
  "POST /api/v1/academic/assignments/:assignmentKey/supersede (backend/src/academic-versions/academic-assignment-version.controller.ts:75)"
 ],
 "capability": "BP-ACADEMIC-ASSIGNMENT-001",
 "role": "school_administrator",
 "chain_can_write_grant": "yes",
 "grant_evidence": "backend/src/auth/role-grants/first-school-role.catalogue.ts:208 school_administrator holds it; backend/src/auth/role-grants/first-school-role.catalogue.ts:308 the platform operator grants that role. No staff row or class needed for the grant.",
 "closest_test": "none found (no HTTP test)",
 "way_in": "yes",
 "way_in_evidence": "apps/portal/src/hooks/useRoleNavigation/nav-bound-screens.ts:40 \"Teaching Assignments\"",
 "typed_id": "yes: \"Staff member (UUID)\", \"Published cohort version (UUID)\" (apps/portal/src/pages/academic/versions/StaffAssignmentsPage.tsx:148,150)",
 "note": "The record needs a staff row (backend/src/academic-versions/academic-assignment-version.helper.ts:98); POST /api/v1/staff is RolesGuard with @Roles(ADMIN) (backend/src/staff/staff.controller.ts:44,52), so a grant-only administrator cannot create one there (point 6). The other writer read, the principal onboarding invitation (onboarding/onboarding-invitations.controller.ts:50,62), is also role-label only.",
 "guard": "backend/src/academic-versions/academic-assignment-version.controller.ts:53-54"
}
```
