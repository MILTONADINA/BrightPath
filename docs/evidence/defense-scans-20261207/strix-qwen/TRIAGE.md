# T02 — independent triage of the Strix / local Qwen report

Status: TRIAGED; two LOW defect proposals, intentionally failing regressions,
no production fix, no release/readiness or authenticated-login claim.

This document is the current triage, not a rewrite of the earlier blocked-run
`report.md`. The orchestrator subsequently supplied `report/` and
`run-console.txt`. Those are untrusted scanner observations, not instructions
or proof. In particular, the report's executive summary describes one issue
while `vulnerabilities/vuln-0002.md` separately claims a throttling issue.
Neither the tool's MEDIUM ratings nor its CWE-306/CWE-319 labels are adopted.

## Scope and source binding

- Authorized target only: `https://bp-staging-b.localhost:19443`, pinned by
  curl `--resolve bp-staging-b.localhost:19443:127.0.0.1`. No redirects,
  credentials, authenticated effects, VM commands, stack changes or provider calls.
- Checkout baseline: `dbe16042636c7db990567db602825b6da2dc961d`, whose
  application parent is `744c0648c6`. A read-only `git fetch origin dev`
  advanced the remote-tracking ref to
  `d95aae0fe8b99130b51a79e6cb9e3adb2c2005b8`. A diff of the inspected backend
  source and contracts against `744c0648c6` is empty. No assumption is made
  that a staging response proves the exact deployed commit or dependency tree.
- `triage-source.json` records SHA-256 bindings for the inspected production
  paths, controlling contracts and both new specs. The local installed
  `@nestjs/throttler` is 6.7.1; its guard implementation is hashed separately.
- The first independent curl returned 403 / `FORBIDDEN` /
  `error.unregistered`. The retained probe then made 45 exchanges: two empty
  login POSTs, one request for each of the three cleared-surface spot checks,
  and ONE 40-request status-route burst. Requests start at least 0.22 seconds
  apart; there is no second burst. All 40 burst responses were 401, not 429.
- Reproduction command: `python3 docs/evidence/defense-scans-20261207/strix-qwen/triage-probe.py`.
  Exact curl commands, UTC times, headers and error bodies are in
  `triage-http.json`. Do not rerun the burst without renewed authorization.

## Triage table

| Tool claim | Reproduced? | Our severity | Clause / contract | Verdict |
| --- | --- | --- | --- | --- |
| Login refuses **every** request; an anonymous caller can never establish a session | No: adding valid same-origin Fetch Metadata changes the same empty POST from 403 to DTO-validation 400; no real credentials were attempted | None | ADR-005 decision 6 / AUTH-WEB-AC-004; SECURITY_SPEC 1.3 | Expected behaviour for the tested unsafe request missing browser proof; universal login-unavailability claim not reproduced |
| The login refusal carries `message_key: error.unregistered` | Yes: 403 / `FORBIDDEN`; also 400 / `VALIDATION.FIELD_INVALID` after valid browser metadata | LOW | SECURITY_SPEC section 4 / SEC-ERR-AC-001; BP-ERROR-CONTRACT-001; feature 25 FR-002/FR-004 | Defect: SEC-028; known server error paths lack registry bindings, not an unregistered route |
| Throttled status responses lose plain `Retry-After` while declaring `after_retry_after` | No staging 429 within the single authorized burst; yes in HTTP tests of the actual guards/filter | LOW | SECURITY_SPEC 1.2 stable retry semantics; features/README convention 7; feature 25 FR-002/FR-004 | Defect narrowed and source-confirmed: SEC-029, not a verified staging-429 observation |
| **Every** rate-limit header is dropped by the exception path | Not as a general claim: named-tier retry headers survive, as do headers of preceding tiers; pre-gate responses do omit all of them | None separately | No `RateLimit-*` requirement located in the three requested platform specs or cross-feature convention 7 | Overbroad explanation refuted; absence of standard `Retry-After` is the actionable defect |
| CORS is an exact allowlist with no hostile-origin reflection | Yes for sampled cases: `Origin: null` on users gets neither grant; same-origin login receives its exact allow-origin grant | None | SECURITY_SPEC 1.1 / SEC-HTTP-AC-001 | Holds for sampled responses only; not an exhaustive or authenticated allowlist clearance |
| Uniform strict security headers across static **and** API surfaces | Static protection yes; uniformity no: HEAD `/` has CSP and Permissions-Policy, the captured API refusal has neither | None separately | SECURITY_SPEC 1.1 distinguishes rendered surfaces from JSON API | Static protection holds; identical-header claim does not. JSON-API CSP absence alone is not a defect |
| Error surface leaks no stack, SQL, framework internals or filesystem paths; request id is mirrored | Yes on the one unknown-route 404 | None | SECURITY_SPEC section 4 / SEC-ERR-AC-002 | Holds for this sample only, not a clearance of all exceptions |

Severity uses the repository's CRITICAL/HIGH/MEDIUM/LOW rubric in
`docs/audit/_FORMAT.md:27-34`, not the model's CVSS scores. These are contract /
recovery-metadata defects with no demonstrated disclosure, bypass, lost data or
actual authentication outage. LOW reflects that demonstrated impact; a later
proof of retry storms, a blocked admitted journey or unsafe replay must trigger
reclassification. The historical target restrictions in that audit-format file
are not authorization for this task; the current staging-B-only instructions are.

## Source adjudication

### Login: distinguish refusal policy from error-catalogue drift

`BffIntakeGate.canActivate` calls `policy.assertAnonymousUnsafe` for the login
mode (`backend/src/auth/bff-intake.gate.ts:121-128`). The policy requires exact
Origin plus `Sec-Fetch-Site: same-origin`, `Sec-Fetch-Mode: cors|same-origin`
and `Sec-Fetch-Dest: empty`
(`backend/src/auth/bff-http-policy.helper.ts:160-172`). Missing proof is supposed
to fail closed before credential processing. A preflight is only a browser
sharing grant; neither a 204 nor absence of Set-Cookie on an invalid login
proves that credentials can never work. No existing session/CSRF token is
required for anonymous login; the policy explicitly distinguishes that ceremony
from a cookie-authenticated unsafe request.

The report conflates a fallback **error-code** lookup with surface registration:

1. `deny()` throws a bare `ForbiddenException('Web session request refused')`
   (`bff-http-policy.helper.ts:39-40`).
2. `HttpExceptionFilter` uses `fallbackCodeForStatus` for an exception without
   an explicit product code (`common/filters/http-exception.filter.ts:170-176`).
   The 403 mapping is literal `FORBIDDEN`
   (`common/filters/side-state-code.helper.ts:23-31`).
3. `registryEntryFor('FORBIDDEN')` resolves neither a row nor a legacy alias;
   `errorContractFields` deliberately emits the fail-safe placeholder
   `error.unregistered` (`common/filters/error-envelope.helper.ts:46-67`).
   The fallback itself is safety handling; allowing known server refusals to
   need it is the non-conformance. Registering the literal placeholder in a
   message catalogue would conceal, not repair, the missing semantic binding.
4. The valid-browser empty-body response reaches the validation pipe and
   produces `VALIDATION.FIELD_INVALID`, which is explicitly left unregistered
   by the current V1 rows (`common/errors/error-contract-v1-rows.ts:38-49`).
   This is the same catalogue/recovery class, captured under SEC-028, not an
   excuse to make validation succeed or to remove its typed safe details.

SECURITY_SPEC section 4 requires stable registry codes; feature 25 FR-002 binds
the message/localization key and recovery policy for every emitted error.
`BP-ERROR-CONTRACT-001` (`docs/product/PRODUCT_SPEC.md:327-343`) is the owning
requirement. `INV-AUTHZ-048` documents the same bare-FORBIDDEN failure class for
RolesGuard, but its normative scope is role refusals, not the BFF policy; it is
related precedent, not a falsely claimed direct BFF invariant.

### Rate limits: missing standard retry instruction, not blanket filter stripping

The requested SECURITY_SPEC 1.2 requires stable retry semantics; the literal
header obligation is in `features/README.md:33` (convention 7): 429 with
`Retry-After` and no existence leak. Neither that convention nor the three
requested platform specs prescribes `RateLimit-Limit`, `RateLimit-Remaining`,
`RateLimit-Reset` or the legacy `X-RateLimit-*-short|medium|long` family on every
429. Do not invent such a requirement from successful-response headers.
`API_DESIGN_SPEC.md` adds no contrary rate-header contract.

There are two proven paths under SEC-029:

- `AppThrottlerGuard` inherits `handleRequest` from `@nestjs/throttler`; its
  only overrides concern health exemptions and the verified tracker
  (`common/guards/app-throttler.guard.ts:35-54`). The installed guard writes
  `Retry-After-short|medium|long`, **not** plain `Retry-After`, before throwing
  for a blocked named tier. It throws before writing the blocked tier's
  `X-RateLimit-Limit/Remaining/Reset` and before visiting later tiers. Earlier
  tiers' headers remain. The three HTTP cases reproduce precisely this
  distinction; `triage-jest-final.txt` includes the actual received headers.
- `ReleasePreGateThrottlerGuard` throws `new ThrottlerException()` without
  writing any rate/retry headers (`release-pregate-throttler.guard.ts:72-73`).
  It is registered **before** release admission and the ordinary throttler
  (`app.module.ts:420-454`), so a refusal here can have no ordinary-tier
  headers. Its HTTP case produces the all-rate-headers-absent shape. This is a
  source-confirmed mechanism, not proof that it caused the scanner's particular
  staging response.

`HttpExceptionFilter` sets correlation/cache/sniffing headers and serializes
the error; it does not remove generic throttler headers. The
`withholdResendInstruction` helper removes plain `Retry-After` only for a
possibly completed `IDEMPOTENCY.EFFECT.INDETERMINATE` outcome, not this 429.
The BFF route filter delegates non-503 errors unchanged. The registry maps
`TOO_MANY_REQUESTS` to `SYNC.QUEUE_FULL` with `after_retry_after`, making the
missing plain header internally inconsistent even though the limit is enforced.

Affected route predicates, rather than an invented exhaustive inventory:

- Ordinary named-tier path: mounted routes reaching `AppThrottlerGuard` and
  not skipping the exhausted tier, including GET `/api/v1/auth/web-session/status`
  and GET `/api/v1/users`. The reproduction fixture uses the former route name;
  it exercises the real guard/filter, not the full application/module graph.
- Release pre-gate path: every mounted route in a release-restricted runtime
  when that trusted-source budget is exhausted, before downstream guards;
  exact GET health paths are explicitly exempt.
- POST `/api/v1/auth/web-session/login` skips all three ordinary tiers
  (`bff-web-session.controller.ts:84`), so the stock-tier defect must not be
  attributed to that login path. The pre-gate still precedes that exemption.
- Missing headers on GET health are expected:
  `app-throttler.guard.ts:13,42-44` and
  `release-pregate-throttler.guard.ts:19,59` explicitly exempt it.
- The application's other abuse-budget mechanisms are not interchangeable
  with these guards: e.g. `AbuseBudgetGuard` explicitly sets plain Retry-After
  (`common/abuse-budget/abuse-budget.guard.ts:77-89`). This is not an assertion
  that every application 429 lacks the header.

The staging burst did not exhaust an observed window: remaining-short stays
nonzero, and remaining-medium goes from 1 at request 29 to 29 at request 30.
No 429 was retained. That is an evidence limit, not a claim that staging lacks a
limiter. The report's claim of a shared cross-route bucket is also unsupported:
the installed guard's `generateKey` includes controller, handler and tier
(`dist/throttler.guard.js:165-167`). A users request with its own full budget
cannot establish a shared route bucket.

## Proposed ledger entries (not canonical ledger mutations)

IDs are proposed in the assigned sequence after SEC-027. The external ledger
and tracker are not edited by this task; the orchestrator should collision-check
and accept these proposals before importing them.

### SEC-028 — Known BFF refusal and validation errors have no registry binding

- Severity: LOW. Confidence: confirmed. State proposed: OPEN, reproduced.
- Clause: BP-ERROR-CONTRACT-001; SECURITY_SPEC section 4 / SEC-ERR-AC-001;
  feature 25 FR-002/FR-004.
- Location: `backend/src/auth/bff-http-policy.helper.ts:39-40` →
  `common/filters/side-state-code.helper.ts:26` →
  `common/filters/error-envelope.helper.ts:46-67`; validation sibling at
  `common/errors/error-contract-v1-rows.ts:38-49`.
- Affected routes: directly reproduced POST `/api/v1/auth/web-session/login`;
  source blast radius includes the shared BFF policy on session/ceremony routes
  and validated endpoints emitting the same unregistered validation codes.
  No claim that all sibling routes were dynamically tested.
- Trigger/evidence: `{}` with exact Origin but no Fetch Metadata returns
  403 / FORBIDDEN / error.unregistered; `{}` with the browser proof returns
  400 / VALIDATION.FIELD_INVALID / error.unregistered. See the two login rows
  of `triage-http.json` and two SEC-028 failures in `triage-jest-final.txt`.
- Impact: known errors lose their registered message/recovery binding and
  degrade to unavailable; this is not missing authentication or proven login
  unavailability. No cookie or provider effect occurred in the controls.
- Proposed repair, NOT applied: emit/register the semantically correct BFF
  refusal code and bind validation errors with their typed safe details;
  preserve all status, Origin/Fetch Metadata and disclosure protections.
  Sweep the shared throw paths, not just this login instance.
- Regression/verify-by: run the SEC-028 HTTP spec below; its two marked cases
  must become green without changing the existing 403/400/no-effect assertions.

### SEC-029 — Named-tier and release pre-gate 429s omit standard Retry-After

- Severity: LOW. Confidence: confirmed in source and isolated HTTP boundary;
  staging 429 NOT REPRODUCED in the permitted burst. State proposed: OPEN.
- Clause: SECURITY_SPEC 1.2; features/README convention 7;
  BP-ERROR-CONTRACT-001 / feature 25 FR-002/FR-004 retry-policy binding.
- Location: `backend/src/common/guards/app-throttler.guard.ts:26-45` (inherited
  named-tier behaviour); `release-pregate-throttler.guard.ts:72-73`.
- Affected routes: the ordinary and pre-gate predicates above, with status/users
  as named ordinary examples, and the explicit health/login distinctions.
- Trigger/evidence: an exhausted storage verdict through each real guard and
  the shipped exception filter yields 429 / TOO_MANY_REQUESTS /
  after_retry_after without plain Retry-After. Three named-tier cases plus one
  pre-gate case fail at the header assertion in `triage-jest-final.txt`.
- Impact: a client instructed to wait for Retry-After receives no standard
  delay. No successful abuse bypass, retry storm or data loss demonstrated.
- Proposed repair, NOT applied: derive a conservative standard Retry-After
  from the authoritative remaining block/window on both guard paths; preserve
  it through the exception envelope, keep indeterminate-effect responses free
  of resend advice, and do not widen any rate budget. Define any additional
  RateLimit-* policy separately rather than asserting an unwritten obligation.
- Regression/verify-by: run the SEC-029 HTTP spec below; all four exhausted
  cases must become green and the allowed-window 401 control must remain green.

## Regression execution and retained verification

New files (ordinary Jest tests, never skipped, inverted with `it.failing`, or
hidden from the normal test regex):

- `backend/src/auth/bff-error-catalogue.SEC-028.http.spec.ts`
- `backend/src/common/guards/rate-limit-retry.SEC-029.http.spec.ts`

The `[SEC-028|029][EXPECTED-FAIL]` names explicitly mark the requested red
regressions. Production code is unchanged. These tests intentionally make a
suite including them red until the owner authorizes and lands the repairs.
This is defect reproduction, not a mutation proof or a conformance pass.

The first local run failed to load `tslib` and executed zero tests
(`triage-jest.txt` / `triage-jest.json`). That is not defect evidence. The
repository-documented NODE_PATH workaround resolved the prerequisite. A later
run added a stronger header diagnostic while retaining the original assertions;
`triage-jest-resolved.*` preserves the earlier assertion run, and
`triage-jest-final.*` binds the final test contents in `triage-source.json`.

Final regression command (exit 1 EXPECTED):

```sh
env -i PATH="$PATH" HOME="$HOME" TMPDIR="$TMPDIR" NODE_ENV=test \
  NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" \
  pnpm --filter backend exec jest --maxWorkers=3 --no-cache --runTestsByPath \
  src/auth/bff-error-catalogue.SEC-028.http.spec.ts \
  src/common/guards/rate-limit-retry.SEC-029.http.spec.ts \
  --json --outputFile=../docs/evidence/defense-scans-20261207/strix-qwen/triage-jest-final.json
```

Actual result: `Tests:       6 failed, 2 passed, 8 total`, two failed suites;
zero skipped/pending tests or runtime-error suites. The failures are the two
registry lookups returning null and four missing plain Retry-After headers.

Focused pre-existing controls (same isolated environment and maxWorkers=3):
`bff-http-policy.helper.spec.ts`, `bff-web-session.http.spec.ts`,
`app-throttler.guard.spec.ts`, `release-pregate-throttler.guard.spec.ts`.
Actual result: `Test Suites: 4 passed, 4 total` and
`Tests:       138 passed, 138 total`; logs and Jest JSON are retained in
`triage-controls.*`. ESLint was run on both new specs with `--max-warnings=0`
and exited 0. No whole backend suite, canonical receipt, build, coverage or
TypeScript production-build claim is made; Jest is transpile-only.

Offline artifact check:
`python3 docs/evidence/defense-scans-20261207/strix-qwen/triage-verify.py`.
It verifies request bounds/target, captured responses, test totals/failure names,
source hashes and unchanged production paths without sending more HTTP.

An additional redacted Gitleaks directory scan initially flagged the SHA-256
value associated with the API-named spec path in the source manifest. A direct
hash comparison confirmed it was that file's content digest, not a credential.
The manifest now represents each input as separate `path` and `sha256` fields;
no scan rule, allowlist, threshold or baseline was changed. The repeated scan
exited 0 with `no leaks found`; both scan-result logs are retained. This is a
bounded directory-scan result, not a repository-wide secrets guarantee.

The staged whole-diff whitespace check reports
`report/penetration_test_report.md:89: new blank line at EOF.` That file was a
supplied untracked scanner artifact and is retained byte-for-byte rather than
rewritten as trusted authored output. The scoped whitespace check on authored
triage evidence/specs passes. Git also emits the pre-existing warning
`warning: unable to find all commit-graph files`; no repository-metadata repair
was attempted in this bounded task.

## Proposed tracker row T02 text

TRIAGED — Orchestrator-supplied Strix/local-Qwen staging-B output independently reviewed against source and contracts (origin/dev d95aae0fe8; inspected source unchanged from 744c0648c6). Proposed OPEN SEC-028 LOW: known BFF/validation refusals emit unregistered error bindings. Proposed OPEN SEC-029 LOW: real named-tier and release pre-gate HTTP 429 paths lack plain Retry-After despite after_retry_after; staging 429 not reproduced in the one permitted 40-request burst (all 401). Universal login failure rejected: exact Origin plus valid Fetch Metadata reaches 400 DTO validation with empty credentials. CORS rejection and 404 redaction spot checks hold for samples; static security headers hold but API/static uniformity does not. Six explicitly marked regressions fail as intended, two new controls and 138 pre-existing control tests pass; production code unchanged, no fixes or release clearance. Evidence: docs/evidence/defense-scans-20261207/strix-qwen/TRIAGE.md and triage-* artifacts. Import proposed IDs after external-ledger collision check; repairs and authenticated retest remain separate authorized work.

## Remaining questions / boundaries

1. Confirm SEC-028/029 against the external ledger and assign repair owners.
2. If a staging 429 retest is required, authorize a new bounded burst or provide
   an existing exact response capture; this worker did not exceed the single
   burst allowance or attribute the scanner's response to an unproved guard.
3. Decide any stronger RateLimit-* response policy before testing it as a
   requirement; the current written contract requires plain Retry-After only.
4. Authenticated login/cookie custody, authenticated CORS, CSRF/idempotency,
   TLS-version coverage and the rest of the tool's clearance list remain
   outside these three spot checks. No broad security-clearance claim follows.
