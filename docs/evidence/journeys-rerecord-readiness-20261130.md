# Journey re-record readiness, dev 62479e1f99 (2026-11-30)

Read-and-record only. No source changed. No stack started, stopped or rebuilt. No journey run.

## 0. Basis

- Target: HEAD = origin/dev = 62479e1f99 (Merge PR #842).
- Last rebuild: tree eedea50da1, 2026-11-29 (REBUILD-20261129.md): 128 passed, 24 failed, grades and operator did not run.
- Commits between eedea50da1 and origin/dev: 477.
- The 24 failures were recorded on eedea50da1. Fixes merged to dev after it are listed below. None has been re-run.
- Rebuild job 20261129-071347 stopped at a git-guard block (no changes made). Job 20261129-072031 did the run.
- Journey-group sums (20 spec runs plus 2 declared-empty) reproduce 128 pass / 24 fail.

## 1. The 24 failed journeys

Cause classes: P = product defect, T = test defect, S = seed/fixture gap, E = environment/run script, D = by-design behaviour of the staging runtime.

| ID | Group | Test (file:line) | Failure (2026-11-29) | Class | Dev fix after eedea50da1 | Status / smallest fix |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | list-a-attendance | list-a-audit.ts:31 BP-AUDIT-SEARCH-001 | "Audit facts" table not visible; GET /audit/search answered 200 | P or unresolved | 18146cd1ad (portal side only; its subject says the missing fact is "a backend/journey question") | OPEN. Capture the 200 body of GET /audit/search on the stack and compare with the BP-AUDIT-WRITE-001 fact the test expects. Table: apps/portal/src/components/tenant-isolation/AuditFactsTable.tsx:33 |
| F2 | list-a-attendance | list-a-report-view.ts:69 BP-REPORT-VIEW-001 | report.version undefined; /reports/:projection answered 200 | T | 13388cb8da (reads version from the {success,data,meta} envelope; pinned by wire-envelope.spec.ts) | FIXED in dev. Not re-run. |
| F3 | full-admissions-academics | full-admissions-academics.spec.ts:125 | "a disabled report card must not be issued": refusal not observed | D | none | OPEN, decision needed. Release guard is report-only in development (see F8). Smallest fix: declare the refusal NOT_PROVEN on dev stacks, or assert the route is absent from the portal build. The enforcing denial is proven only by backend e2e (release-enforce-answers.e2e.spec.ts:474) |
| F4 | full-commercial-platform | full-commercial-platform.spec.ts:174 alumni | "Page not found" not visible | T | dd77962745 (+ 8e7d14c06d) | FIXED in dev. Not re-run. |
| F5 | full-communication | full-communication.spec.ts:58 | "the portal build must set VITE_COMMS_VERSIONS_ENABLED=true" | E | none | OPEN. Add VITE_COMMS_VERSIONS_ENABLED=true to the portal build env in run-listA-dev-v2.sh (outside the repo; the variable is read at apps/portal/src/pages/communication/versions/versionsApi.ts:15) |
| F6 | full-communication | full-communication.spec.ts:89 | 30 s timeout in fill | E | none | OPEN with F5 |
| F7 | full-communication | full-communication.spec.ts:197 | "It never carries emergency priority." not visible | E (probable) | none | OPEN, not isolated. Re-check after F5. Text: apps/portal/src/pages/communication/versions/AnnouncementComposeForm.tsx:171 |
| F8 | full-school-ops-b | full-school-ops-b-conduct.ts:51 | GET /disciplinary/conduct/cases answered 200 | D | none | OPEN, decision needed. Same cause as F3 (report-only guard; see note below the table) |
| F9 | full-school-ops-b | full-school-ops-b-conduct.ts:60 | same as F8 | D | none | OPEN |
| F10 | full-school-ops-b | full-school-ops-b-conduct.ts:69 | same as F8 | D | none | OPEN |
| F11 | full-school-ops-b | full-school-ops-b-conduct.ts:84 | same as F8 | D | none | OPEN |
| F12 | full-school-ops-b | full-school-ops-b-conduct.ts:90 | same as F8 | D | none | OPEN |
| F13 | full-school-ops-b | full-school-ops-b-conduct.ts:97 | same as F8 | D | none | OPEN |
| F14 | full-school-ops-b | full-school-ops-b-conduct.ts:104 | same as F8 | D | none | OPEN |
| F15 | full-school-ops-b | full-school-ops-b-transport.ts:37 | GET /transport/routes answered 200 | D | none | OPEN, same as F8 |
| F16 | full-school-ops-b | full-school-ops-b-transport.ts:49 | GET /transport/routes answered 200 | D | none | OPEN, same as F8 |
| F17 | full-school-ops-b | full-school-ops-b-transport.ts:65 | GET /transport/assignments answered 200 | D | none | OPEN, same as F8 |
| F18 | full-school-ops-b | full-school-ops-b-transport.ts:81 | GET /transport/assignments answered 200 | D | none | OPEN, same as F8 |
| F19 | full-school-ops-b | full-school-ops-b-ict.ts:20 | GET /it-support/tickets answered 200 | D | none | OPEN, same as F8 |
| F20 | full-tertiary-tvet | full-tertiary-tvet.spec.ts:70 | 30 s timeout (five screens) | T | b44636ca17 (150 s budget; the test needs no tertiary key) | FIXED in dev. Not re-run. |
| F21 | ux-accessibility-critical-journeys | ux-accessibility-critical-journeys.spec.ts:131 | 30 s timeout | T | 0a56efef9c (240 s budget for the nine-scan journey) | FIXED in dev. Not re-run. |
| F22 | ux-accessibility-critical-journeys | ux-accessibility-critical-journeys.spec.ts:217 | addScriptTag blocked by CSP script-src 'self' | T | 0a56efef9c (axe loaded via page.evaluate) | FIXED in dev. Not re-run. |
| F23 | ux-accessibility-critical-journeys | ux-accessibility-critical-journeys.spec.ts:223 | same CSP block | T | 0a56efef9c | FIXED in dev. Not re-run. |
| F24 | ux-deployed-journey-synthetics | ux-deployed-journey-synthetics.spec.ts:54 | 30 s timeout | T | 0a56efef9c (subject names F21-F24); 6c61072474 | FIXED per commit subject. Diff not checked here. Not re-run. |

Count: 7 fixed in dev (F2, F4, F20-F24), 17 open (F1, F3, F5-F19).

Note on D (F3, F8-F19): ReleaseOperationGuard denies only when isReleaseRestrictedRuntime() is true (backend/src/common/guards/release-admission.guard.ts:174-186). Otherwise it logs and serves (backend/src/common/guards/release-operation.guard.ts:94 and :114: "report-only outside the release artifact"). The staging stack runs NODE_ENV=development (deploy/selfhost/docker-compose.staging.yml:13). The rebuild's "UNLISTED_BINDING" log lines are that report-only path. The disabled-route journeys assert an enforcing 404 the stack cannot produce. This is a decision for the owner: change the journeys, or find a restricted runtime. It is not a code fix.

## 2. Groups that did not run (fixture keys missing)

Keys absent from the local fixtures file (REBUILD-20261129.md): 10. Staging fixture file is not read here; names only.

### 2a. list-a-grades (0 tests declared)

| Key | Seeder (file:line) | Why absent (likely; not queried) | Exact change |
| --- | --- | --- | --- |
| E2E_TEACHER_GRADE_ASSESSMENT_ID | deploy/selfhost/seed/e2e-principals.mjs:313 | grade_assessment selects only candidate assessments with no grade_versions row (FIXTURE_SQL, same file ~L290-300) | None on this stack. Requires a fresh stack (reseed) |
| E2E_GRADE_ASSESSMENT_ID | e2e-principals.mjs:315 | same | same |
| E2E_GRADE_ASSESSMENT_NAME | e2e-principals.mjs:317 | same | same |
| E2E_GRADE_CORRECT_LEARNER_ID | e2e-principals.mjs:319 | needs >= 2 enrolled learners on the assessment's class (count >= 2) | same |
| E2E_GRADE_WITHDRAW_LEARNER_ID | e2e-principals.mjs:321 | same | same |

Also required: E2E_SIGN_SYNTHETIC_ASSESSMENT_POLICY=true (deploy/selfhost/seed/e2e-principals.mjs:886). Without it the grade journeys are refused with ACADEMIC.POLICY.NOT_SIGNED (e2e-principals.mjs:913). The previous run did not set it.

Fix: no code change. On a fresh stack run seed.sh, then from deploy/selfhost: E2E_SIGN_SYNTHETIC_ASSESSMENT_POLICY=true node seed/e2e-principals.mjs. Confirm the five keys in the fixtures file. Whether all six candidate assessments are already consumed is NOT VERIFIED; a read-only query of grade_versions would settle it.

### 2b. list-a-operator (0 tests declared)

| Key | Seeder | Why absent | Exact change |
| --- | --- | --- | --- |
| E2E_OPS_SIGNAL_JOURNEY | never seeded (deploy/selfhost/seed/e2e-principals.mjs, "Left out" comment before FIXTURE_KEYS) | content of an approved signal inventory is an owner decision | Owner approves inventory content (journey, signal, retention class and days, alert owner, runbook). Then a seed step POSTs /api/v1/ops/signal-inventories. Not done here |
| E2E_PLATFORM_GRANTEE_ID | FIXTURE_SQL, e2e-principals.mjs:328 | selected only when grantee (profile 13,7) has no live ACTIVE PLATFORM grant without a platform_grant_revocations row | Likely a prior operator run left a live grant (NOT VERIFIED). Fix: fresh-stack reseed |

### 2c. Tertiary keys (full-tertiary-tvet: 2 declared, 1 failed)

- E2E_TERTIARY_TENANT, E2E_TERTIARY_LEARNER_ID, E2E_TVET_PROGRAMME_ID: no seeder in deploy/selfhost (grep finds them only under apps/portal/e2e). Source: apps/portal/e2e/full-tertiary-tvet-helpers.ts:16-20.
- The tenant-gated tertiary journeys stay undeclared on this stack by design (full-tertiary-tvet.spec.ts header comment).
- Exact change: none for this stack. A tertiary tenant seed is new seed work, outside this readiness scope.

## 3. Journeys that do not exist or are not proven

### 3a. List A rows (docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_LIST_A_JOURNEY_MATRIX.md)

Matrix counts: COVERED 2 (rows 5, 7); WRITTEN 24; NONE 8; PORTAL-GAP 2; BLOCKED 18 (15 on ADR-007, 3 unconditional). Not proven and not blocked: 34.

Note: the matrix is out of step with the spec directory and with the rebuild (see section 6). Some rows marked NONE have a spec that exists and passed.

Rows with no spec in apps/portal/e2e that the matrix needs:

| Row | Operation | Spec to add | Steps |
| --- | --- | --- | --- |
| 8 | BP-SESSION-REFRESH-001 | add a test to list-a-session.spec.ts | Sign in via loginViaUI. Trigger a refresh through the portal's own refresh path (trigger not yet identified in apps/portal/src; find it first). Assert the refresh call answered 200 and a protected route still loads |
| 54 | BP-CRASH-EVENT-001 | none | System effect with no portal surface (matrix). Not journeyable through the portal |

Rows marked NONE or PORTAL-GAP where a passing spec already exists in the 2026-11-29 run: 6, 15, 18, 19, 20, 29, 43, 50. See section 6. These are not new spec files; the matrix must be reconciled first.

Rows the matrix lists as WRITTEN (journey exists, not proven by a green run as the matrix states):

- Passed in the rebuild: 13, 14, 52, 53 (list-a-identity), 21, 22, 51 (list-a-learners, 12/12), 23-28 (list-a-attendance; 4 of 6 tests passed, the two failing are F1/F2), 41 (list-a-statement), 9 (scope b, list-a-sessions).
- Not run (dnr): 30-35 (list-a-grades), 13 and 14 operator scope and the matrix's row 46 journey list-a-operator.spec.ts:33.
- Failed: 45 (F1).
- Not run separately: 44 (indirect via 45).

BLOCKED rows: no journey can be written until the gate moves (matrix citations G-ID, G-FIN, G-LOC, G-LIFE). Rebuild shows some as passing; see section 6.

### 3b. P3 guardian, student and payer journeys

These exist. They have never run in the rebuild. Spec: apps/portal/e2e/list-p3-guardian.spec.ts.

| Journey (declared title) | Line | Principal |
| --- | --- | --- |
| P3 G-04/G-06 guardian live learner set | :182 | guardian |
| P3 G-05 live disclosure before revoke | :229 | guardian, relationshipAdmin |
| P3 guardian journeys: revoke and its outcome (serial describe) | :267 | guardian |
| P3 P-02 payer delegated obligations | :404 | payer |
| P3 S-01/S-02 learner self-view | :459 | learner |
| P3 G-10 guardian invitation | :542 | relationshipAdmin |

Steps: run e2e/list-p3-guardian with PORTAL_BUILD_MODE=test (keeps /parent and /student mounted, per run-listA-dev-v2.sh). Fixture keys E2E_GUARDIAN_LEARNER_ID, E2E_PAYER_LEARNER_ID, E2E_STUDENT_LEARNER_ID, E2E_SIBLING_LEAF_LEARNER_ID and E2E_CROSS_TENANT_LEARNER_ID are in the seed's FIXTURE_KEYS (e2e-principals.mjs:245-263). The rebuild's missing list did not name them; whether they are present is NOT VERIFIED.

### 3c. Recovery, invitation acceptance, TOTP step-up

- Recovery: list-a-recovery-acceptance.spec.ts ran 2 passed, 1 skipped (the skip is intentional, NOT_PROVEN OQ-96-MASK). Matrix row 6 says NONE (mailbox needed). Conflict in section 6.
- Invitation acceptance (row 11): no journey. Matrix BLOCKED (G-ID, identity-invitations.controller.ts:103). Nothing to add until the gate moves.
- TOTP sign-in challenge (row 52): list-a-identity.spec.ts:57 passed in the rebuild.
- TOTP enrolment through the portal (row 52 note): not journeyed. Spec: list-a-identity.spec.ts. Steps: sign in as a principal with no factor; enrol through the portal TOTP setup (apps/portal/src/components/auth-ceremonies/mfa/); confirm a code; sign out; sign in with a fresh code. Blocker: no fixture principal without a factor exists (NOT VERIFIED beyond the matrix).
- Session elevate (row 53): list-a-identity.spec.ts:78, passed.

### 3d. P7 roles

The roles directory apps/portal/e2e/roles/ calls the API with tokens, not the portal UI (matrix). It is not portal end-to-end proof.

| Role | Portal journey today | Gap |
| --- | --- | --- |
| school administrator | full-admissions, full-commercial, full-communication, full-school-ops-a/b, full-hr, list-a-* | failing groups (section 1) |
| teacher | full-lms, list-a-attendance, list-a-grades (dnr) | grades not run |
| finance preparer and approver | list-a-finance, list-a-statement | passing in rebuild |
| platform operator | list-a-platform, list-a-operator (dnr), full-commercial | operator group not run |
| guardian, student, payer (P3) | list-p3-guardian (never run) | section 3b |
| owner, support | none in the portal (roles/owner.spec.ts, roles/support.ts are API-level) | a portal journey per role is needed; fixture principal existence NOT VERIFIED |

## 4. Procedure to rebuild the staging stack from a dev commit and record all groups

Preconditions (machine):
- Docker daemon running (docker info). Memory: not recorded in the evidence; read it from docker info before starting.
- Port 18443 on 127.0.0.1 free (deploy/selfhost/docker-compose.staging.yml:165). Check with lsof -iTCP:18443 -sTCP:LISTEN.
- No other job running this compose project. The project in use is bp-v1-20261120 (REBUILD). Check docker compose ls.
- "No bar running": not defined in any source read here. Unverified; ask the owner what it means before relying on it.
- Staging tree work/staging-20261123 is at eedea50da1 and is hard-coded by run-listA-dev-v2.sh (T=...). Its owner must move it to 62479e1f99 (or the script must be changed). This job did not do it (git switch/checkout forbidden here).

Steps (as the previous run used them, adjusted for dev):

1. Read-only: confirm the commit.
   git -C <staging tree> rev-parse --short HEAD  (expect 62479e1f99)
   git -C <staging tree> status --short | grep -v '^??'  (expect nothing)
   Duration: seconds.

2. Migrations: list the new ones between the rebuilt commit and dev.
   git diff --name-only eedea50da1 62479e1f99 -- supabase/migrations | grep -E '\.sql$'
   Apply only the new ones, in filename order, with the psql call migrate.sh uses (supabase_admin, ON_ERROR_STOP=1, search_path pinned). migrate.sh refuses a non-empty database and the stack keeps no migration ledger. Duration: about 1 minute per six files. Evidence: psql output (no ERROR lines).

3. Compose env (values from the running backend; do not print secrets):
   export COMPOSE_PROJECT_NAME=bp-v1-20261120 BP_STAGING_RELEASE_ROOT=<staging-root> RELEASE_BOOT_POLICY_SHA256=<sha> RELEASE_ENVIRONMENT_ID=<env-id>
   F="-p bp-v1-20261120 -f docker-compose.yml -f docker-compose.staging.yml -f docker-compose.release-local.yml"
   BFF_RECOVERY_LINK_SECONDS was missing from docker-compose.release-local.yml (untracked). The rebuild added "1800". Repeat if absent.

4. Rebuild and recreate the backend only (do not touch other services):
   cd deploy/selfhost && docker compose $F up -d --build backend
   Duration: the backend image build; not recorded in the evidence (expect several minutes).

5. Health:
   curl -s -o /dev/null -w "%{http_code}\n" --cacert staging/certs/ca.pem https://bp-staging.localhost:18443/api/v1/health   (expect 200)

6. Seed (fresh stack only; this is what the grade and operator groups need):
   seed.sh, then E2E_SIGN_SYNTHETIC_ASSESSMENT_POLICY=true node seed/e2e-principals.mjs (from deploy/selfhost). The rebuild did not reseed: seed.sh rotates every password and e2e-principals.mjs refuses a non-fresh stack. A rebuild that must record grades and operator therefore needs a fresh stack. Duration: not recorded.
   Evidence: deploy/selfhost/e2e-fixtures.local.env (key names only; never print values).

7. Check the fixture key names against apps/portal/e2e/list-a-fixtures.ts. Every key in LIST_A_FIXTURE_KEYS must appear, or the group reports NOT VERIFIED.

8. Record, one spec per invocation, 240 s apart, in this order. Each writes a run log, an artifacts directory and a build log under ~/Projects/BrightPath-runtime/evidence/listA-20261123/ (run-<HHMMSS>.log, artifacts-<HHMMSS>/, build-<HHMMSS>.log):
   PORTAL_BUILD_MODE=test COMPOSE_PROJECT_NAME=bp-v1-20261120 bash "$HOME/Library/Application Support/BrightPath/tools/workers/run-listA-dev-v2.sh" e2e/<spec>
   Before the run: BP_PORTAL_CLONE=<this clone> so the portal built is dev, and add VITE_COMMS_VERSIONS_ENABLED=true to the build line (F5).
   Specs (21 invocations): list-a-session, list-a-recovery-acceptance, list-a-finance, list-a-grades, list-a-attendance, list-a-learners, list-a-identity, list-a-operator, list-a-platform, list-a-statement, full-admissions-academics, full-commercial-platform, full-communication, full-hr, full-lms, full-school-ops-a, full-school-ops-b, full-tertiary-tvet, ux-accessibility-critical-journeys, ux-deployed-journey-synthetics, list-p3-guardian.
   Duration: 21 × 240 s sleep = about 84 min, plus run time. The 2026-11-29 job took 07:21 to 11:06 (3 h 45 m) for 20 invocations.

9. Write the readiness summary (REBUILD-<date>.md) with counts per spec and the failure list, as the previous file did.

Stop rules: do not stop, reset or rebuild the stack from a job that does not own it. Do not run pnpm install (no lockfile change). The supabase lock /private/tmp/bp-supabase-stack.lock is needed only for supabase start or db reset; this procedure uses docker compose and psql only.

## 5. Roadmap item to journey groups

| Roadmap item | Journey groups that must pass | Status on 2026-11-29 |
| --- | --- | --- |
| P1 "~39 remaining list-A operations proven by journeys" | list-a-session, list-a-recovery-acceptance, list-a-finance, list-a-grades, list-a-attendance, list-a-learners, list-a-identity, list-a-operator, list-a-platform, list-a-statement | grades and operator did not run (keys); attendance 2 failing (F1, F2, F2 fixed) |
| P1 "Fixes found by the five-role journeys" | full-admissions-academics, full-commercial-platform, full-communication, full-school-ops-b, full-tertiary-tvet, ux-accessibility-critical-journeys, ux-deployed-journey-synthetics, list-a-attendance (F1, F2) | 17 open failures (section 1) |
| P1 recovery / invitation / TOTP | list-a-recovery-acceptance, list-a-identity, list-a-session, list-a-learners (list-a-people tests) | recovery 2 passed 1 skip; identity 3 passed; invitation rows BLOCKED on matrix (see section 6) |
| P3 guardian / student / payer journeys | list-p3-guardian (never run) | not run |
| P7 "All roles' journeys recorded end to end" | every full-* group above, list-p3-guardian, and a portal journey for owner and support | full-* groups: 17 open failures; owner and support have no portal journey |

The "~39" in the P1 roadmap item does not match the matrix. The matrix gives 34 not-proven, unblocked rows plus 18 BLOCKED, 52 in total outside COVERED. The count needs one source.

## 6. Conflicts and open questions

- Matrix versus 2026-11-29 run. Rows the matrix says BLOCKED or NONE or PORTAL-GAP, where a same-named test passed in the run:
  - Finance rows 36-40, 42, 47-49 (matrix BLOCKED, G-FIN): list-a-finance and list-a-finance-reports passed 13 tests including BP-FEE-POLICY-PUBLISH-001 and BP-PAYMENT-REVERSAL-001. Some passes may be refusal assertions. Read each test's assertion.
  - Invitations rows 10, 12 (BLOCKED, G-ID): list-a-people.ts:115 (issue) and :123 (revoke) passed.
  - Platform rows 2 (restrict, BLOCKED unconditional): list-a-platform.spec.ts:165 passed.
  - Row 50 (single learner onboarding, NONE, "no journey"): list-a-people.ts:143 passed.
  - Row 29 (PORTAL-GAP): list-a-assessment.ts:172 passed.
  - Row 43 (PORTAL-GAP, "every projection answers 404"): F2 shows /reports/:projection answered 200.
  - Rows 15, 18, 19, 20 (NONE): list-a-academic.ts:123, :180, :207 and list-a-assessment.ts:108 passed.
  - Row 6 (NONE): a test titled BP-IDENTITY-RECOVERY-001 in list-a-recovery-acceptance.spec.ts passed.
  - Several passes are NOT_PROVEN refusal tests (e.g. list-a-academic.ts:160, :170; list-a-platform.spec.ts:143, :235). They do not prove the operation.
- The matrix must be reconciled with source and the run before any row moves. No row was changed here.
- Owner decisions open: F3/F8-F19 (staging is report-only; choose the assertion); E2E_OPS_SIGNAL_JOURNEY content; owner and support portal journeys.
- Fixes F2, F4, F20-F24 are merged to dev but not re-run.
- F1 backend cause unresolved.
- Fixture state (grade and grantee keys) is inferred from code; not queried. A read-only query is the next step if the owner wants it confirmed.
