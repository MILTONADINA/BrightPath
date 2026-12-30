# b1229 cloud proof: J054

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base `dev`. Delivery branch `feature/cloud-b1229-proof-j054`; push only that branch; open no pull request. Call no MCP tool.

Do exactly what `docs/evidence/cloud-tasks/proof-generic.md` (briefs branch) says, for item J054. Its STOP lines BLOCKED and DEFECT apply.
Point 6 is NOT yet met on the screen for this item (a typed id is on the path; a separate build removes it). Say so in your final line: the item is
not entered on the proof alone. The test itself still takes every id from a real answer.

## Audit row (dev 0359a2d4a9; points 1-6 as in proof-generic)

| Item | Verdict | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|---|
| 127 J053 correct / 128 J054 withdraw | STILL LACKS | portal J052-J054.grade-lifecycle-route (stubbed API); no HTTP test of corrections/withdrawal | no | ? | no | yes: /grades/manager | NO: first publication needs a typed "Learner id" (GradeLifecycleWorkspace.tsx:86-100); the published list never shows unpublished versions and PublishGradeDialog is opened only from that workspace's history |

## Scout record (feature/cloud-b1229-scout-proofs 2f481026c0)

```json
{
 "item": "128 J054 grade withdrawal",
 "routes": [
  "POST /api/v1/academic-publication/grades/:versionId/withdrawal (same controller :109)"
 ],
 "capability": "BP-GRADE-WITHDRAW-001",
 "role": "school_administrator",
 "chain_can_write_grant": "yes",
 "grant_evidence": "backend/src/auth/role-grants/first-school-role.catalogue.ts:221 school_administrator holds it; backend/src/auth/role-grants/first-school-role.catalogue.ts:308 the platform operator grants that role. No staff row or class needed for the grant.",
 "closest_test": "apps/portal/src/tests/routes/J052-J054.grade-lifecycle-route.test.tsx (stubbed API)",
 "way_in": "yes",
 "way_in_evidence": "as J053",
 "typed_id": "yes: as J053",
 "note": "As J053.",
 "guard": "backend/src/academic-publication/academic-publication-publication.controller.ts:46,110"
}
```
