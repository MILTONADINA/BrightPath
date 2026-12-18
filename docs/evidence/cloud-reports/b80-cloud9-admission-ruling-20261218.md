ADMISSION RULING: 23 list-A operations now decided by manifest + cells, 5 non-list-A operations withheld in the catalogue, guard-level locks left 0 in academic/locale scope; 12 outside-scope static lists are named debt (corrected by feature/b80-cloud7-repair-admission-ruling-20261218 per verdict finding 2)
Caveat: 14 of the 23 list-A routes still have no typed catalogue entry, so ReleaseOperationGuard refuses them as UNMAPPED until mapped (decision 2). No OWNER-ONLY cell, receipt or profile was changed.

DELIVER: feature/b80-cloud9-admission-ruling-20261218. BASE de7e46cb6 (tip of feature/b80-cloud7-repair-manifest-admission-20261218). Code commit a183364eb; this report is the next commit.

## Table (operation | requirement row | in list A, profile line | before: refused by | after: decided by)
- academic.assessment_policy.publish/supersede/list/get (4 routes) | BP-ASSESSMENT-POLICY-001 | yes: "| 20 | `BP-ASSESSMENT-POLICY-001` | Grading/assessment rule version |" | manifest, cells 005/006, LB-07 lock (empty set), UNMAPPED | manifest + cells; still UNMAPPED
- academic.assessment_definition.define, .change (POST/PUT /academic/assessments) | BP-ASSESSMENT-DEFINE-001 | yes: "| 29 | `BP-ASSESSMENT-DEFINE-001` | Define an assessment |" | manifest, cells 005/006, LB-07 lock | manifest + cells
- academic.assessment_definition.list/versions/preview, assessment_assignment.list_mine/list_school/list_holders (6) | BP-ASSESSMENT-DEFINE-001 | yes (row 29) | manifest, cells, LB-07 lock, UNMAPPED | manifest + cells; still UNMAPPED
- LOCALE_LEVEL_STRUCTURE_CREATE/SUPERSEDE, READ in-force (3 typed) | BP-ACADEMIC-LEVEL-001 | yes: "| 16 | `BP-ACADEMIC-LEVEL-001` | Grade/level structure |" | manifest, cells 005/006, `admitted:false` (every runtime) | manifest + cells
- LOCALE_LEVEL_STRUCTURE_READ list + :id (2) | row 16 | yes | same + UNMAPPED | manifest + cells; still UNMAPPED
- LOCALE_SUBJECT_CREATE/SUPERSEDE/ARCHIVE, READ in-force (4 typed) | BP-ACADEMIC-SUBJECT-001 | yes: "| 17 | `BP-ACADEMIC-SUBJECT-001` | Subject definitions |" | manifest, cells, `admitted:false` | manifest + cells
- LOCALE_SUBJECT_READ list + :id (2) | row 17 | yes | same + UNMAPPED | manifest + cells; still UNMAPPED
- PRIVACY_RIGHTS_CASE_OPEN/READ (2) | BP-RIGHTS-INTAKE-001 | no: list B "Handled manually through the school as controller" | manifest, cells, `admitted:false`, UNMAPPED | withheld: deny_only entry (gate 404) + OPERATION_WITHHELD at admission
- PRIVACY_ERASURE_PLAN_APPROVE/EXECUTE (2) | BP-RIGHTS-ERASE-001 | no: list B (same line) | same | withheld (same)
- LOCALE_POLICY_READ (GET /settings/locale-policy) | mapped in code to row 16 | AMBIGUOUS: row 16 is "Grade/level structure", not the locale policy -> treated as not list A | manifest, cells, `admitted:false`, UNMAPPED | withheld (same)

## What changed
- Removed both locks (academic-structure.capabilities.ts, academic-catalogue-operation.guard.ts, locale-policy-operations.catalogue.ts `admitted` field, locale-policy-admission.guard.ts). Cells stay deny-only.
- release-catalogue.entries.ts: 5 deny_only entries (withheldLocaleEntry). Unmapped baseline -5 (`--tighten`).
- manifest-admission.helper.ts: OPERATION_WITHHELD via new withheld-operation-ids.projection.ts, added to TCB_MODULES MANIFEST_VERIFIER. The class test holds it equal to the catalogue both ways. First draft imported the catalogue; tcb-import-closure and the pre-principal census refused that (by design).
- practice-root-core.cjs (+ vendored copy) never chooses a deny_only entry.
- Class spec: tests 0, 1, 1b, (a) on 23 routes, (b) on 5, (c) census with 14 reasoned exceptions plus a stale check. Re-targeted assertions: FR-007, helper spec (a)/(c), FR-006 key set, US-39.3, G5.5 counts 150->155, FR-007 id registry. Regenerated: production-mode census (+10 rows, DESIGNED/REFUSED), portal inventory count 157->162.
- INV-AUTHZ-190 rewritten to the ruling. Reserved INV-AUTHZ-351..354 not used; no gate added.

## Commands (last lines)
- pnpm install -> `Done in 48s` (0). `npm ci --workspaces=false` -> EUSAGE lockfile out of sync (1); used the pnpm-installed backend/node_modules; prisma generate 0
- tsc 6656 MB -> 134 (OOM); 12288 MB -> 0 (after the final edit too)
- eslint + prettier --check on 17 changed ts files -> 0 / 0
- jest academic, locale-policy, release-catalogue, release-authority, common/capabilities, settings, common/guards, twice -> `Tests: 6616 passed, 6616 total` (0, 0)
- nest build 0; jest -c jest.repo-contract.config.js -> `Tests: 514 passed, 514 total` (0); node --test practice-school.test.mjs -> `# pass 3`
- production-mode census -> `Tests: 2 passed`; check-release-catalogue -> `failures=0 ... unmapped_new=0`; generate-operation-catalogue --check -> `... count=3324 unclassified=67 check` (0)
- check-spec-traceability -> PASS; vendor-backend-jest-inputs --check -> PASS 19; flutter calls --check 0; portal calls --check -> `inventory CURRENT` (exit 1, same tally as BASE: failures=5135)

## Mutation proofs (class spec, 10 tests; each restored, cmp identical)
M1 guard-level lock re-added -> 4 failed, (c) names the file | M2 un-withhold privacy.rights_case.open -> (b) fails | M3 generator keeps deny_only -> 3 failed (0, 2, 3) | M4 admission drops OPERATION_WITHHELD -> (b) fails | M5 academic guard drops cells -> (a), 1b, 3 fail | M6 projection drops an id -> (b) fails

## Not run in the cloud
Canonical Docker verification (no daemon); full ci-local-gates.sh; production rehearsal on a signed v4 root.

## Decisions for the CTO
1. LOCALE_POLICY_READ: confirm its row (then un-withhold) or keep it withheld.
2. 14 list-A routes are unmapped (row 20 has no entry: two policy stores; the definition/assignment reads; locale list/get reads). Map them, or they stay refused.
3. OWNER step: manifest-admission.helper, the new projection and release-catalogue.entries are TCB-measured. A production boot policy must be re-signed over the new digests.
4. The census cites OD-RUNTIME-4 for the withheld feature-24 rows; add an INV-AUTHZ-190 citation to the classifier.
5. 14 empty feature-level admitted lists (census exceptions) remain; schedule their conversion.

## LESSONS
- Practice profiles enabled withheld GET /settings/locale-policy | generator skips deny_only | practice-root-core.cjs:116 chose by requirement row only | class test 0 | M3 fails, restored passes
- Census update wrote the vendored copy, then vendor --write reverted it | reran with PRODUCTION_CENSUS_OUTPUT=docs path | production-mode-admission-census.spec.ts:918 defaults to the vendored file | proposed (not added): update mode refuses without PRODUCTION_CENSUS_OUTPUT | first update docs diff empty; second +186/+14, vendor --check PASS
- npm ci refused (lockfile out of sync) | used the pnpm install | RULES.md backend install line | proposed: the brief uses pnpm only | npm ci 1, pnpm 0, tsc and jest ran
- tsc 6656 MB OOM | 12288 | RULES.md heap line | proposed: the heap comes from a measured run | 134 -> 0
- My first M1 mutation did not compile (0 tests) | redone well-formed | my mutation script accepted 0 tests | treat `Tests: 0 total` as an invalid mutation | redo: 4 failed
