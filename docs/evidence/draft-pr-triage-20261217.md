# Draft PR triage, #872 to #903 (2026-12-17 brief T6, run 2026-12-18)

Batch head compared against: `3cb2ce2e9d` (`feature/first-school-integration-20261215`).
When this ran, that branch had moved 3 commits past `3cb2ce2e9d`, to `8d530c6a9`
(5fffabce9, d6690d0d0, 8d530c6a9: invitation setup, an e2e helper, and regenerated
files). None of those 3 commits touches a file that a draft below touches.

Method, read-only. Each head was fetched with
`git fetch origin +refs/pull/N/head:refs/remotes/pr/N`. For each draft: `git log`,
`git cherry`, the merge base, `git diff --stat`, and
`git merge-tree --write-tree --name-only 3cb2ce2e9d pr/N`, where exit 0 means it
merges cleanly. Plain `git apply --check` ran in a scratch worktree. Key
identifiers and lines were searched in the base with `git grep`, and the current
code was read. PR state (open, closed or merged) came from a read-only
`gh api repos/.../pulls/N`. All 32 numbers exist. The brief expected 25.

## Table

| PR | title (short) | head | class | evidence on 3cb2ce2e9d | applies cleanly | recommendation |
|---|---|---|---|---|---|---|
| 872 | grade writes and first-school rows in the release catalogue; enrolment prerequisite-policy writes by grant | 43992d9dd4 | STILL-VALUABLE | `backend/src/enrolment-create/enrolment-policy.controller.ts:41,46,72` is still `RolesGuard` + `@Roles(...)`. The 12 catalogue ids it adds (`publication.grade.draft.save/decide/publish`, `enrolment.prerequisite-policy.*`, `attendance.session.list/read/roster`, …) are 0 of 12 on the base | no (operation-catalogue.json, G5.5/G3.3 censuses, ADR docs) | rebuild in batch 80 |
| 873 | gates check tools before gate [1] | b7df1bd5e5 | LANDED | head is an ancestor of the base; merged | yes | close: landed |
| 874 | cron schedule / host cron over HTTP (INV-VERIFY-159) | edeabf2d9c | SUPERSEDED | `deploy/selfhost/crontab.example` calls `node dist/cli/run-cron.js` (2f3e31511 "reconcile crontab.example with the backend cron registry"). Production is the self-hosted host (ADR-009), so the `backend/vercel.json` crons it moves are not the production path. INV-VERIFY-159 is not on the base | no (26 files) | close: solved by 2f3e31511 |
| 875 | proof command stdout | c6bb3a4aea | LANDED | ancestor; merged | yes | close: landed |
| 876 | Vercel install without .git | 1f91f97183 | LANDED | ancestor; merged | yes | close: landed |
| 877 | runbook step 14 first-school smoke driver | c0630c9e4c | SUPERSEDED | `deploy/selfhost/practice/first-school-smoke.mjs` was rewritten by 61ff07f90 (272 lines; level/class/enrolment kept as explicit GAP lines at :207-209). b80 `practice-rehearsal-fixes` edits the same 3 files | no (3 files) | close: superseded by 61ff07f90 and b80 practice work |
| 878 | stop CI Simple on every PR/push | e908b221ec | UNKNOWN | `.github/workflows/ci-simple.yml:3-7` still triggers on push/PR to main and dev. Removing the trigger could drop a required check, and RULES forbids weakening a gate | yes | keep until the CTO decides |
| 879 | first-school launch packet (unpaid host-cron path) | 466452b06a | SUPERSEDED | canonical packet `docs/ops/LAUNCH_PACKET.md` (fa5c86b7f); this would be a second, competing packet | yes | close: fold any delta into LAUNCH_PACKET.md |
| 880 | local runner Node pin | d95f946510 | LANDED | ancestor; merged | yes | close: landed |
| 881 | egress/crypto inventories (INV-SEC-230) | 809da58967 | LANDED | ancestor; merged | yes | close: landed |
| 882 | throttled session status (INV-SEC-197) | 28ea94eca1 | LANDED | ancestor; merged | yes | close: landed |
| 883 | off-by-default decoy-route tripwire + ADR-013 | 277f45ef07 | STILL-VALUABLE | no `backend/src/security/tripwire/`, no ADR-013 on the base (ADRs stop at ADR-012-*) | yes | keep; post-launch |
| 884 | FR-023 worker death on real Postgres; FR-022/024 notes | 45f650fa67 | STILL-VALUABLE | `comm-outbox-worker-death.postgres.integration.spec.ts` absent. FR-023 stays NOT_PROVEN (`features/feature-09-communication-moderation.md:400`). b80 `cloud-row-honesty` edits `fr-023-gate-recheck.spec.ts` | yes | keep; rebuild after b80 row-honesty lands |
| 885 | admissions/timetable whole-row proofs | c3269ddb8e | LANDED | ancestor; merged | yes | close: landed |
| 886 | feature 14/15 row proofs | 5bff3be72a | LANDED | ancestor; merged | yes | close: landed |
| 887 | computed V1 preflight row statuses (INV-VERIFY-161) | 64d0b7f736 | UNKNOWN | the base `INV-VERIFY-161` is a different clause (`PLATFORM_INVARIANTS_SPEC.md:13107`), so the id collides. The preflight was re-measured by hand in 7b12142f5, and b80 `cloud-preflight-a/b` record row dispositions by hand. Its output "MET 0 of 58" is stale | yes (textually; the clause id collides) | CTO: a generated measure or hand dispositions? If generated, rebuild with a new clause id |
| 888 | graph anchor bindings, features 06/10/20/23/58/60 | 5d4025daa7 | STILL-VALUABLE | the 12 `backend/src/common/graph-*-{acceptance,policy-helper}.spec.ts` it adds are absent. Its first 2 commits are also the bottom of the #890 stack | yes | close in favour of the rebuilt #890 stack |
| 889 | feature 16: recorded exit fences access; contract end checks renewal | a7b2dddf1f | STILL-VALUABLE | no `employment-exit-fence.helper.ts`; only payroll is fenced (`backend/src/staff/payroll/payroll-access.ts:47`). FR-008 (`features/feature-16-employment-protected-decisions.md:90`) requires access to be revoked at exit | yes | rebuild in batch 80 after the CTO rules on "keep the leaver ban" vs FR-008 "preserve authorized payslip access" |
| 890 | conduct/assets: witness gating, sealed reads, decision-support screening, boarding display | c622bec13d | STILL-VALUABLE | 0 hits on base for `withholdIncidentWitnesses`, `assertEvidenceNotSealed`, `evaluateDecisionSupportBias`, `assertNotIssuingExpiredStock`. `backend/src/boarding/boarding-dormitory-dashboard.helper.ts:65,70` | no (`conduct-evidence-chain.service.ts`, `conduct-evidence-custody.route.spec.ts`, `feature60-proof-records.spec.ts`) | rebuild as one stack in batch 80 |
| 891 | statement page by BP-STATEMENT-VIEW-001 grant | 02214be810 | STILL-VALUABLE | `backend/src/record-boundaries/finance/statement-cohort.controller.ts:57,64` is still `RolesGuard` + `@Roles(...STATEMENT_READ_ROLES)` | no (operation-catalogue.json only; regenerate) | rebuild in batch 80 |
| 892 | first-school year/grade-level/class/enrolment by capability; UTC-midnight dates | cbb7ce85e9 | STILL-VALUABLE (date fix only) | Capability part SUPERSEDED: `academic-versions/academic-year-create.controller.ts:28-34` (`academic/calendar-years`, 7876fabd4), `academic-cohort-version.controller.ts:60`, `locale-policy-level-structure.controller.ts:47`, `enrolment-create/`. Still real: `backend/src/academic/academic-years.service.ts:50-51,113-119` and `academic-term-write.helper.ts:65-66,103-106` write day strings to `@db.Date` (be2d0746f) | yes (textually; would add a second, role-free legacy path) | rebuild be2d0746f alone, with a real-Postgres test; drop the rest |
| 893 | five spec-helper type errors | 5dc030c4af | LANDED | same five files fixed by 0de65de0a ("clear the five type errors…"). The draft also uses `as unknown as`, which RULES forbid | no (1 file) | close: landed as 0de65de0a |
| 894 | attendance audit dual-write | 26817c658a | LANDED | ancestor; merged | yes | close: landed |
| 895 | mutation proofs for ten unproven gate checkers (G6.2) | a5b39022ee | STILL-VALUABLE | the 5 sampled checkers (`check-backend-build-hermetic`, `-emailed-link-inventory`, `-portal-csv-encoding`, `-production-env-census`, `-repo-root-layout`) have 0 `--self-test` on the base. b80 `cloud-preflight-b` 65dd89133 edits `scripts/check-gate-mutation-proofs.mjs` | yes | rebuild after b80 preflight-b lands |
| 896 | assets: flag a disposed asset restored from backup | c6dad095a6 | STILL-VALUABLE | `checkDisposalRestore`, `DISPOSED_VERIFY` absent | no (the #890 stack's 3 files) | rebuild on top of the #890 stack |
| 897 | assets: FR-010 stock report from the ledger | 8e8cfb96e3 | STILL-VALUABLE | `AssetJourneyStockReportDto` and the rest absent | no (same) | rebuild on top of the #890 stack |
| 898 | assets: expired lot to QUARANTINED atomically | 005e6b271f | STILL-VALUABLE | `quarantineExpiredLotAtomic`, `STOCK.LOT.NOT_EXPIRED` absent | no (same) | rebuild on top of the #890 stack |
| 899 | disposal without review: 400 not 500 | f0395cbff1 | STILL-VALUABLE | `backend/src/assets/journeys/dto/asj-disposal.dto.ts:44-46` has `@ValidateNested` without `@IsDefined` | yes | rebuild in batch 80 (2 files) |
| 900 | boarding: only departed learners counted away | f17ffd9ed8 | STILL-VALUABLE | `backend/src/boarding/boarding-dormitory-dashboard.helper.ts:65,70` still counts `status: 'approved'` as away | yes | rebuild in batch 80 (4 files) |
| 901 | feature 31 FR-027/029 guard proofs note | 3bf4fbc9c5 | SUPERSEDED | `features/feature-31-record-boundaries.md:122` already records "disabled in V1 per OWNER-COMMS-001; refusal and guards proved" | yes | close: superseded |
| 902 | work order blocked until the asset class is activated | 64dfe80bdc | STILL-VALUABLE | `asj-maintenance.service.ts` on the base has no `requireActivatedClass` call | yes | rebuild in batch 80 |
| 903 | boarding D4 custody rows on the custody screens | 5ca1656d3e | STILL-VALUABLE | `apps/portal/src/pages/boarding/BoardingCustodyRows.test.tsx` absent | yes | keep; low priority, tests only |

Counts: 10 LANDED, 4 SUPERSEDED, 16 STILL-VALUABLE, 0 OBSOLETE, 2 UNKNOWN (32 drafts).

## STILL-VALUABLE, ranked by value to deployment readiness

1. **#872.** Enrolment prerequisite-policy writes are decided by the school grant instead of a role label, and the grade draft/decide/publish and attendance read operations are listed in the catalogue. This is a security gap (OWNER-GRANT-001, role labels never authorize) on the first-school journey. To land it: rebuild the catalogue and census pins (they conflict) and reconcile with b80 `cloud-preflight-a` (G3.3 census) and `communication-rows` (operation-catalogue.json).
2. **#891.** The statement page is decided by the BP-STATEMENT-VIEW-001 grant. This is a security issue (role-label authority). The only conflict is the regenerated operation-catalogue.json.
3. **#890 stack.** Sealed evidence reads are denied, legacy witness fields are gated, decision-support sources are screened, expired lots are refused, and boarding shows planned and recorded times correctly. This is a privacy/security issue. Rebuild it once, resolving the 3 conduct-file conflicts and checking the god-file caps on `conduct-evidence-chain.service.ts`. Close #888, which is the bottom of this stack.
4. **#889.** A recorded exit fences the leaver's access. This is a security issue, and the merge is clean. It needs a CTO ruling on the leaver ban vs FR-008 payslip access first.
5. **#892, date fix only (be2d0746f).** Legacy year and term writes would send UTC-midnight Dates. Prove the claimed Prisma refusal on real Postgres before landing it. The capability parts are superseded.
6. **#899** `@IsDefined` on the disposal review (DTO validation, rule 9). Clean, 2 files.
7. **#900** Boarding counts only departed learners as away. A real, clean bug fix, 4 files.
8. **#902** A work order needs an activated asset class. Clean.
9. **#896, #897, #898** Asset ledger fixes. Each is one commit on top of the #890 stack, so land them after it.
10. **#895** G6.2 mutation proofs for ten checkers. Clean, but it overlaps b80 `cloud-preflight-b` on `check-gate-mutation-proofs.mjs`, so rebuild it after that branch.
11. **#884, #903** Test and evidence only; neither flips a row.
12. **#883** Decoy-route tripwire. A new feature, off by default; post-launch.
