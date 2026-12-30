# PROPOSED: awaiting CTO review

# R2 response-control evidence (register line 793, BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001)

Status: PROPOSED: awaiting CTO review. Verdict: PARTIAL pending review. This file is engineering evidence only. It does not decide D1 (AC-006), D2 (AC-008) or D3 (AC-009), does not sign the register, and does not record an applicability decision.

Branch: feature/r2-response-control-evidence-20261202 (from dev 8a802896ea). Commits: 3ac3dabea1 (prior worker: refusal focus fix, a11y test, backend specs), 5c16f796a5 (AC-001/002/009 tests; locale assertion fix), a89ac887b9 (AC-005/006 absence tests), this evidence commit.

Every result line below was produced by a command run in this session. Portal runs: `cd apps/portal && npx vitest run --maxWorkers=3 <file>`. Backend runs: `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns <file>`.

## Evidence table

AC | test file and title | result line | what it proves | what stays NOT_PROVEN

AC-001 | backend/src/auth/r2-response-control-http.spec.ts: "BP-GLOBAL-AC-001 password length boundary %s reaches the provider unchanged" (lengths 1 and 1024); "BP-GLOBAL-AC-001 %s exposes only the permitted success payload (logout is empty)" | Tests:       24 passed, 24 total | Boundary-length passwords reach the provider unchanged; success payload keys are exactly csrfToken and subjectReference; logout returns 204 with an empty body | Empty and boundary outcomes of the full artifact set named at docs/product/PRODUCT_SPEC.md:714; the baseline spec backend/src/release-authority/adr007-preprincipal-baseline-three.spec.ts was not run here

AC-002 | backend/src/auth/r2-response-control-http.spec.ts: "BP-GLOBAL-AC-002 rejects invalid/oversized/hostile login without provider effect: %j" (six bodies: empty, empty password, 1025-character password, array email, SQL-like email, smuggled tenantId); "BP-GLOBAL-AC-002 %s refuses malformed cookie before any provider or storage effect" (refresh, logout) | Tests:       24 passed, 24 total | Each hostile login is refused 400 with no provider call, no Set-Cookie, and no password or account id in the body. Refresh and logout with a malformed cookie are refused 403 with no query, no provider call and no Set-Cookie | Refresh and logout bodies for oversized or unsupported input (those routes take no body; not exercised); no fuzzing; no partial-effect proof beyond the provider and storage mocks used here

AC-003 | backend/src/auth/r2-response-control-http.spec.ts: "BP-GLOBAL-AC-003 provider refuses unknown, wrong-password and locked-account without token/session disclosure" | Tests:       24 passed, 24 total | Unknown, wrong-password and locked-account get the same 401 body, no cookie, and none of password, refresh secret, account id, email or provider error code in the body | Cross-tenant, cross-school, cross-role, cross-relationship and direct-object-reference attacks on the pre-principal login (login takes no tenant or school input; those attacks are stage-two and resource-level and are not run here); RLS and Prisma predicate proofs; the owner's decision on question 8

AC-003 | backend/src/auth/bff-session-lifecycle.timing.spec.ts: "BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 BP-GLOBAL-AC-003 unknown, wrong-password and provider-locked accounts share the refusal floor and body" | Tests:       6 passed, 6 total | The three refusal classes share one timing floor and one body | Timing under real network or load; the floor value is a configured constant, not a measured distribution

AC-003 | backend/src/auth/adr007-preprincipal-account-oracle.spec.ts (7 tests, including "an unknown address makes exactly the provider call a known one makes" and "same scopes, limits and windows") | Tests:       7 passed, 7 total | Known, unknown and ambiguous addresses get the identical answer; login budgets are charged identically | Same as above

AC-003 | backend/src/auth/adr007-preprincipal-effect-cardinality.spec.ts: "BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 BP-GLOBAL-AC-003 tenant A handle cannot refresh into tenant B" | Tests:       12 passed, 12 total | A refresh handle of tenant A whose provider token now reports a foreign tenant is refused as Unauthorized; no REFRESHED event is written and the session is not ACTIVE | Refresh is the only operation with a tenant check in this test; login's absence of tenant input is an explicit-absence argument (AC-006 row), not a run attack

AC-004 | backend/src/auth/adr007-preprincipal-effect-cardinality.spec.ts: "BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 sign-in replay: a consumed login attempt cannot create a second session"; "... refresh replay: the superseded handle is refused and writes no second effect"; "... refresh, concurrent: two identical refreshes of one handle yield one rotation; the loser is refused with no effect"; "... logout, concurrent: two identical logouts write one REVOKED event; both calls return"; "... sign-in, current behaviour: two concurrent identical sign-ins each create a session (no login idempotency; NOT a single-effect guarantee)"; "... expired login attempt is refused before any session effect" | Tests:       12 passed, 12 total | Replay and concurrent refresh and logout write one effect each; the concurrent sign-in behaviour is recorded as current behaviour, not as a guarantee | Single effect for sign-in (owner section 16 of docs/evidence/profile-r2-owed-before-signature-20261202.md); the declared NONE, ZERO_OR_ONE or bounded effect graph per catalogue node (answer 9 allocation, owner); the model is an in-process model of the bff_* functions, not PostgreSQL (its header says so); lost acknowledgement against a real database

AC-005 | apps/portal/src/pages/auth/r2-response-control-absence.test.ts: "BP-GLOBAL-AC-005 offline sign-in ends offline and writes no local intent" | Tests  4 passed (4) | With the network down, sign-in returns reason offline after one request, and nothing is written to localStorage or sessionStorage | Device loss; service-worker or native Drift stores (outside this portal control); the online_only status of the control is stated by the spec, not decided here

AC-005 | apps/portal/src/pages/auth/r2-response-control-absence.test.ts: "BP-GLOBAL-AC-005 a lost refresh response is never replayed and is not a success" | Tests  4 passed (4) | A 502 on refresh is sent exactly once and is not reported as refreshed | Server-side rotation state after a lost response (the store test below covers it at the model level)

AC-005 | backend/src/auth/adr007-preprincipal-effect-cardinality.spec.ts: "BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 BP-GLOBAL-AC-005 lost refresh response survives store reconstruction; old handle stays refused" | Tests:       12 passed, 12 total | After a rotation, a store rebuilt from the same database still loads the rotated handle; the old handle is refused | The model is not PostgreSQL; crash timing between commit and response

AC-005 | apps/portal/src/pages/auth/r2-response-control-a11y.test.tsx: "BP-GLOBAL-AC-005 offline two-step visibly refuses without sending a challenge" | Tests  3 passed (3) | Offline two-step shows the offline message, disables Verify, and sends no challenge | Recovery path after reconnecting

AC-006 | apps/portal/src/pages/auth/r2-response-control-absence.test.ts: "BP-GLOBAL-AC-006 a stage-one answer with date or money fields surfaces none of them"; "BP-GLOBAL-AC-006 a refused sign-in result has only the ok and reason fields" | Tests  4 passed (4) | Injected expiresAt, amount and currency values from a stage-one answer appear nowhere in the client result or state; a refused result has exactly the keys ok and reason | Whether the server would ever send such fields (the server side is the next row); HTTP Date and Set-Cookie expiry headers, which the http spec states are not covered; D1 (owner); the N/A receipt the owner would need (PRODUCT_SPEC.md:759)

AC-006 | backend/src/auth/r2-response-control-http.spec.ts: "BP-GLOBAL-AC-006 %s success has no date, money or formatted field" (login, refresh, logout) | Tests:       24 passed, 24 total | The server's login, refresh and logout success bodies contain exactly csrfToken and subjectReference (or nothing for logout) | As above (headers not covered)

AC-007 | backend/src/auth/adr007-preprincipal-503-log-tokens.spec.ts: "every cause of a pre-principal 503 writes its own log token and no secret" (24 tests) | Tests:       24 passed, 24 total | Every 503 cause writes its own log token without a secret | Success-path telemetry redaction at other levels; encryption; retention and deletion under the approved data-class policy; recovery

AC-007 | backend/src/auth/r2-response-control-http.spec.ts: "BP-GLOBAL-AC-007 %s success writes no warning telemetry or sensitive body" (login, refresh, logout) | Tests:       24 passed, 24 total | Success writes no Logger.warn and the body carries no password, refresh secret, account id or email | Info-level telemetry; redaction in production sinks

AC-007 | backend/src/auth/adr007-preprincipal-openapi-schema.spec.ts: "no schema reachable from the three carries tenant, school, role, flag or raw account id properties" | Tests:       4 passed, 4 total | The three operations' schemas carry no tenant, school, role, flag or raw account id property | Same as above

AC-008 | apps/portal/src/pages/auth/r2-response-control-a11y.test.tsx: "BP-GLOBAL-AC-008 sign-in controls are named; refusal is textual, announced and focused" | Tests  3 passed (3) | Email, password (type password), show-password, Forgot password and activate controls have accessible names; axe reports no violations before and after a refusal; the refusal is role=alert, has text, and receives focus; the typed email is kept | WCAG 2.2 AA in full: axe in jsdom covers only automatable rules, and contrast is not measured in jsdom; real screen readers; 200 percent scaling; reduced motion; keyboard-only run; native and RTL (not in portal scope); D2 (owner)

AC-008 | apps/portal/src/pages/auth/r2-response-control-a11y.test.tsx: "BP-GLOBAL-AC-008 two-step controls are named; refusal is announced and focuses the code field" | Tests  3 passed (3) | Two-step heading, code field, Verify (disabled while empty), cancel; refusal is assertive alert text, the code field is aria-invalid and receives focus; axe clean | As above

AC-009 | apps/portal/src/pages/auth/r2-response-control-locale.test.ts: "BP-GLOBAL-AC-009 en-KE consumes opaque success and refusal without locale fields" (and en-NG, en-ZA) | Tests  3 passed (3) | The client consumes the opaque two-key answer and a 401 refusal under three locale settings; it leaves no authenticated state and no CSRF proof after a refusal | Enabled first-school locales: the three values are synthetic candidates (the profile names English UI only); currency, number, name, address, phone, timezone, script and curriculum fixtures; the spy sets navigator.language but the client does not read it, so this is a shape check, not a locale-dependence check

AC-009 | backend/src/auth/r2-response-control-http.spec.ts: "BP-GLOBAL-AC-009 %s Accept-Language adds no locale-dependent success fields" (en-KE, en-NG, en-ZA) | Tests:       24 passed, 24 total | The server's login success keys are unchanged under three Accept-Language values | As above; D3 (owner)

AC-010 | backend/src/release-authority/r2-response-control-proof.spec.ts: "BP-GLOBAL-AC-010 old artifact evidence refuses a changed artifact; the original set remains verifiable" | Tests:       6 passed, 6 total | Evidence bound to an artifact digest is refused for a changed artifact and still verifies for the original | Mixed-version coexistence, rollback or forward recovery, backup and restore, feature-disable rehearsal against the actual topology: NOT_PROVEN (needs the staged topology; not run here)

AC-010 | backend/src/release-authority/adr007-preprincipal-evidence-digest-binding.spec.ts: "refuses a self-consistent proof produced for another artifact" | Tests:       2 passed, 2 total | Response evidence is bound to one artifact digest | As above

AC-011 | backend/src/auth/adr007-preprincipal-503-log-tokens.spec.ts | Tests:       24 passed, 24 total | Failure signals write a log token and no secret | Owner, threshold and runbook per signal (PRODUCT_SPEC.md:806); production dashboards for latency, saturation, queue age and authorization denials: NOT_PROVEN

AC-012 | backend/src/release-authority/r2-response-control-proof.spec.ts: "BP-GLOBAL-AC-012 refuses a proof missing the controlling observation %s" (four cases) | Tests:       6 passed, 6 total | Each checker refuses a proof missing a controlling observation | Production-mode build and content-addressed exact artifact for this control: NOT_PROVEN

AC-012 | Mutation M3 (checker): backend/src/release-authority/pre-principal-response-evidence.helper.ts changed to return true when a contract is present; run of r2-response-control-proof.spec.ts | Tests:       6 failed, 6 total (expected failing run; restored and verified) | The release-authority checker's tests can fail on a defective checker | Mutations of the production-mode build; mutation runs for the other portal and backend controlling checks (not done here)

AC-013 | backend/src/release-authority/r2-response-control-proof.spec.ts: "BP-GLOBAL-AC-013 each of the three operations requires its own control-specific acceptance binding" | Tests:       6 passed, 6 total | Each of the three operations needs its own binding; removing one fails the proof | The explicit applicability entry for every global criterion and proposed profile is a register and receipt matter for the owner and CTO; no spec can prove it. BP-RECON-001 review remains open (docs/evidence/profile-r2-owed-before-signature-20261202.md:84)

## Mutation proofs

M1 (refusal focus, product group): Auth.tsx and MfaChallengeForm.tsx reverted together to 8a802896ea, a11y test run. Expected failing run. Result: "Tests  2 failed | 1 passed (3)". Failing: "BP-GLOBAL-AC-008 sign-in controls are named; refusal is textual, announced and focused" and "BP-GLOBAL-AC-008 two-step controls are named; refusal is announced and focuses the code field", both with "Expected element with focus:". Restored from HEAD; restored run "Tests  3 passed (3)". The two files were reverted together, not separately.

M2 (absence group): apps/portal/src/lib/web-session/bff-session-client.ts with a localStorage write on the offline path. Result: "Tests  1 failed | 3 passed (4)" with "AssertionError: expected 1 to be +0". Restored from HEAD.

M3 (AC-012 checker): see the AC-012 row. Restored from HEAD and git status was clean.

## Draft cell changes (13 line-793 drafts)

Cell | draft strength | now
AC-001 | PARTIAL | PARTIAL (boundary and empty payload added)
AC-002 | NONE | PARTIAL (hostile login and malformed cookie proven)
AC-003 | PARTIAL | PARTIAL (no new run; cross-check unchanged)
AC-004 | PARTIAL | PARTIAL (no new test; existing 12 pass)
AC-005 | NONE | PARTIAL (offline absence, no replay, store reconstruction)
AC-006 | NONE | PARTIAL (explicit absence; D1 still owner)
AC-007 | PARTIAL | PARTIAL (no change)
AC-008 | NONE | PARTIAL (axe and semantics on both screens; D2 still owner)
AC-009 | NONE | PARTIAL (three synthetic locales both sides; D3 still owner)
AC-010 | NONE | NONE for rehearsal; artifact binding proven
AC-011 | PARTIAL | PARTIAL (no change)
AC-012 | PARTIAL | PARTIAL (mutation proof for the checker and screens)
AC-013 | NONE | NONE (applicability is a register and receipt matter)

## Other checks (this session)

Backend typecheck: `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit` exited 0 after `npx prisma generate` (the clone had no generated Prisma client; before generation the same command reported 62 errors in finance, university and enrolment modules, none in auth).
Portal typecheck ratchet: `bash scripts/portal-typecheck-ratchet.sh | tail -1` printed "PASS".
Mount scope: `node scripts/check-backend-jest-mount-scope.mjs | tail -1` printed "PASS: 6635 backend jest specs read only inside backend/ (INV-VERIFY-097)".
Orphans: `node scripts/check-portal-orphan-tests.mjs apps/portal/src` printed "PASS: 3260 portal test files — 0 orphans".
Secrets: `gitleaks git --redact --log-opts "origin/dev..HEAD"` printed "no leaks found" (3 commits scanned).
Lint and format on changed files: prettier --check on the locale and absence tests "All matched files use Prettier code style!"; eslint --max-warnings=0 exit 0 on the three portal test files and the http spec.

## Open items

Owner decisions D1, D2, D3 and the register signature are not made here. The AC-013 applicability entries are not made here. Sign-in single-effect (answer 9, section 16) is unchanged.
