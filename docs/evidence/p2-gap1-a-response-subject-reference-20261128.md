# P2 gap 1, part A: the pre-principal answers of sign-in, refresh and logout (response rule and subject reference)

Date: 2026-11-28. Worker evidence record, not a receipt: it signs nothing, approves no release and changes no
ADR, status or receipt. Branch: `feature/batch35-callbacks-reports-comms-gate56-20261128` (batch 35 tree).

Contract read (read-only) from the signed branch's clone
`w-adr007-preprincipal-acceptance-package-1128`, commit `e66bf47819` ("TRUST-R4 ... signed by the owner"):
`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`, sha256
`004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77` (the digest that commit names), and the
build list and answer sheet beside it. Line numbers below are of that file as read (`grep -n`); the task's
approximate locations ("T4 after 732") are earlier than where the passages sit in the signed bytes (§7 block
738-817).

Commits (one per build-list item; the response rule and its DTO are one wire change and cannot compile apart, so
they share a commit):

1. `d32952e0d6` subject-reference key (choice 2) and its local generation.
2. `4e157d298e` response rule (T4) and response DTO, including refresh ending the session when the tenant link is
   gone (choice 7).
3. `7b00c73679` portal comparison.
4. this record.

## 1. Response rule (T4)

ADR sentences implemented:

- ADR:772-776 "A response of any of the three carries nothing beyond an opaque per-account subject reference, the
  CSRF token and the outcome; it carries no tenant, school or role content. The outcome is only whether the step
  succeeded or its typed refusal; the session's assurance level, a must-change-password flag and an MFA-required
  flag are not part of it, and a raw account identifier is never returned."

What changed:

- `backend/src/auth/bff-web-session.response.ts`: `issueSession` returns `{ subjectReference, csrfToken }` only
  and derives the reference before writing the cookie; `signIn` and `rotateSession` carry the login and refresh
  handlers (the controller stays at 149 lines). `principalSummary` is now the stage-two status read's projection
  only.
- `backend/src/auth/bff-web-session.controller.ts`: login and refresh answer `BffPreprincipalAnswerDto`; refresh
  documents its 503. Logout is unchanged: 204, no body, only the clearing `Set-Cookie`.
- `backend/src/auth/web-ceremonies/provider-ceremony.controller.ts`: the disabled provider callback issues a
  session through `issueSession`, so its declared answer type follows.

Tests (`backend/src/auth/bff-web-session.http.spec.ts`, describe "ADR-007 §7 pre-principal answers of sign-in,
refresh and logout", through the production `ResponseInterceptor` and `HttpExceptionFilter`):

- "walks every answer and typed refusal of the three ..." walks 15 answers: login 200, wrong password 401, unknown
  account 401, malformed body 400, foreign origin 403, provider unavailable 503; refresh 200, dead handle 401, no
  cookie 401, no CSRF 403, cookie plus Bearer 403, tenant link gone 401; logout no CSRF 403, logout 204, logout no
  cookie 401. It fails on any body key outside the success/typed-refusal envelope and `{subjectReference,
  csrfToken}`, on any header outside a fixed list, and on the account id, tenant id, session id or role value
  anywhere in body or headers. The missing-key 503 (both routes) and the throttled 429 are walked by the next two
  cases.
- Mutation B5 (the answer also returns `userId`): the walk fails (see the mutation table).

Not done, and why: logout's 401 without a cookie and its 403 refusals were already identity-free; nothing changed
there beyond being walked.

## 2. Response DTO and wire contract

What changed: `backend/src/auth/dto/bff-web-session.dto.ts` adds `BffPreprincipalAnswerDto { subjectReference
(pattern ^[A-Za-z0-9_-]{43}$), csrfToken }`. `BffPrincipalDto` (status read only) gains `subjectReference`.
`BffSessionStatusDto` keeps exactly `principal` and `csrfToken` (the out-of-lane INV-SEC-015 FR-011 spec pins
those two keys).

Wire shape changed (no operation id is re-minted, choice 6, ADR:474-475; the change is carried by
`client_versions` and the compatibility window, ADR:563):

- `POST /api/v1/auth/web-session/login` (`auth.bff.web_session_login`): 200 body was `{ principal, csrfToken }`,
  is `{ subjectReference, csrfToken }`.
- `POST /api/v1/auth/web-session/refresh` (`auth.bff.web_session_refresh`): same change; 503 newly documented.
- `GET /api/v1/auth/web-session/status` (`auth.bff.web_session_status`): `principal` gains `subjectReference`.
- `POST /api/v1/auth/web-session/provider/callback` (disabled, 404): declared 200 type becomes the answer DTO.
- `POST /api/v1/auth/web-session/logout`: unchanged.

Not done, and why: `backend/openapi.json` and the Dart SDK are NOT regenerated (the CTO does it once at
integration, per the task). Until then the openapi freshness gate is expected to report these four operations.

## 3. Subject-reference key (choice 2)

ADR sentences implemented: ADR:777-779 "The subject reference is derived with a server-held key. If the key is
absent, sign-in and refresh are refused; a key is never generated at boot. That key is held only in the
deployment's server-only secret store".

The typed refusal used: the ADR names no code for the missing key. It is a failure before any durable effect, so
ADR:974 "Failure before a durable transition/effect can commit is typed unavailable" governs: the refusal is the
same generic, identity-opaque 503 the sign-in already answers when authentication is unavailable
(`ServiceUnavailableException('Authentication is unavailable')`). A new registered code would need
`backend/src/common/errors/error-codes.ts`, outside this lane.

What changed:

- `backend/src/auth/bff-subject-reference.helper.ts`: HMAC-SHA-256 over the auth user id, base64url without
  padding (43 characters). A key that is missing, empty, padded, not canonical base64url or shorter than 32 bytes
  is refused; nothing is generated, defaulted or taken from the session keys. The variable name is exported in
  `BFF_SUBJECT_REFERENCE_ENV = { key: 'BFF_SUBJECT_REFERENCE_KEY' }`.
- `backend/src/auth/bff-web-session.runtime.ts` reads it from server-only configuration when the runtime is built;
  boot is not refused, sign-in and refresh are, before any provider call, session write or handle claim.
- Logs: no logger call in `backend/src/auth` names the reference (it is never passed to a logger); the http spec
  "no log line carries the subject reference" captures every `Logger` and `console` line across sign-in, status,
  refresh and a suspended-account refresh (which does log the account id) and finds the reference in none.

Tests: `backend/src/auth/bff-subject-reference.helper.spec.ts` (HMAC value, same account same reference across
sign-ins, different accounts different references, rotation changes every reference, five malformed or short keys
refused, 32 and 64 bytes accepted, no key generated at boot, session keys never reused); the http spec "a missing
subject-reference key refuses sign-in and refresh ..." (503 on both, no cookie, no provider call, no new session,
handle still ACTIVE). Mutations B1, B2, B3.

## 4. The key on the local stacks

What changed: `deploy/selfhost/staging/gen-staging-bff-env.sh` writes `BFF_SUBJECT_REFERENCE_KEY=$(key)` (fresh 32
random bytes per run, never printed) into the mode-600 git-ignored `bff.env`; `docker-compose.staging.yml`
documents that it reaches the backend through `env_file` only; `deploy/selfhost/README.md` documents it, the 503
without it, rotation's consequence and why it must not be listed in `docker-compose.yml` `environment:`.

Tests: `deploy/selfhost/tests/synthetic-seed.test.mjs` "gen-staging-bff-env.sh writes every subject-reference name
the backend reader requires, generated at run time" derives the names from the reader's exported
`BFF_SUBJECT_REFERENCE_ENV` map, runs the generator twice and fails if a name is missing, shorter than 32 bytes,
non-canonical, equal to a session key or the same across runs; "the subject-reference key reaches the staging
backend through env_file only ..." fails if a compose file would override it. Mutation D1.

Not done, and why: the base stack (`docker-compose.yml`, `generate-secrets.sh`) does not enable the BFF and does
not read the key, so it gets no entry; a value-less entry there would blank the staging `env_file` value. The
practice stack takes its BFF settings from an out-of-tree overlay; the README says to supply the key there. No key
value is in the repository.

## 5. Refresh when the tenant link is gone (choice 7)

ADR sentence: ADR:764-765 "If that link is gone when refresh checks it, the refresh is refused and the session is
ended."

What changed: `backend/src/auth/bff-session-lifecycle.helper.ts` `refresh(handle, onEnded)`: a refusal after the
claim (already fenced and revoked server-side) now also calls `onEnded`, and `rotateSession` clears the cookie. A
concurrent loser refused at the claim never reaches it, so the winner's cookie survives.

Tests: http spec "refresh with the tenant link removed from the profile ..." and "... with the tenant gone ..."
(401, one clearing `Set-Cookie`, the session DEAD, no live row, the old cookie then 401 on status); "a refused
concurrent refresh that never claimed the handle leaves the winner cookie alone". Mutations B4 and B6 (B6 removes
both tenant comparisons, the lifecycle's and the authenticator's defence in depth; removing only the lifecycle's
survives because the authenticator still refuses, which was observed in this session).

## 6. Portal

What changed:

- `apps/portal/src/lib/bff/web-session/contract.ts`: `parsePreprincipalAnswer` (only the two fields; a provider
  token or a malformed reference is a contract error); the status principal must carry a well-formed
  `subjectReference`.
- `apps/portal/src/lib/bff/web-session/client.ts`: login and refresh take the §7 answer, set the CSRF value, then
  read `auth.bff.web_session_status` and require the same subject reference there; the principal,
  `mustChangePassword`, `assurance` and `mfaRequired` therefore come only from the status read.
- `apps/portal/src/lib/web-session/bff-session-client.ts` (300 lines): the holder is `{ id, subject }`; the
  principal-change purge, the replaced-rotation check and the sign-in sharing check
  (`sign-in-flight.ts`) compare the subject reference where they compared `userId`. `holderId()` still returns the
  account id for its existing consumers.

Tests: `apps/portal/src/lib/web-session/adr-007-subject-reference.test.ts` (another tab signing in as a different
account; the same account under a different reference, as after an owner key rotation; a refresh whose status read
names another reference; the same reference keeps the session; `mustChangePassword` and the MFA prompt set by the
status read after sign-in and refresh; a flag smuggled into the answer is not read),
`apps/portal/src/components/auth-ceremonies/mfa/us-05-4-sign-in-challenge.test.tsx` (the sign-in MFA projection and
the must-change-password flag come from the status read), `apps/portal/src/tests/lib/bff/web-session.FR-005.test.ts`
(answer without a well-formed reference, status of another subject). Twenty existing portal test files move their
fakes to the new wire through `apps/portal/src/tests/helpers/bff-preprincipal-wire.ts`. Mutations P1, P2, P3.

## Mutation proofs

Each guard was edited in place, the named test run, and the original bytes written back
(`/Users/milto/.hermes/cache/scratch/bp-p2gap1a-mutations.py`, scratch, not committed). Result lines as printed:

| id | guard removed | result line |
| --- | --- | --- |
| D1 | generator line for the key | `RESULT D1 KILLED exit=1 (generator without the key line): ℹ pass 0 \| ℹ fail 1` |
| B1 | sign-in key check | `RESULT B1 KILLED exit=1 (sign-in without the key check): Tests:       1 failed, 42 skipped, 43 total` |
| B2 | refresh key check | `RESULT B2 KILLED exit=1 (refresh without the key check): Tests:       1 failed, 42 skipped, 43 total` |
| B3 | 32-byte key floor | `RESULT B3 KILLED exit=1 (a short key accepted): Tests:       1 failed, 9 skipped, 10 total` |
| B4 | cookie cleared on a refused refresh | `RESULT B4 KILLED exit=1 (a refused refresh leaves the cookie): Tests:       2 failed, 41 skipped, 43 total` |
| B5 | answer limited to the two fields | `RESULT B5 KILLED exit=1 (the answer carries the raw account id): Tests:       1 failed, 42 skipped, 43 total` |
| B6 | tenant-link checks (both) | `RESULT B6 KILLED exit=1 (refresh ignores a gone tenant link (both checks removed)): Tests:       1 failed, 42 skipped, 43 total` |
| P1 | portal compares the reference | `RESULT P1 KILLED exit=1 (portal compares the account id, not the subject reference): Tests  1 failed \| 6 skipped (7)` |
| P2 | portal requires the same subject in status | `RESULT P2 KILLED exit=1 (portal accepts a status read of another subject): Tests  1 failed \| 27 skipped (28)` |
| P3 | portal requires a well-formed reference | `RESULT P3 KILLED exit=1 (portal accepts an answer without a subject reference): Tests  1 failed \| 27 skipped (28)` |

## 7. Development and test runtimes

The response rule is a wire change for every runtime: nothing in the §7 pre-principal passage (ADR:738-817) is
conditional on the runtime; its only runtime mention is ADR:817 "onboarded in production mode", about the second
amendment. So in development and test runtimes too: sign-in and refresh answer only `{ subjectReference, csrfToken
}`; the portal makes one more request (the status read) after each sign-in and refresh; and a backend with
`BFF_WEB_SESSION_ENABLED=true` but no `BFF_SUBJECT_REFERENCE_KEY` answers every sign-in and refresh with 503 (boot
still succeeds). Local developers who enable the BFF must set a 32-byte base64url key.

## Verification run in this session (diagnostic, not the canonical runner)

- `npx tsc --noEmit -p tsconfig.build.json` (backend): `tsc_exit=0`.
- `npx jest src/auth --maxWorkers=3`, first run with the change: `Tests:       2 failed, 3630 passed, 3632 total`
  (the two were in-lane specs building a runtime without the new field; fixed). Second run:
  `Tests:       1 failed, 3631 passed, 3632 total`, the one being
  `role-grants-candidates.spec.ts` "Exceeded timeout of 60000 ms" under host load (load average 75). Run alone it
  timed out on a different case (`Tests:       1 failed, 19 passed, 20 total`, 345 s). That spec and its
  imports are untouched by this change; it is reported as a load timeout, not as passing.
- Changed backend specs together: `Tests:       132 passed, 132 total`.
- Out-of-lane consumers (`src/auth-ceremonies`, `security/mfa-enrolment-reachability`,
  `common/api-authority-requirement-proofs`, `common/guards/credential-channel.guard`):
  `Tests:       446 passed, 446 total`.
- eslint `--max-warnings=0` and prettier `--check` on every changed backend file: exit 0.
- Portal: the 69 web-session test files: `Tests  731 passed (731)`; the broader sweep (544 files):
  `Tests  3 failed | 8594 passed (8597)`, the 3 being whole-tree scans "Test timed out in 30000ms", which pass alone
  (`Tests  15 passed (15)`). eslint `--max-warnings=0` on every changed portal file: exit 0. Portal prettier is
  not run: the root config loads `prettier-plugin-tailwindcss`, which is not installed ("Cannot find package").
- `bash scripts/portal-typecheck-ratchet.sh`: `portal typecheck: 0 errors (baseline 0, syntax-class 0)`, `PASS`.
- Deploy: `node --test` synthetic-seed and backend-env-passthrough: `ℹ pass 36`, `ℹ fail 0`.
- semgrep invariants on the changed non-test sources: 0 findings.
- Caps: `bff-web-session.controller.ts` 149 (cap 150), `provider-ceremony.controller.ts` 119, no `*.service.ts`
  touched, `bff-session-client.ts` 300 (cap 300). No backend test reads outside `backend/`.

## What this does not do (other lanes, or not given by the text)

- No openapi/Dart regeneration (CTO, at integration).
- `backend/.env.example` does not name `BFF_SUBJECT_REFERENCE_KEY` (outside this lane).
- `deploy/selfhost/staging-proofs/bff-login.test.mjs:204` and `bff-recovery.test.mjs:256` read
  `principal.userId` from the login answer; against a stack running this change they will fail until they read
  the status read instead (outside this lane's deploy scope, which is the key's generation only).
- The status read with no key configured also answers 503 (its principal carries the reference). The ADR does not
  speak to the status read's behaviour without the key; with no key no new session can exist.
- Channel refusal (choice 1), catalogue scope split (choice 4), order/containment checks (choices 3, 5) and the
  practice generator are other parts' lanes.
