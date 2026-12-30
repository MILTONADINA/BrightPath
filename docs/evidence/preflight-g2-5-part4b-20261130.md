# G2.5 part 4b: public and pre-auth route boundary proofs (2026-11-30)

Status: PROPOSED: awaiting CTO review
Roadmap row: P1 PREFLIGHT_CHECKLIST.md for V1, row G2.5 (every public/pre-auth route has a no-tenant-effect proof)
Verdict (engineering, pending review): PARTIAL. All nine assigned routes have boundary proofs. Three proofs fail on purpose because the product code violates the boundary. Per the task rule, product code is unchanged and the findings are recorded below for the CTO.

Artifacts:
- backend/src/auth/public-surface-part4b.G25.spec.ts (29 tests: 26 pass, 3 fail; the failing three are the findings)
- backend/src/auth/public-surface-enumeration.json (nine `proof` keys, nothing else changed)

Method: each route is driven over HTTP through the real Nest pipeline (controller, class and method guards, real service). PrismaService is replaced by a recording port. Writes are classified by verb: SELECT is a read; INSERT, UPDATE and DELETE are writes. Accepted writes are only attempt or abuse counters (rate_limit, auth_abuse_budgets, auth_ceremonies.attempt_count), per G25-MACHINE-001. Routes that release-1 guards deny outright are proved twice: once through the real guard (refusal, zero writes), and once with that guard bypassed to exercise the service boundary.

## Route to proof

Route | Test title | Result | Writes asserted
- POST /api/v1/auth/passkeys/authentication/options | passkey options is refused by the release guard in release 1 | PASSED | zero
- POST /api/v1/auth/passkeys/authentication/options | passkey options: unknown and known identifiers receive the same options shape | PASSED | n/a (shape only)
- POST /api/v1/auth/passkeys/authentication/options | passkey options: an unknown identifier writes only attempt counters | FAILED: FINDING G25-P4b-001 | rate_limit x2 (counters) plus webauthn_ceremonies.create (not accepted)
- POST /api/v1/auth/passkeys/authentication/verify | passkey verify: unknown, expired and wrong-credential ceremonies get the identical refusal with no write | PASSED | zero
- POST /api/v1/auth/recovery/request | recovery request is refused by the release guard while the ceremony flags are off | PASSED | zero
- POST /api/v1/auth/recovery/request | recovery request: unknown and known mailboxes receive the identical accepted body | PASSED | n/a (202 {accepted:true} for both)
- POST /api/v1/auth/recovery/request | recovery request: an unknown mailbox writes only the three issuance budget counters | PASSED | recovery:account, recovery:source, recovery:global (counters)
- POST /api/v1/auth/recovery/request | recovery request: a known mailbox writes no artifact beyond the counters | FAILED: FINDING G25-P4b-002 | budgets (counters) plus auth_ceremonies supersede and insert, plus auth_ceremony_events insert (not accepted)
- POST /api/v1/auth/recovery/complete | recovery complete: a request without Origin is refused before any write | PASSED | zero
- POST /api/v1/auth/recovery/complete | recovery complete: wrong, expired and foreign links get the identical generic refusal | PASSED | verify-token and verify-source budgets, plus auth_ceremonies attempt_count (counters only)
- POST /api/v1/auth/native/session/revoke | native revoke refuses a Cookie or Authorization channel with the typed 400 and no write | PASSED | zero
- POST /api/v1/auth/native/session/revoke | native revoke: unknown and wrong capabilities get the identical typed refusal | PASSED | one CAPABILITY_REVOKE REJECTED audit row per refusal (see open question Q1)
- POST /api/v1/auth/native/session/revoke | native revoke: a spent capability replay acknowledges the cutoff and writes only the replay fact | PASSED | one replay audit row
- POST /api/v1/auth/native/session/revoke | native revoke: a malformed capability is refused with the typed 400 and no write | FAILED: FINDING G25-P4b-003 | zero (status is 401, expected 400)
- POST /api/v1/internal/auth-hooks/login-attempt | login-attempt is refused by the release guard before the machine guard | PASSED | zero; service not called
- POST /api/v1/internal/auth-hooks/login-attempt | login-attempt hook refuses a missing or wrong machine credential before the service | PASSED | zero; service fake recorded zero calls
- POST /api/v1/contact | contact refuses every anonymous submission with the paused 503 and no write | PASSED | zero
- POST /api/v1/public/leads | public lead is refused by the admissions release guard while no row is admitted | PASSED | zero
- POST /api/v1/public/leads | public lead: unknown and not-accepted submissions answer the identical generic refusal | PASSED | unknown purpose: zero; known purpose without policy: one rate_limit counter (school-scoped)
- POST /api/v1/logs/errors | anonymous error report writes nothing and receives the console-only acknowledgement | PASSED | zero
- POST /api/v1/logs/errors | error log: a present but invalid bearer is refused by the real guard with no write | PASSED | zero

Throttle metadata is pinned for every route in a test titled "... throttle metadata pins ...". Those tests all pass.

## Findings (product code unchanged; CTO owns the fixes)

FINDING G25-P4b-001: passkey options writes a webauthn_ceremonies row for every identifier, including unknown ones.
Location: backend/src/auth/passkey-authentication.helper.ts:174 (webauthn_ceremonies.create), ownerless branch at :163.
Failing test: passkey options: an unknown identifier writes only attempt counters.
Note: the code comment says this persistence is intentional for non-enumeration (Feature 40 FR-009). It is not a denial audit row or an attempt counter, so it falls outside the G25-MACHINE-001 accepted set. CTO ruling needed.

FINDING G25-P4b-002: a known-mailbox recovery request writes a recovery artifact and an event row.
Location: backend/src/auth-ceremonies/recovery.service.ts:130 (store.issue), :137 (store.event).
Failing test: recovery request: a known mailbox writes no artifact beyond the counters.
Note: issuing the link is the intended FR-003 effect. It is still outside the G25-MACHINE-001 accepted set. CTO ruling needed.

FINDING G25-P4b-003: a malformed capability answers 401 instead of the route's typed 400.
Location: backend/src/auth/native-session.controller.ts:142 calls nativeCapabilityScope(body.capability), which throws UnauthorizedException (backend/src/auth/native-capability-helper.ts:19-22). The route is @Public and documents a typed 400 for refused capabilities (native-session.service.ts comment on nativeRevocationRefused).
Failing test: native revoke: a malformed capability is refused with the typed 400 and no write.

## Open questions for CTO (no finding raised)

Q1: The refusal audit row (backend/src/auth/native-custody-audit.helper.ts:134, presenterRefusal) carries tenant and user null and the caller-supplied sessionId. G25-MACHINE-001 asks for server-derived scope. The session id is the only key the code keeps and is not a capability. Accepted as a denial audit fact pending ruling.
Q2: Budget and attempt counters are keyed by caller-derived values (mailbox hash, token hash, identifier hash). Scope strings are server-defined. Accepted as counters pending ruling.
Q3: A spent native capability replays as 200 REVOKED with one REPLAY audit row. This is the documented terminal-replay contract. Accepted as specified.
Q4: Gate runs. Sections 2, 5 and 11 of scripts/ci-local-gates.sh pass. Section 34b fails at HEAD independently of this change: the ratchet counts 28 against a baseline of 27 without this file. This change adds 0 to that count. The baseline was not edited.

## Gaps

- Expired and foreign bearer tokens on the error-log route are not exercised. Only a malformed bearer is. Exercising signature and expiry checks needs the JWKS/HS256 path, which this run did not wire.
- The first test in the file can hit Jest's default 5 s timeout on a cold ts-jest cache (observed once: the flags-off recovery test failed in a 57 s run and passed on rerun).

## Verification (this session)

- npx jest --runInBand --testPathPatterns 'public-surface-part4b' --json: numFailedTests 3, numPassedTests 26, numTotalTests 29 (the three failures are the findings above).
- npx tsc --noEmit -p tsconfig.json: zero diagnostics reference public-surface-part4b. Three unrelated pre-existing errors exist in other files.
- npx eslint src/auth/public-surface-part4b.G25.spec.ts: exit 0.
- npx prettier --check src/auth/public-surface-part4b.G25.spec.ts: passes.
- Gate runner sections 2, 5, 11: PASS. Section 34b: FAIL at HEAD (see Q4).

## CTO rulings (2026-11-30 23:58 CST): the three findings are closed, no product change

- G25-P4b-001 (passkey options writes a ceremony for an unknown identifier): specified behaviour. Feature 40 FR-009
  requires the same answer for known and unknown identifiers, so each request persists a short-lived pre-tenant
  ceremony; for an unknown identifier the row is ownerless (user_id null, tenant_id null) and keyed by hashes. The test
  now asserts exactly that one row and its null owner fields.
- G25-P4b-002 (a known mailbox gets a recovery artifact and event): this is the route's specified effect (FR-003),
  scoped by the server to the account that owns the mailbox, in the pre-tenant ceremony tables, with the same 202 for
  an unknown mailbox. The test now asserts exactly the three statements, all for that account.
- G25-P4b-003 (malformed capability answers 401): not reachable in production. NativeRevocationDto pins the capability
  pattern with @Matches and the application's global BrightPathValidationPipe (app-setup.ts:154) answers 400 before the
  handler. The test application now installs that pipe for this case and asserts 400 with no write.
- Q1/Q2: accepted. Refusal audit rows and attempt counters keyed by caller-presented hashes carry no tenant scope the
  caller chose and no business effect; their scope strings are server-defined.

Result after the rulings: `Test Suites: 1 passed, 1 total` / `Tests: 29 passed, 29 total`
(`--testPathPatterns 'public-surface-part4b'`); tsc 0 errors for the file; eslint clean.
