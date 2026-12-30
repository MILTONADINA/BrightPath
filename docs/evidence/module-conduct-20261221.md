# Conduct read-without-writer review

Verdict: PARTIAL — source inventory complete for the reported gap; two authority-store creation ceremonies require an owner decision. No runtime writer was invented. This is not NO-WORK: the gaps remain.

Base: 63fd42fbbc. Branch: feature/module-conduct-20261221.

## Method and limits

Run `node docs/evidence/module-conduct-inventory.mjs` from the repository root. Add `--json` for the full direct-reader/writer/reference inventory. The read-only script enumerates tracked source paths, resolves Prisma model names and `@@map` names, finds module-owned direct reads, and searches backend, web/native, packages, scripts, edge functions and migration SQL for writes. Tests, fixtures, seeds and generated Supabase browser definitions are excluded. Inspect named references manually to distinguish aliases, SQL, comments and DDL from product writers. The two candidate model names equal their table names (no `@@map`), at schema.prisma:16079-16092 and :16158-16171. Repository-wide named-reference review found no alternate writer or import ceremony for either candidate. This is static source evidence, not proof that a live table is empty, nor a claim that an existing writer is release-enabled.

The earlier audit's tables.md:75-76 and jobs.md:2947-2987 name the same candidates. Both job entries explicitly leave the creation ceremony/product authorization owner unassigned. Shared dependencies (students, users, organizations, roles, counseling and audit records) are not Conduct-owned stores; their writes belong to their owning modules. The JSON inventory separately includes these dependencies.

## 1. conduct_purpose_grants — question, not built

Direct readers:
- backend/src/disciplinary/conduct/conduct-allegation-read.service.ts:73
- backend/src/disciplinary/conduct/conduct-evidence-disclosure.service.ts:56
- backend/src/disciplinary/conduct/conduct-purpose-access.helper.ts:70

Live callers of the shared loader include conduct-case-list.service.ts:55, conduct-fair-process-read.service.ts:73, conduct-witness-statement.service.ts:64, conduct-outcome-obligation.service.ts:89 and disciplinary-witness-disclosure.helper.ts:66 (all under backend/src/disciplinary/; the first four under conduct/). Controllers/providers are registered at disciplinary.module.ts:79-97 and :105-129. These are not uncalled/dead readers.

Requirement: Feature 60 FR-008 / BP-BLUEPRINT-0741-001 (:110), FR-005 / BP-BLUEPRINT-0738-001 (:107), and the purpose boundary at :178-179 require an exact current purpose grant, explicitly refusing universal school-admin/group-root/guardian access. The spec requires that grants exist but does not identify which principal may issue or withdraw them, which operation establishes that authority, or a delegation/bootstrap ceremony. The API proposals at :213-228 name no purpose-grant issuance route. A `granted_by` column does not answer those authorization questions.

Conditional school outcome if empty: after existing role/school admission, the case list returns `items: []` and `next_cursor: null` (conduct-case-list.service.ts:55-67); allegation reads project no protected partitions (:73-136); protected evidence disclosure refuses `403 PURPOSE_NOT_GRANTED` (conduct-evidence-disclosure.service.ts:88-103). An empty store never justifies bypassing the grant reader. The feature remains outside the first-school profile; these describe development/admitted-path behavior, not available first-school screens.

Exact question: Who may issue, renew and withdraw each school-leaf conduct purpose grant, on whose approved policy/consent or delegation, with what independent approval and bootstrap authority, and what is the effective withdrawal representation? The existing migration declares append-only rows with expiry or later withdrawal records (20261110124111_conduct_purpose_grants.sql:1-5, :37-51), while the model/read policy has no withdrawal-kind or supersession field. Decide that contract before implementing a writer; do not grant administrators implicit disclosure power.

## 2. conduct_safety_assignments — question, not built

Direct readers:
- backend/src/disciplinary/conduct/conduct-measure-review.helper.ts:51
- backend/src/disciplinary/conduct/conduct-safety-authority.helper.ts:34
- backend/src/disciplinary/conduct/conduct-safety-authority.helper.ts:40

Live callers: conduct-protective-measure.service.ts:57, conduct-measure-review.service.ts:83,93, conduct-retention-run.service.ts:58 (under backend/src/disciplinary/conduct/). The helper checks exact active assignments; it does not infer authority from roles. These are not dead readers.

Requirement: Feature 60 FR-002 / BP-BLUEPRINT-0735-001 (:104) requires a named safety authority, and FR-014 / BP-BLUEPRINT-0743-RETENTION-001 (:116) requires a separately authorized retention operator. These describe the holders, not who appoints them. The school-authority question is explicit at :354; LB-07-VALUES (:369) requires the school's signed policy and invents no value, and LB-07-SCHOOL-FACTS (:370) leaves actual authority holders owner-only. The schema's `granted_by` field is nullable, not a creation ceremony. The migration 20261110124122_conduct_safety_assignments.sql:1-5 describes active assignment/revocation semantics; 20261110124313_conduct_retention.sql:79-82 widens the allowed capability vocabulary, not the writer.

Conditional school outcome if empty: protective-measure creation refuses `403 Safety capability required` via conduct-safety-authority.helper.ts:34-45; the independent-review pool refuses the same message at conduct-measure-review.helper.ts:51-62 rather than returning an empty successful review queue. Retention execution using assertCapabilityAssignment also cannot establish its separate retention-operator authority. If an assignment exists only at another school the helper instead hides the school with a 404; that is not the globally empty case.

Exact question: Which school-policy-authorized principal may appoint/revoke/reinstate safety authorities and retention operators, how is the first appointing authority established without self-grant, what separation-of-duty/conflict checks apply, and which signed policy version authorizes the assignment? Actual principal identities and policy values must be supplied by the competent school/owner; a generic role-based CRUD writer would invent authority.

## Existing writers: excluded from this gap

The inventory reports 22 Conduct-owned directly read tables and two candidates. The other 20 have detected existing writers. Examples: conduct_allegations → conduct-intake.service.ts:121; conduct_policy_versions → conduct-policy-version.service.ts:48; conduct_investigations → conduct-investigation.service.ts:106; conduct_hearing_receipts → conduct-hearing-receipt.service.ts:108. The executable inventory lists all 20, not just these examples. No already-built path was changed or claimed newly repaired.

## Handoff

- catalogue_entries_needed: [] — no route added; proposed authority ceremonies require owner decisions before route/operation ids can be responsibly named.
- regen_needed: [] — no controller, DTO, Prisma schema or generated contract changed.
- baseline_changes_needed: [] — no baseline, pin, ratchet, catalogue or grant changed.
- follow_ups: Milton/product authorization owner and CTO must answer the two exact questions, approve the lifecycle and its requirement/acceptance anchors, then assign an implementation lane. Catalogue admission remains a separate owner act.
- tests: no backend behavior was changed; no Jest test, fail-first run, mutation/restore proof, module-coverage run or backend type check is claimed. The artifact was exercised by Node against this checkout, with its real output recorded below. Implementation/persistence tests are not substitutes for the missing authority decision.
- unrun: backend suites, production build, database/PGlite persistence and runtime release refusal checks: no writer/endpoint/schema change exists to exercise. Full backend type check was not run for this evidence-only change (`cd backend && NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit --incremental false -p tsconfig.json`). No Docker, browser, hosted service or migration apply was used.

## Executed evidence

Command: `node --check docs/evidence/module-conduct-inventory.mjs && node docs/evidence/module-conduct-inventory.mjs`

Output: `CONDUCT INVENTORY: 22 owned read tables; 2 without detected non-test/non-seed writers`

Last line: `CONDUCT GAP: conduct_safety_assignments; readers=backend/src/disciplinary/conduct/conduct-measure-review.helper.ts:51,backend/src/disciplinary/conduct/conduct-safety-authority.helper.ts:34,backend/src/disciplinary/conduct/conduct-safety-authority.helper.ts:40; writers=0`

## LESSONS

Anomaly: initial inventory hit `Error: spawnSync git ENOBUFS`. Instance fix/tool cause: the git path-list output exceeded Node's default synchronous subprocess capture buffer in module-conduct-inventory.mjs:5; the read-only inventory now gives the path-list command a 16 MiB buffer and prints compact summaries by default, retaining full detail behind --json. Class check/proof: initial invocation failed with that exact error, the corrected inventory completed with the recorded CONDUCT INVENTORY line. This is a source-reporting utility, not a new security guard or admission check.
