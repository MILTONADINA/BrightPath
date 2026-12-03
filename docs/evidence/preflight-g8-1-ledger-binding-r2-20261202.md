# G8.1 ledger binding, round 2 — 2026-12-02

Branch: feature/pf-g8-1-ledger-binding-20261202, head at start 830ec4ffa0.
Predecessor evidence: docs/evidence/preflight-g8-1-ledger-binding-20261202.md.
Scope: students-F2 (CTO ruling 1) and the nine skip-ratchet entries (CTO ruling 2).

## Step 1 — students-F2 (transcript history shape)

Verdict: stays BINDING. The owning spec is silent on the served shape, so no
endpoint shape was invented (CTO rule: "leave the entry BINDING and write the
proposed clause text with the exact open point").

### What the spec defines

- docs/product/PRODUCT_SPEC.md:1704 (BP-TRANSCRIPT-001): "GPA, standing,
  transcript, correction and appeal | Versioned grading authority and immutable
  issuance/provenance".
- features/feature-90-transcript-gpa.md (status Draft) defines content-addressed
  GPA projections computed from a frozen set of published results and a rule
  version (US-90.5), and rejects any default scale or rounding rule (US-90.1
  and the LB-07-ACADEMIC reference: "no scale, weight, rounding rule, pass mark
  ever invented").
- features/feature-22-learner-membership.md:252 lists
  `GET /students/:id/transcript-history` with its roles only. It names no
  response shape.
- No spec row defines served term records (year, term, meanGrade, meanPoints,
  outOf, position, subjects[]). Grep for "transcript-history", "transcript
  history" and "term record" in docs/product/PRODUCT_SPEC.md and features/*.md
  finds only the route row above.

### What runs today

- backend/src/students/students-transcript.service.ts:getHistory selects one
  grades row per item: id, marks_obtained, max_marks, letter_grade, points,
  term_id, subjects (single object: id, name, code), terms (id, name). It
  returns a page of these rows, with no year, no term grouping, no mean and no
  position.
- apps/portal/src/components/students/StudentTranscript.tsx expects
  ITranscriptRecord with year, term, subjects[], meanGrade, meanPoints, outOf
  and position, and calls record.subjects.map.

Mean and position cannot be computed by the backend either: they need a
versioned grading rule, and the spec says no tenant has one by default. So
serving them would invent a rule, and computing them in the client would
violate CLAUDE.md rules 3 and 10.

### Open point (owner decision required)

Which contract is authoritative for the transcript-history page?
(a) The backend serves grouped term records (year, term, mean, position,
subjects) computed under a named, configured grading rule version, with
the rule missing reported as "not configured" (feature-90 US-90.1/US-90.5).
(b) The backend serves per-item grade rows (as today) and the client groups
them. This is a client computation of academic values, so it needs an
explicit exception to CLAUDE.md rules 3 and 10.
(c) The page is withdrawn until feature-90 D2 defines the record shape.

### Proposed clause text (not added to PLATFORM_INVARIANTS_SPEC; for owner review)

"Transcript history is served by the backend as versioned term records under
the institution's active grading rule version. Each record carries year, term
label, mean (a decimal string), position, and subjects with decimal-string
scores. Requests are tenant- and school-scoped and paginated (at most 100 per
page). With no active rule version the response reports rule absent and no mean
or position. Clients render the served records and compute no academic value."

The clause is a proposal. It takes effect only after owner approval of option
(a) above.

### Evidence (run in this session)

- python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root . | tail -1
  -> PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)
- node scripts/check-masterpiece-lifecycle.mjs | tail -1
  -> PASS: masterpiece lifecycle contract brightpath-masterpiece-lifecycle-v2 sha256=88a1ea72f1726b305cba07ff84e76aa312b987ab938259973d55a384ef62f5f9
- Repro re-run on HEAD (copied to apps/portal/src/tests/zz-tmp-students-f2-repro.test.tsx, removed after; not committed):
  cd apps/portal && npx vitest run src/tests/zz-tmp-students-f2-repro.test.tsx --maxWorkers=3
  -> "      Tests  1 failed (1)"
  -> "TypeError: record.subjects.map is not a function"
  The defect still reproduces on HEAD.

### NOT_PROVEN (students-F2)

- The owner has not chosen option (a), (b) or (c). No code fix is made.
- Live behaviour against a deployed backend.

## Step 2 — the nine skip-ratchet entries

Verdict: all nine stay BINDING. None was un-skipped, so the skip ratchet count is
unchanged and nothing was lowered. Each skip needs a live external system that
this job may not start or run, so no local substitute could prove the same
behaviour. Per the CTO rule, each dependency is named below.

Ratchet state (not changed):
- node scripts/check-skip-ratchet.mjs | tail -1 -> PASS (run in step 1)

Entry | Skipped test(s) | Named dependency (from state.json artifact text)
--- | --- | ---
academic-S1 | apps/portal/e2e/academic.spec.ts:14,43 | Playwright E2E with teacher/admin credentials on the CTO staging stack. Playwright is not permitted in this job.
attendance-S1 | apps/portal/e2e/attendance.spec.ts:13,36; ux-attendance-lowend-usability.spec.ts:80,144,145 | E2E credentials plus seeded E2E_ATTENDANCE_CLASS_ID; staging stack.
auth-S1 | apps/portal/e2e/auth.spec.ts:127; auth-mfa-totp.spec.ts:72; session-expiry.spec.ts:37; list-a-recovery-acceptance.spec.ts:218 | E2E default/admin credentials and an invitee; staging stack.
users-S1 | apps/portal/e2e/dashboard.spec.ts:5; multi-role-dashboard.spec.ts:91,98,105,112,119; notifications.spec.ts:13; communications.spec.ts:14,26 | E2E role credentials for five principals; staging stack.
students-S1 | apps/portal/e2e/student-enrollment.spec.ts:30,79,80 | Admin credentials plus E2E_BACKEND_URL; staging stack.
finance-S1 | apps/portal/e2e/fee-payment-flow.spec.ts:79,99 | A finance session and E2E_REQUIRE_API=true; staging stack.
audit-S1 | apps/portal/e2e/security.spec.ts:406,525; offline.spec.ts:54; ux-*.spec.ts (see state.json) | A deployed target, service worker, dev-server harness or UX_RELEASE_EVIDENCE_FILE; staging stack.
audit-S2 | apps/flutter/integration_test/native_target_artifact_matrix_test.dart:55,63; native_transport_trust_test.dart:50 | The device-lab --dart-define inputs (lab root-signal and channel values); device lab only. Verified in this session: the skip is `skip: _labRootSignal.isEmpty` at line 55 and `skip: _labChannel.isEmpty` at line 63, tagged `// skip-ledger: audit-S2`.
audit-S3 | deploy/selfhost/tests/backup-restore.test.mjs:119,127 | A running self-host database container (docker compose ps -q db). The test runs pg_dump and pg_restore inside that container, so a PGlite replacement would prove a different thing. Verified in this session: node --test deploy/selfhost/tests/backup-restore.test.mjs -> "ℹ skipped 1" with reason "no self-host database container is running (docker compose ps -q db is empty in .../deploy/selfhost)".

Each of these needs an external system (staging, device lab or a running
container) that is not available here, so none can be proven locally. They stay
BINDING with the named dependency above.

### Evidence (run in this session)

- python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root . | tail -1
  -> PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)
- node scripts/check-masterpiece-lifecycle.mjs | tail -1
  -> PASS: masterpiece lifecycle contract brightpath-masterpiece-lifecycle-v2 sha256=88a1ea72f1726b305cba07ff84e76aa312b987ab938259973d55a384ef62f5f9
- node scripts/check-backend-jest-mount-scope.mjs | tail -1
  -> PASS: 6640 backend jest specs read only inside backend/ (INV-VERIFY-097)
- node scripts/check-portal-orphan-tests.mjs apps/portal/src | tail -3
  -> PASS: 612 Flutter test files — 0 orphans (also "PASS: 6716 backend suites — 0 orphans" and "PASS: 10 marketing suites — 0 orphans")
- node --test scripts/r122-verification-wiring.test.mjs 2>&1 | grep -E "^ℹ (pass|fail)"
  -> "ℹ pass 48" / "ℹ fail 0"
- gitleaks git --redact --log-opts "origin/dev..HEAD" 2>&1 | grep "leaks found"
  -> "7:46PM INF no leaks found"

## Not proven

- Owner decision on students-F2 (options a, b, c above) and the proposed clause.
- All nine skip entries: each needs an external system listed above.
- No un-skip, no ratchet change, no code change, no openapi.json or SDK change.
