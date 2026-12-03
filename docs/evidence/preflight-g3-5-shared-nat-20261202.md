# PREFLIGHT G3.5 — shared-NAT safety of anonymous ceremony budgets

Date: 2026-12-02. Branch: feature/pf-g3-5-shared-nat-20261202 (from dev 3807509eab).
Row record: docs/evidence/preflight-v1-rows-20261130.json, id G3.5 (verdict PARTIAL, commit 62479e1f99).

Result: G3.5 remains PARTIAL. One defect is fixed (anonymous ceremony sources were keyed on raw IP, so an IPv6 /64 gave a fresh budget per address). Two shared-NAT conditions are measured and left open, because fixing them means changing a per-address ceiling or the pre-gate key model, which is a security/product decision outside this task.

## Commits

- 6917a85738 test(G3.5): failing tests first (4 red, 1 green)
- 0b5b2cd0d3 fix(G3.5): clientAddressKey + three call sites; adds INV-SEC-092 (reserved via reserve-inv.py)
- a5b548851f style(G3.5): prettier on the new spec (no test change)

## Keying per anonymous route (read from code)

| Route / guard | Budget keys | Before this change | After |
|---|---|---|---|
| Generic tier, AppThrottlerGuard (anonymous) | stock tracker, normalizeIp /64 | normalised (already) | unchanged; app-throttler-shared-nat.spec green |
| Password sign-in, PasswordLoginBudgetGuard | identifier, source address, global | source = raw req.ip | source = /64-normalised |
| Login/ceremony classes, LoginBudgetGuard | identifier, address, global (address report-only until LB-34) | address = raw req.ip | address = /64-normalised |
| Recovery request/complete/setup, RecoveryController | mailbox or token, source, global | source = raw req.ip | source = /64-normalised (no direct test; see NOT_PROVEN) |
| Email verification generate/resend/verify, AuthVerificationController | stock tracker per address, short tier 3/60 s (verify 10/60 s) | address only | OPEN (see below) |
| Release pre-gate, ReleasePreGateThrottlerGuard | normalised address only, runs before any principal exists | address only (normalised /64) | OPEN (see below) |

Invitation acceptance: not examined in this session. NOT_PROVEN.

## Commands and result lines (this session)

1. Pre-fix red run (expected failure):
   cmd: cd backend && npx jest --runInBand --verbose --testPathPatterns 'G3.5.shared-nat-ceremony-sources'
   line: Tests:       4 failed, 1 passed, 5 total
   (failing: /64 password source; IPv4-mapped password source; different /64; login address key. Passing: one identifier from six addresses stays bounded.)

2. Post-fix green run:
   cmd: cd backend && npx jest --runInBand --verbose --testPathPatterns 'G3.5.shared-nat-ceremony-sources|recovery.controller.spec|login-budget'
   lines: Test Suites: 5 passed, 5 total / Tests:       27 passed, 27 total

3. Mutation (clientAddressKey returns the raw address), same pattern as run 1:
   cmd: sed -i.bak 's/return normalizeIp(address);/return address;/' src/common/guards/client-address-key.helper.ts; npx jest ...G3.5.shared-nat-ceremony-sources
   line: Tests:       4 failed, 1 passed, 5 total
   Helper restored from scratch copy (grep count of normalizeIp(address) = 1).

4. Focused regression (release pre-gate, INV-SEC-080 login ceiling, FR-012 budgets, recovery controller, app throttler):
   cmd: cd backend && npx jest --runInBand --verbose --testPathPatterns 'G3\.5\.shared-nat-ceremony-sources|release-pregate-(shared-nat|throttler)|inv-sec-080-login-address|fr-012-durable-abuse-budgets|recovery\.controller\.spec|app-throttler-shared-nat'
   lines: Test Suites: 8 passed, 8 total / Tests:       33 passed, 33 total
   (An earlier broader pattern was stopped after 18 minutes because it matched far more suites than intended; no result from it is relied on.)

5. Lint on changed files:
   cmd: cd backend && npx eslint --max-warnings=0 <5 changed files>
   line: eslint exit 0

6. Format on changed files:
   cmd: npx prettier --check <5 changed files>
   line: All matched files use Prettier code style!

7. Build type check:
   cmd: cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit (background)
   line: TSC_DONE exit 0

8. Spec type check (build config excludes specs, so a scratch tsconfig included the new spec and recovery.controller.spec):
   cmd: npx tsc -p <scratch tsconfig>
   line: spec tsc exit 0

9. Root gates:
   cmd: node scripts/check-backend-jest-mount-scope.mjs | tail -1
   line: PASS: 6634 backend jest specs read only inside backend/ (INV-VERIFY-097)
   cmd: node scripts/check-portal-orphan-tests.mjs apps/portal/src | tail -3
   line: PASS: 6710 backend suites — 0 orphans
   cmd: node --test scripts/r122-verification-wiring.test.mjs 2>&1 | grep -E "^ℹ (pass|fail)"
   lines: ℹ pass 48 / ℹ fail 0
   cmd: gitleaks git --redact --log-opts "origin/dev..HEAD" 2>&1 | grep "leaks found"
   line: 6:57PM INF no leaks found

10. Probe (temporary spec, not committed, deleted after the run):
    cmd: npx jest --runInBand --verbose --testPathPatterns 'g35-probe-tmp'
    lines: PROBE_P1 A:allow A:allow A:allow A:deny B:deny
           PROBE_P2 admitted=60 refused=140 sourceLimit=60

## Measured shared-NAT behaviour (OPEN, not changed)

- Release pre-gate (P1): with RELEASE_PREGATE_LIMIT=3, one client exhausting the budget makes the next client on the same address refused (B:deny). Keying the pre-gate on anything other than the address needs a principal, and the pre-gate runs before BFF intake. Changing it is a design decision (INV-AUTHZ-043). Not fixed.
- Password sign-in per-address ceiling (P2): 200 distinct accounts, one attempt each, from one address: 60 admitted, 140 refused at the source ceiling (60/60 s, planning value; LB-34 pending). The per-identifier budget does not refuse them, so the refusals come from the per-address ceiling. Lowering or re-keying that ceiling is a security/product decision, and the task forbids weakening it. Not fixed.
- Verification routes: src/auth/auth-verification.controller.ts:44 `@Throttle({ short: { limit: 3, ttl: 60000 } })` (generate), :54 (resend) and :64 (verify, 10/60 s). They are keyed on the stock tracker address, so a school NAT shares 3 generate calls a minute. Re-keying them on the email identifier would relax the per-address bound. The fix needs a new per-identifier tier, which changes the global tier list. Not fixed.

## NOT_PROVEN

- Concurrent real PostgreSQL run (row to_close item "run the stores on concurrent real PostgreSQL"): not run. No supabase stack command was run, so no lock was taken. The budget stores were exercised only through the in-memory fixture (sharedBudgetTable).
- Recovery source call site (RecoveryController context): no direct test; covered only by the shared helper and the unchanged IPv4 expectation in recovery.controller.spec.
- Invitation acceptance route: not examined.
- The LoginBudgetGuard address axis is report-only (AUTH_BUDGET_ADDRESS_MEASUREMENT_ID unset), so its /64 key is proven at the key level only, not as a refusal.
- Full backend and portal suites, Playwright, Flutter: not run (load rule). The canonical backend verification runner was not run.
- openapi.json and SDKs: not regenerated (no controller or DTO changed). Pinned counts: none moved.

## Files changed

- backend/src/common/guards/client-address-key.helper.ts (new)
- backend/src/auth-ceremonies/password-login-budget.guard.ts
- backend/src/common/session-custody/login-budget-guard.helper.ts
- backend/src/auth-ceremonies/recovery.controller.ts
- backend/src/auth-ceremonies/G3.5.shared-nat-ceremony-sources.spec.ts (new)
- docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md (INV-SEC-092)
- docs/evidence/preflight-g3-5-shared-nat-20261202.md (this file)

## Open decisions for the owner

1. Pre-gate shared-NAT denial: accept the address-level flood bound for a school NAT, or define a pre-auth key that a single client cannot use to deny others.
2. Per-address login ceiling (60/60 s planning) against a morning rush of staff from one NAT: confirm via LB-34 measurement, or change the design. Either way it needs a recorded decision.
3. Verification routes: add a per-identifier tier (with the global tier list change reviewed) or accept per-address keying.

---

## Round 2 (2026-12-02, same branch, after the three design questions)

Row verdict after round 2: G3.5 remains PARTIAL. It is not met. The defect fixed in round 1 stays fixed; round 2 closed the recovery call-site test, the PGlite store test (interleaved, not true concurrency), the invitation route test, and one verification gap that the feature-05 route row requires (per-email issuance budget). The open items are listed at the end; the pre-gate number and the LB-34 run keep the row open.

### Commits (round 2)

- fa5fa7f0b5 test(G3.5): recovery call site keyed on the /64-normalised address
- c4f78ad03a test(G3.5): ceremony budget counter on PostgreSQL, interleaved statements
- ce7a70bf20 test(G3.5): invitation acceptance metered per verified invitee
- 8e53e83ef0 chore(G3.5): LB-34 staging run written, not run
- 7c40e4f84b fix(G3.5): per-email verification issuance budget (INV-SEC-093)

### Question 1: pre-gate throttler behind one school address (INV-AUTHZ-043)

Decision: no code change. No clause requires that one client cannot deny the pre-gate to others behind the same address. The clause requires per-client-IP keying:
- PLATFORM_INVARIANTS_SPEC INV-AUTHZ-043: "In a restricted runtime a per-client-IP budget (`ReleasePreGateThrottlerGuard`, durable throttler storage, bounds `RELEASE_PREGATE_LIMIT`/`RELEASE_PREGATE_TTL_MS` with validated documented defaults) MUST run as the first global guard".
- INV-SEC-080: "Because the pre-gate counts the address's ordinary portal and sync traffic as well, an operator sizes it at or above the login budget; below that the shared-NAT 429 returns."
The documents therefore accept the shared-NAT 429 as a consequence of sizing, not as a defect to re-key. The ceiling stays at the documented default (120 per 60 s), which satisfies the boot check against the login budget (60 per 60 s). A pre-auth identifier or token key was not added: the pre-gate is a global guard that runs before route guards and DTO validation and applies to every route, so most routes have no identifier to key on at that point.

Open number (not picked): a pre-gate ceiling sized for a school including its portal and sync traffic. No document gives it. Settled by: the LB-34 run below, executed on staging in a release-restricted runtime (RELEASE_PREGATE_LIMIT/TTL at the default), with the server's pre-gate refusals counted separately from login refusals, compared with the measured peak requests per minute from one school address.

### Question 2: per-address login ceiling against a morning rush

Decision: keep the 60 per 60 s source ceiling (AUTH_PASSWORD_LOGIN_SOURCE_LIMIT planning value). No LB-34 measurement exists in the repository: every LB-34 mention in docs/ and features/ is pending or decided-pending-evidence; none records a result. The run model and pass criteria are fixed by the owner decision D3-SESSION-NAT-BUDGETS in docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:
- "Staging load run model: 150 staff on one shared address all signing in within 10 minutes with 3 typos per hundred attempts, plus a second run with 40 percent of staff on mobile data (different addresses). Pass criteria: no legitimate login refused in the burst, and a credential-stuffing test (1,000 guesses against one account) is stopped inside the per-identifier limit."
- Reverses if: "The staging run shows legitimate refusals at the planning values (raise the per-address and global ceilings)".
The run is written as scripts/lb34-shared-nat-login-rush.mjs (--mode rush, --mode stuffing). It was NOT run. It sends fresh random passwords only (no staff credentials) and refuses to run without LB34_CONFIRM_STAGING=1 or against the production backend host. Limits of the run: it counts refusals, not successful sign-ins; it cannot attribute a 429 to the pre-gate or the login budget (read the server log for that); the 3-typos mix does not change the refusal count, since a typo also reaches the credential check.

The round-1 probe (200 accounts, one attempt each, 60 admitted / 140 refused) was an in-process count with no timing. It is outside the documented 150-in-10-minutes model and is not a pass or fail against the decision.

### Question 3: verification routes keyed per address only

Decision: identifier keying IS required for these routes, and it was missing for generate and resend. Evidence:
- features/feature-05-auth-ceremonies.md, route row: "| `POST` | `/auth/verification/generate`, `/auth/verification/resend`, `/auth/verification/verify` (exist) | BP-IDENTITY-RECOVERY-001 | verification DTOs, budgets per account and purpose | 429 generic |".
- FR-013 of the same feature: "3 issuances per account and purpose per 3600 s".
- Verify already had a durable identifier budget (backend/src/auth/auth-verification-challenge.helper.ts, spendVerificationAttempt: per challenge and per identifier). Generate had none; resend had only a 60 s cooldown per email.
- INV-SEC-082 names "the recovery, setup and verification source budgets" as address-keyed. That keeps the per-address route tier (3 per 60 s) as an outer bound.

Change: INV-SEC-093 (reserved with reserve-inv.py). generate and resend spend one unit of email-verify-issue-identifier:<email> (3 per 3600 s) before a code is minted or sent. A refusal sends nothing and mints no challenge. No throttler tier was added, so no pinned tier list changed. The 3-per-3600 s value is FR-013's ceremony value applied by analogy to signup codes; the owner should confirm it.

Discrepancy not changed: verify's identifier budget is VERIFY_MAX_ATTEMPTS=5 per VERIFY_WINDOW_SEC=600 (challenge helper), while FR-013 names "3 verifications per 900 s". Neither was raised or lowered; the owner should say which applies to signup codes.

### Remaining to_close items

- Concurrent store test on PGlite: done as INTERLEAVED statements on one PGlite connection (backend/src/auth-ceremonies/auth-abuse-budget.pglite.spec.ts). This is not true concurrency. No local Supabase stack command was run, no lock was taken, and no multi-connection PostgreSQL run exists. NOT_PROVEN.
- Invitation acceptance route: the route is authenticated (IdentityInvitationsController, class-level SupabaseGuard; the legacy onboarding/invitation/accept returns a denial, backend/src/onboarding/onboarding-invitations.controller.ts:85-98). Its shared-NAT budget is the generic AppThrottlerGuard keyed on the verified subject (backend/src/identity/identity-invitation-accept.shared-nat.spec.ts). Subject derivation and refusal without a subject are already covered by backend/src/identity/identity-controllers.cov.spec.ts. The alumni accept route (class-level SupabaseGuard, 20 per 60 s per route) was not tested here.
- Recovery call site: done (backend/src/auth-ceremonies/recovery.controller.spec.ts, IPv6 /64 and IPv4-mapped cases on request, complete and setup). Mutation-proved.

### Commands and result lines (round 2, this session)

1. cd backend && npx jest --runInBand --testPathPatterns 'recovery.controller.spec' -> "Tests:       3 passed, 3 total"
2. Mutation: RecoveryController source reverted to req.ip, same command -> "Tests:       2 failed, 1 passed, 3 total"; restored from HEAD -> "Tests:       3 passed, 3 total"
3. cd backend && npx jest --runInBand --testPathPatterns 'auth-abuse-budget.pglite' -> "Tests:       2 passed, 2 total"
4. Mutation: DO UPDATE SET count = 1 in auth-abuse-budget.service.ts -> "Received array:  [1, 1, 1, 1, 1, 1]", "Tests:       2 failed, 2 total"; restored from backup -> "Tests:       2 passed, 2 total"
5. node --test --test-reporter=tap scripts/cross-repo-contracts/auth-ceremonies--auth-abuse-budget.ddl.test.mjs -> "# pass 1" / "# fail 0"
6. cd backend && npx jest --runInBand --testPathPatterns 'identity-invitation-accept.shared-nat' -> "Tests:       2 passed, 2 total"
7. Mutation A (tracker ignores verified subject) -> "Tests:       1 failed, 1 passed, 2 total"; Mutation B (anonymous tracker uses raw req.ip) -> "Tests:       1 failed, 1 passed, 2 total"; both restored from HEAD (git status clean)
8. node --check scripts/lb34-shared-nat-login-rush.mjs; node scripts/lb34-shared-nat-login-rush.mjs --mode rush --plan -> {"plan":true,"mode":"rush","staff":150,"windowMinutes":10,...,"averagePerMinute":15}; without LB34_CONFIRM_STAGING=1 -> "lb34: set LB34_CONFIRM_STAGING=1 to confirm this targets staging" (exit 2); against the production host -> "lb34: refusing to run against a production host" (exit 2)
9. cd backend && npx jest --runInBand --testPathPatterns 'auth-verification\.issue-budget' (red, before the service change) -> "Tests:       3 failed, 3 total"; cd backend && npx jest --runInBand --testPathPatterns 'auth-verification' (after) -> "Tests:       33 passed, 33 total" with "Test Suites: 5 passed, 5 total"
10. Mutation: generate spend removed -> "Tests:       3 failed, 3 total"; Mutation: resend spend removed -> "Tests:       1 failed, 2 passed, 3 total"; restored from a backup copy (cmp equal) -> "Tests:       33 passed, 33 total"
11. npx tsc -p tsconfig.build.json --noEmit -> "TSC_BUILD_EXIT=0"; scratch tsconfig including the new and touched specs -> "TSC_SPEC_EXIT=0"
12. Focused suites, final tree: 'G3\.5\.shared-nat-ceremony-sources|recovery\.controller\.spec|auth-abuse-budget\.pglite|identity-invitation-accept\.shared-nat|app-throttler-shared-nat|inv-sec-080-login-address|release-pregate-(shared-nat|throttler)|auth-verification' -> "Test Suites: 14 passed, 14 total" / "Tests:       67 passed, 67 total"
13. eslint --max-warnings=0 on the changed TS files -> exit 0 (after formatting my own new files only); prettier --check on the changed files -> "All matched files use Prettier code style!"
14. node scripts/check-backend-jest-mount-scope.mjs | tail -1 -> "PASS: 6637 backend jest specs read only inside backend/ (INV-VERIFY-097)"
15. node scripts/check-portal-orphan-tests.mjs apps/portal/src | tail -3 -> "PASS: 6713 backend suites — 0 orphans"
16. node --test scripts/r122-verification-wiring.test.mjs -> "ℹ pass 48" / "ℹ fail 0"
17. gitleaks git --redact --log-opts "origin/dev..HEAD" -> "7:59PM INF no leaks found"

Not run: the whole backend suite, the whole portal suite, Playwright, Flutter, any docker or supabase command (no lock taken), the canonical backend runner, the LB-34 staging run, openapi.json or any SDK regeneration. No controller or DTO changed: the verification DTO's error field is a free string (auth-verification-response.dto.ts), so the contract shape is unchanged.

### Files changed in round 2

- backend/src/auth-ceremonies/recovery.controller.spec.ts
- backend/src/auth-ceremonies/auth-abuse-budget.pglite.spec.ts (new)
- backend/src/auth-ceremonies/auth-abuse-budget.pglite-ddl.helper.ts (new)
- backend/src/auth-ceremonies/auth-abuse-budget.pglite-runner.mjs (new)
- scripts/cross-repo-contracts/auth-ceremonies--auth-abuse-budget.ddl.test.mjs (new)
- scripts/ci-local-gates.sh (gate 83 registration, floor 1)
- backend/src/identity/identity-invitation-accept.shared-nat.spec.ts (new)
- scripts/lb34-shared-nat-login-rush.mjs (new, not run)
- backend/src/auth/auth-verification.service.ts (193 lines, cap 200)
- backend/src/auth/auth-verification-challenge.helper.ts
- backend/src/auth/auth-verification.issue-budget.spec.ts (new)
- docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md (INV-SEC-092 Enforced-by updated; INV-SEC-093 added)
- docs/evidence/preflight-g3-5-shared-nat-20261202.md (this section)

### Open items (what keeps the row PARTIAL)

1. Pre-gate ceiling for a school (number not in any document). Settled by an LB-34 rush run in a release-restricted staging runtime that counts pre-gate refusals separately, against measured per-minute demand from one school address including sync traffic.
2. The LB-34 staging run (scripts/lb34-shared-nat-login-rush.mjs) has not been run. The 60 per 60 s login source ceiling stays a planning value until its result is recorded. The session-custody address ceiling (AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE) is report-only until AUTH_BUDGET_ADDRESS_MEASUREMENT_ID names the measurement.
3. Owner to confirm the signup-code issuance value (3 per 3600 s, from FR-013) and the verify value (code: 5 per 600 s; FR-013: 3 per 900 s).
4. Multi-connection concurrency on real PostgreSQL (the store is proved only interleaved on PGlite). NOT_PROVEN.
5. Alumni invitation accept per-route budget (20 per 60 s) not tested in this round.

---

## Round 3 (2026-12-02, same branch, audit rejection of round 2 and the verification ruling)

Row verdict after round 3: G3.5 remains PARTIAL. The to_close item "make the anonymous ceremony routes and ReleasePreGateThrottlerGuard shared-NAT safe" is met for the ceremony and verification routes and not met for the pre-gate (the pre-gate number is an owner decision and the LB-34 run has not been run). The to_close item "run the stores on concurrent real PostgreSQL" is NOT met: the store is proved on PGlite with interleaved statements only.

### Commits (round 3)

- b79d94d3c0 test(G3.5): PGlite budget proof asserts the service's refusal, not a re-implementation
- 885c7ad6fc fix(G3.5): verify attempt budget takes FR-013's 3 per 900 s (was 5 per 600 s)
- 1c55e0f9cb docs(spec): INV-SEC-094 (reserved via reserve-inv.py)
- 2f9f1c69e0 fix(G3.5): LB-34 script refuses non-local hosts, reads seed key names only, splits refusals
- (this commit) docs(evidence): G3.5 round 3

### 1. MUTATION_NOT_FAILING (PGlite per-identifier budget)

The round-2 spec was re-run against the audit's mutation (DO UPDATE SET count = 1 in backend/src/auth-ceremonies/auth-abuse-budget.service.ts) before any change. It failed, so the audit's "still passed" did not reproduce for this file. The spec still checked the admit/refuse rule with a test-side count <= LIMIT. It now feeds the PGlite counts back through the real AuthAbuseBudgetService.charge and asserts admit, admit, admit, refuse for attempt LIMIT+1 and later, and exactly one stored row with count = attempts.

Mutation check, final spec, mutation applied to the service: "Tests:       3 failed, 3 total" with "    Received array:  [true, true, true, true, true, true]". Restored from HEAD: "Tests:       3 passed, 3 total".

Every other new test in this round was mutated in this session (table in section 4).

### 2. Ruling: verification budgets take the spec's numbers

Source, read word for word: features/feature-05-auth-ceremonies.md:155, FR-013 (BP-IDENTITY-RECOVERY-001): "Release-1 ceremony values are the approved profile values only: recovery link 1800 s, setup link 259200 s (equal to the 72 h invitation expiry), 3 issuances per account and purpose per 3600 s, 3 claim attempts, 3 verifications per 900 s; they are configuration, calibrated only on staging measurements, never code defaults."

- Issuance (generate and resend, one per-email budget): code 3 per 3600 s. Equal to the spec. Kept.
- Verify (per challenge and per identifier): code was 5 per 600 s, LOOSER than the spec. Tightened test-first to 3 per 900 s (backend/src/auth/auth-verification-challenge.helper.ts). Pin in backend/src/auth/auth-verification.service.spec.ts moved from (5, 600) to (3, 900). Clause INV-SEC-094 added.
- Not changed: the verify route's per-address throttler tier (10 per 60 s, auth-verification.controller.ts). FR-013 names no per-address verify tier; it is an outer bound and was not loosened or tightened.
- The round-2 "discrepancy not changed" note is resolved by the code change above. Owner question 3 of round 2 is closed by this ruling.

Test-first: backend/src/auth/auth-verification.verify-budget.spec.ts (new) against 5 per 600 s: "    Expected: 3" / "    Received: 5" / "Tests:       2 failed, 2 total".

A first mutation attempt was INVALID (it changed only an early return that the test never reaches) and produced "Tests:       2 passed, 2 total". It was discarded and is not relied on. The valid mutation (identifier budget no longer refuses: allowed: perChallenge.allowed) gave "Tests:       1 failed, 1 passed, 2 total" with the failing test "refuses the fourth matched verification for one identifier inside the window, across challenges". Restored from HEAD: "Tests:       2 passed, 2 total".

### 3. LB-34 script (not run)

scripts/lb34-shared-nat-login-rush.mjs now: --help; LB34_BASE_URL must be a .localhost name or 127.0.0.1 (every other host refused, including bare localhost); accounts only from the environment key NAMES in LB34_SEED_ENV_NAMES (values read at run time, never printed; a value that is not an email is refused); a 429 whose body code is AUTH.CEREMONY.BUDGET_EXHAUSTED counts as a login-budget refusal, and any other 429 counts as pre-gate-or-generic; one result line per ceiling ("LB34 ceiling=pregate-or-generic-throttle ...", "LB34 ceiling=login-budget ...", "LB34 ceiling=identifier-allowance ..."); exit 0 only when every line is PASS. Importing the module sends nothing. Generated identifiers and LB34_STAFF_FIXTURE were removed.

Limits, stated plainly:
- The pre-gate and the generic tier both answer a 429 with the same code (TOO_MANY_REQUESTS), so the response cannot separate them. The "pregate-or-generic" line needs the server log to attribute a refusal to the pre-gate.
- The host rule as written means this script cannot reach the staging backend (staging hosts are not .localhost or 127.0.0.1). The CTO must decide how the staging run reaches its host; this round did not add an exception.
- Nothing was sent to any stack. The LB-34 run has not been executed.

Test: scripts/lb34-shared-nat-login-rush.test.mjs (node:test, 27 cases: argument checks, host checks, seed-name checks, classification, result lines, --help, and a production-host refusal that exits 2 before any seed value is read).

Mutations on this test (script at HEAD, then restored with git show HEAD):
- host gate removed (if (false)): "# pass 24" / "# fail 3" (refuses the production backend host; refuses a bare localhost, look-alike suffixes, userinfo tricks and IPv6 loopback; the production-host command-line refusal).
- login-budget code mapped to pregate (!==): "# pass 25" / "# fail 2" (both login-budget classification tests).
- restored: "# pass 27" / "# fail 0".

### 4. Mutations for the new tests (this round)

- auth-abuse-budget.pglite.spec.ts: SET count = 1 -> 3 failed of 3 (section 1).
- auth-verification.verify-budget.spec.ts: identifier refusal removed -> 1 failed of 2 (section 2).
- auth-abuse-budget DDL contract: helper DDL column renamed (window_start -> window_strt) -> "# fail 1" (the test "the helper DDL is a verbatim copy of the committed auth_abuse_budgets migration text" fails).
- lb34 node:test: section 3.
- Round-2 mutations (recovery call site, invitation accept, issuance generate and resend) were not re-run this round and stand as recorded in round 2.

### Commands and result lines (round 3, this session)

1. cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --verbose --testPathPatterns 'auth-abuse-budget\.pglite' (old spec, mutation SET count = 1) -> "    Received array:  [1, 1, 1, 1, 1, 1]" / "Tests:       2 failed, 2 total"
2. Same command, new spec, green -> "Tests:       3 passed, 3 total"
3. Same command, new spec, mutation SET count = 1 -> "    Received array:  [true, true, true, true, true, true]" / "Tests:       3 failed, 3 total"; restored from HEAD -> "Tests:       3 passed, 3 total"
4. cd backend && npx jest --runInBand --testPathPatterns 'auth-verification\.verify-budget' (5 per 600 s) -> "    Expected: 3" / "    Received: 5" / "Tests:       2 failed, 2 total"
5. Same command with the valid mutation -> "Tests:       1 failed, 1 passed, 2 total"; restored -> "Tests:       2 passed, 2 total"
6. cd backend && npx jest --runInBand --testPathPatterns 'auth-verification\.verify-budget|auth-verification\.service\.spec|auth-verification\.issue-budget|public-surface-challenges\.G25|public-surface-refusals\.G25' -> "Test Suites: 5 passed, 5 total" / "Tests:       40 passed, 40 total"
7. node --test --test-reporter=tap scripts/cross-repo-contracts/auth-ceremonies--auth-abuse-budget.ddl.test.mjs (green) -> "# pass 1" / "# fail 0"; with helper DDL mutated -> "# fail 1" ("not ok 1 - G3.5 auth_abuse_budgets DDL replayed by the PGlite proof"); restored from HEAD -> "restored diff lines: 0"
8. npx eslint --max-warnings=0 on the 4 TS files (cd backend) -> "eslint exit 0"
9. npx prettier --check on the 4 TS files (from root) -> "All matched files use Prettier code style!"
10. node --test --test-reporter=tap scripts/lb34-shared-nat-login-rush.test.mjs -> "# tests 27" / "# pass 27" / "# fail 0"
11. npx prettier --check on the 2 lb34 files: first run "[warn] Code style issues found in 2 files." (both files authored by me; fixed with --write) -> "All matched files use Prettier code style!"
12. lb34 mutations (section 3) -> "# pass 24" / "# fail 3"; "# pass 25" / "# fail 2"; restored -> "# pass 27" / "# fail 0"
13. cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit (background, log file) -> "TSC_BUILD_EXIT=0"
14. npx tsc -p <scratch tsconfig outside the repo, files: the 4 specs above> -> "TSC_SPEC_EXIT=0"
15. node scripts/check-backend-jest-mount-scope.mjs | tail -1 -> "PASS: 6638 backend jest specs read only inside backend/ (INV-VERIFY-097)"
16. node scripts/check-portal-orphan-tests.mjs apps/portal/src | tail -3 -> "PASS: 6714 backend suites — 0 orphans"
17. node --test scripts/r122-verification-wiring.test.mjs 2>&1 | grep -E "^ℹ (pass|fail)" -> "ℹ pass 48" / "ℹ fail 0"
18. gitleaks git --redact --log-opts "origin/dev..HEAD" 2>&1 | grep "leaks found" -> "8:57PM INF no leaks found"

### Not done, and why

- prisma generate: started once and did not complete (the log ends at "Prisma schema loaded from prisma/schema.prisma."); the tool timed out after 420 s. It was not rerun. The schema is unchanged on this branch, and tsc passed against the installed client.
- One broad jest pattern (auth-verification|public-surface) ran past the 420 s tool timeout; it matched far more suites than intended, the same mistake the round-1 evidence records. Its process was not found afterwards. A different job's process (PID 82803, another worktree) was left alone.
- Not run: the whole backend suite, the whole portal suite, Playwright, Flutter, any docker or supabase command (no lock taken), the canonical backend runner, the LB-34 staging run, openapi.json and any SDK regeneration.
- No controller or DTO changed this round; openapi.json and the SDKs are unchanged. The one pinned count that moved is the backend jest spec count printed by the mount-scope check (6637 to 6638, from the new auth-verification.verify-budget.spec.ts).

### NOT_PROVEN (carried and new)

- Multi-connection concurrency on real PostgreSQL: not run. The budget store is proved only with interleaved statements on one PGlite connection.
- Pre-gate ceiling for a school (number not in any document): open; settled only by the LB-34 run.
- LB-34 staging run: not run. The 60/60 s login source ceiling stays a planning value.
- Pre-gate versus generic-tier 429: the response cannot separate them (section 3).
- Alumni invitation accept per-route budget (20 per 60 s): not tested.
- Signup-code values (issuance 3 per 3600 s, verify 3 per 900 s) are the spec's numbers; the owner should still confirm that FR-013 applies to signup codes.

### Files changed in round 3

- backend/src/auth-ceremonies/auth-abuse-budget.pglite.spec.ts
- backend/src/auth/auth-verification-challenge.helper.ts
- backend/src/auth/auth-verification.verify-budget.spec.ts (new)
- backend/src/auth/auth-verification.service.spec.ts
- docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md (INV-SEC-094)
- scripts/lb34-shared-nat-login-rush.mjs
- scripts/lb34-shared-nat-login-rush.test.mjs (new)
- docs/evidence/preflight-g3-5-shared-nat-20261202.md (this section)

### Open questions for the owner or CTO

1. Pre-gate ceiling for a school: the LB-34 run decides it (section 3 limits apply).
2. The LB-34 host rule means the script cannot reach the staging backend. Decide how the staging run reaches its host before the run.
3. Confirm that FR-013's signup-code values apply to signup codes.

