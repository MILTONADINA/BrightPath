# b1229 cloud proof: J048

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base `dev`. Delivery branch `feature/cloud-b1229-proof-j048`; push only that branch; open no pull request. Call no MCP tool.

Do exactly what `docs/evidence/cloud-tasks/proof-generic.md` (briefs branch) says, for item J048. Its STOP lines BLOCKED and DEFECT apply.
Point 6 is NOT yet met on the screen for this item (a typed id is on the path; a separate build removes it). Say so in your final line: the item is
not entered on the proof alone. The test itself still takes every id from a real answer.

## Audit row (dev 0359a2d4a9; points 1-6 as in proof-generic)

| Item | Verdict | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|---|
| 121 J047 / 122 J048 assignment supersede, end | STILL LACKS | no HTTP test | no | as J046 | no | yes: "Teaching Assignments" | NO: typed "Staff member (UUID)" and "Published cohort version (UUID)" (StaffAssignmentsPage.tsx:148-150) |

## Scout record (feature/cloud-b1229-scout-proofs 2f481026c0)

```json
{
 "item": "122 J048 assignment end",
 "routes": [
  "POST /api/v1/academic/assignments/:assignmentKey/end (same controller :93)"
 ],
 "capability": "BP-ACADEMIC-ASSIGNMENT-001",
 "role": "school_administrator",
 "chain_can_write_grant": "yes",
 "grant_evidence": "backend/src/auth/role-grants/first-school-role.catalogue.ts:208 school_administrator holds it; backend/src/auth/role-grants/first-school-role.catalogue.ts:308 the platform operator grants that role. No staff row or class needed for the grant.",
 "closest_test": "none found (no HTTP test)",
 "way_in": "yes",
 "way_in_evidence": "as J047",
 "typed_id": "yes: as J047",
 "note": "As J047.",
 "guard": "backend/src/academic-versions/academic-assignment-version.controller.ts:53-54"
}
```
