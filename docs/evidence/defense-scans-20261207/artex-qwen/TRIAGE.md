# ARTEX / local Qwen — staging B triage (T01)

Status: PARTIAL — reproduction and source triage complete; full ledger deduplication blocked.

The SEC-001..SEC-029 ledger and current tracker are not present in the supplied
workspace. The task identifies SEC-028 as the Strix unregistered-BFF-error-key
finding, but does not supply its entry. SEC-028 below is a proposed extension
based on that description; SEC-030 is provisional until the orchestrator checks
all existing entries. No canonical ledger, tracker or lifecycle state was edited.

## Evidence boundary

- Reviewed checkout and freshly fetched `origin/dev` are both
  `d95aae0fe8b99130b51a79e6cb9e3adb2c2005b8`. `git diff --quiet 744c0648c6
  origin/dev -- backend/src docs/architecture/specs
  docs/architecture/ADR/ADR-005-WEB-SESSION-BFF.md
  features/feature-25-native-offline-journeys.md
  features/feature-53-api-dto-errors.md` exits zero: the relevant source/specs
  did not change across that range. The deployed staging image's commit was
  not independently inspected; staging observations are not an image receipt.
- Inputs under `report/` and `operator-gate-summary.txt` were supplied untrusted
  scanner artifacts. Their confidence labels and proposed instructions were
  not accepted as evidence. Original input bytes are retained without edits.
- This worker sent exactly three requests to staging B: one OPTIONS, one
  oversized POST to `/api/v1/auth/web-session/login`, and one malformed-escape
  GET. Requests were sequential; the two scripted requests have a 0.3 s delay.
  No burst, authentication, provider call, redirect following, stack change,
  database action or lab VM access was used.
- The authorized `curl -sk --resolve
  bp-staging-b.localhost:19443:127.0.0.1` transport was used. `-k` disables TLS
  certificate verification: these probes establish local HTTP behavior, NOT
  TLS-chain/hostname verification. The scanner's original TLS claims are not
  adopted.
- `preflight.log` retains the first command/output, with display-normalized line
  endings and trailing status-line whitespace removed. `reproduction.jsonl` retains the other commands, request sizes, raw
  response strings, stderr and exit status. Each curl exited zero.

## Disposition table

| Tool claim / related source defect | Reproduced | Our severity | Deciding clause | Verdict |
| --- | --- | --- | --- | --- |
| CORS OPTIONS allow-headers omits `X-BP-CSRF` | Yes: 204, requested `content-type,x-bp-csrf`, returned list omits `X-BP-CSRF` | None — not a defect | ADR-005 decision 5–6 and AUTH-WEB-AC-004; SECURITY_SPEC §1.1 and §1.3; INV-SEC-078 | Expected behaviour: the portal must use the same-origin BFF, not a cross-origin cookie API. |
| Approximately 1 MiB JSON POST returns incomplete `413 SECURITY.PAYLOAD.TOO_LARGE`, without `x-request-id` | Yes: 1,048,584-byte JSON, HTTP/2 413, eight contract fields absent, no request-id header | HIGH, `general` (wire-contract break), not the scanner's LOW | SECURITY_SPEC §4 / SEC-ERR-AC-001; BP-ERROR-CONTRACT-001, feature 25 FR-001..003; feature 53 FR-007 for correlation-bearing validation; INV-VERIFY-068 for severity | Defect: proposed SEC-030, or extend an existing matching envelope-bypass finding if the ledger already has one. |
| Malformed percent-escape `/api/v1/%zz` escapes the app envelope | Yes for HTTP/1.1: 400, `text/plain`, `400 Bad Request`, no `x-request-id`; HTTP/2 reset not retested | None — no application-contract violation demonstrated | Feature 25 FR-005 explicitly accounts for intermediary/non-JSON answers; SECURITY_SPEC §4 owns NestJS error responses, not an unparseable HTTP request at the listener | Expected behaviour: fail-closed HTTP parser rejection before application routing. No envelope finding proposed for this request. |
| Related source check: `SECURITY.PAYLOAD.TOO_LARGE` has no error-registry entry | Yes: the HTTP test obtains the actual 413 and `registryEntryFor` returns null | HIGH, `general` (wire-contract break) | SECURITY_SPEC §4 / SEC-ERR-AC-001; feature 25 FR-001/FR-002; INV-VERIFY-068 | Defect: propose extending SEC-028's unregistered-error family, not a new SEC-031. Full duplicate comparison remains unverified. |

## Why the CORS omission is not a defect

`backend/src/app-setup.ts:120` configures credentialed CORS with an explicit
request-header list (`:139–148`) that omits `X-BP-CSRF`.
`backend/src/common/api-authority-cors-policy.helper.ts:86–108` restricts that
credentialed grant to the exact BFF origin while BFF sessions are enabled;
other configured origins do not acquire cookie authority.

ADR-005 decision 5 (`docs/architecture/ADR/ADR-005-WEB-SESSION-BFF.md:51`)
requires a same-origin `/api` route before cookie authentication. Decision 6
and AUTH-WEB-AC-004 require Origin/Fetch Metadata/session-bound CSRF checks and
denial of cross-site misuse, not successful cross-origin unsafe requests.
SECURITY_SPEC §1.3 (`:159–174`) repeats this contract. INV-SEC-078
(`PLATFORM_INVARIANTS_SPEC.md:8229–8239`) expressly forbids a portal request
whose origin differs from its page's.

A same-origin request does not acquire a cross-origin preflight obligation
because it has a custom CSRF header. Manually sending OPTIONS with the same
Origin observes the allow-list; it does not reproduce a supported portal
failure. Withholding cross-origin use of that header is compatible with the
defensive boundary. It is not a replacement for the backend's Origin/CSRF
checks, nor proof that this omission was deliberately designed as a control.
No CORS allow-list expansion or failing test is justified by this claim.

## Which component answers the error requests?

### Oversized JSON: application middleware, not the reverse proxy

`backend/src/app-setup.ts:193–199` mounts `createBodyCapMiddleware()` before
the 10 MiB transport parsers. `body-cap.middleware.ts:18` sets the default to
1,048,576 bytes. The test payload `JSON.stringify({s: 'x'.repeat(cap)})` is
1,048,584 bytes, just over that cap, not a test of an exact-cap rejection.

`body-cap.middleware.ts:82–85` invokes Express/body-parser under that cap;
`:93–100` catches `entity.too.large`/413 and calls `tooLarge` (`:57–70`). That
function directly calls `res.status(413).json(...)`, returning the exact
code/message/meta shape observed at staging. It neither throws nor calls the
global error filter, so later Nest guards, pipes, interceptors and handlers do
not run. `LoggingInterceptor` assigns request IDs only on interceptor entry
(`common/interceptors/logging.interceptor.ts:37–56`). The global filter's
fallback correlation/header and registry stamping (`common/filters/http-exception.filter.ts:282–323`)
are bypassed too. `common/common.module.ts:39–42` registers that filter globally;
this is not explained by a missing production filter.

The staging Caddy route (`deploy/selfhost/staging/Caddyfile.staging:72–77`)
proxies API requests; it does not define this response or the JSON cap. A
`via: 1.1 Caddy` header alone would not identify the originator; the matching
source implementation and real Nest HTTP reproduction do.

The response is missing `message_key`, `correlation_id`, `envelope_version`,
`retryable`, `retryability`, `reconciliation`, `client_transition`, and
`request_id`, as well as `x-request-id`. The TypeScript decoder falls back to
`unknownCode/unavailable` when no `client_transition` exists
(`packages/shared/src/api/error-envelope.ts:238–241`). This is more than a
logging-only issue, so INV-VERIFY-068's HIGH wire-contract category applies.
It is not an auth/session bypass just because the reproduced URL is login.

SECURITY_SPEC §4 defines the canonical typed error contract and request
correlation, with SEC-ERR-AC-001 demanding one exhaustive envelope. Feature 25
FR-001..003 specifies the registry binding and correlation-bearing failures;
feature 53 FR-007 adds the correlation-bearing typed validation contract.
The current additive envelope-v1 implementation, not a hand-invented final
schema, is the regression target: `error.request_id == error.correlation_id ==
x-request-id`, with registry metadata beside the legacy shape. The spec's
ultimate §4 example is not claimed implemented by these tests.

No dedicated PLATFORM_INVARIANTS clause was found mandating a canonical JSON
body or `x-request-id` for every reverse-proxy or pre-HTTP-parser rejection.
INV-SEC-005 is a redaction invariant, not that missing mandate. INV-VERIFY-066
requires reproducing artifacts; INV-VERIFY-068 fixes severity. Do not invent
an invariant or extend an application-level guarantee to invalid transport.

### Malformed escape: proxy listener HTTP parser, before Nest/Express

The sole malformed request forced HTTP/1.1 and preserved `/api/v1/%zz`.
Its full answer is `HTTP/1.1 400 Bad Request`, `Content-Type: text/plain;
charset=utf-8`, `Connection: close`, and `400 Bad Request`. It has neither
Caddy's normal handler headers nor `via`, date, or an application envelope.
This is consistent with Caddy's Go HTTP listener rejecting an invalid escaped
request target before the Caddy handler/reverse-proxy route runs, not a Nest
controller or the Express JSON body parser. The checked-in Caddy route has no
application error mapper for such a parser failure. Exact deployed Go/Caddy
versions and their source were not inspected; the pre-handler attribution is
an inference from the wire boundary plus the configured topology, not a
runtime stack trace.

There is no valid application operation to correlate at that point. Feature
25 FR-005 specifically requires clients to handle intermediary/non-JSON
responses as typed unavailable/indeterminate. It does not require the HTTP
listener to parse an invalid URI and manufacture the Nest contract. The tool's
HTTP/2 stream-reset variant is not confirmed in this session because only one
malformed-escape staging request was authorized. No backend test pretending to
exercise that Caddy transport boundary was added.

## Proposed ledger changes (not applied)

### SEC-030 — provisional new entry, deduplication pending

- Title: Per-route JSON/form body-cap 413 bypasses canonical error envelope
  and correlation propagation.
- Module / category / severity: `common/security-content` / `general` / HIGH
  under INV-VERIFY-068 (`PLATFORM_INVARIANTS_SPEC.md:12927–12951`).
- Proposed state: OPEN/BINDING once admitted to the actual ledger; NOT CLOSED,
  NOT fixed, and not a hand-edit to canonical lifecycle state.
- Clause: SECURITY_SPEC §4, SEC-ERR-AC-001; BP-ERROR-CONTRACT-001, feature 25
  FR-001..003; feature 53 FR-007's correlation-bearing validation contract.
- Affected routes: body-parsed API requests reaching the shared cap middleware,
  including POST `/api/v1/auth/web-session/login`; JSON/`+json` and urlencoded
  paths use the same `tooLarge` writer. Do not claim raw provider callbacks or
  multipart uploads share this writer: those have separate parsers/limits.
- Current impact: unauthenticated staging request receives HTTP 413 and is
  rejected before a domain effect, but loses correlation and typed client
  transition. Activation impact: the same shared bootstrap writer is mounted
  independently of the product handler's eventual release admission.
- Evidence: `reproduction.jsonl`, probe `oversize-login`; source
  `backend/src/common/security-content/body-cap.middleware.ts:57–100`;
  `regression-verified.log` proves missing fields and undefined request-id.
- Regression artifact:
  `backend/src/common/security-content/artex-body-cap-envelope.http.spec.ts`,
  tests named `SEC-030 proposed EXPECTED RED` (envelope and correlation).
  SHA-256: `caee494a078772e1153c8d6c497eb28d778ff48f229701c347a76764f30c05bc`.
- Follow-up, not performed: route this refusal through the canonical
  error/correlation boundary without weakening the body cap, redaction or
  pre-handler refusal; test fresh/supplied IDs and shared parser call paths.
  Retain the passing cap/redaction checks and obtain a real RED→GREEN/revert
  proof before closing. Detection: `input.payload_too_large` currently exists,
  but is not a replacement for the missing request-level envelope.

### SEC-028 — proposed extension, not a second new registry finding

The task describes SEC-028 as the Strix unregistered BFF error-key finding.
Add `SECURITY.PAYLOAD.TOO_LARGE` as another HTTP-reachable unregistered error
code, rather than allocate SEC-031 for the same registry-completeness family.
The original entry's exact code, breadth, status and severity were not supplied;
this is a conditional extension for the ledger owner to reconcile, not a claim
that the original finding was inspected.

- Clause: SECURITY_SPEC §4 / SEC-ERR-AC-001; feature 25 FR-001/FR-002.
- Category / extension severity: `general` / HIGH (wire-contract break,
  INV-VERIFY-068); do not silently downgrade or overwrite the existing entry.
- Route/evidence: the same observed login 413; the code exists in `ErrorCode`
  and `ERROR_STATUS_MAP` (`common/errors/error-codes.ts:1627,2997`), but neither
  the registry rows nor aliases bind it. Enum/status-map membership is not an
  error-registry entry.
- Regression: the `SEC-028 proposed extension EXPECTED RED` HTTP test first
  asserts the real response code/status, then fails because
  `registryEntryFor(ErrorCode.SECURITY_PAYLOAD_TOO_LARGE)` is null. Same test
  artifact/hash as above. A second HTTP request inside the test fixture is not
  a new staging probe.
- Follow-up, not performed: register an explicitly reviewed safe binding, or
  use an already approved equivalent code if the contract permits it. Fixing
  only the envelope bypass does not make this code registered; fixing only
  registration does not add the absent envelope/header fields.

No entry is proposed for the CORS omission or invalid-URI transport rejection.
The missing full ledger prevents a definitive non-duplicate claim for SEC-030
and a verified edit to SEC-028. Repository searches found SEC-005/SEC-010
references in invariants, not the SEC-001..029 ledger. Searches for SEC-028 and
SEC-029 outside these new artifacts found only unrelated INV-SEC identifiers.

## Regression results and verification limits

All Jest invocations were file-scoped and capped at `--maxWorkers=3`.
Commands and complete outputs are retained, including unsuccessful setup runs.

- `regression.log` / `preservation.log`: the initial commands did not execute
  tests: `Cannot find module 'tslib'`. These are NOT defect reproductions.
  The documented workspace workaround sets `NODE_PATH` to the installed
  `node_modules/.pnpm/tslib@2.8.1/node_modules`; no package/install was changed.
- `regression-verified.log`: the corrected focused HTTP run exits 1 with
  `Tests:       3 failed, 1 passed, 4 total`. The malformed-JSON control passes
  through the same bootstrap/filter; the three explicitly named EXPECTED RED
  cases fail on missing envelope fields, missing `x-request-id`, and a null
  registry binding. These are ordinary failing tests, not inverted assertions,
  skipped tests, expected-failure wrappers or production changes.
- `preservation-verified.log`: existing body-cap and error-envelope suites
  report `Test Suites: 2 passed, 2 total` and `Tests:       11 passed, 11 total`.
  Their intentional redacted-error/unknown-code log output is retained.
- `lint.log` records one initial formatting error. After a formatting-only
  patch, the exact new spec's ESLint command exits zero
  (`lint-verified.log`: `lint_exit_code=0`).
- SHA-256 of `regression-verified.log`:
  `8a83b9b654e73b56e489c6a615568c8135216f9f1b50db1ecf03a46dd6d360f3`.
  SHA-256 of `reproduction.jsonl`:
  `63204b33388a12e52cbed29082c7b9b81ae67bdce15a5781497a4216fe96d6fe`.
  SHA-256 of `preflight.log`:
  `6ce1078e0dd7c2d00c5b718b7014d1183290344c7cee33aaae17b90e234ce851`.
- The new fixture uses real Nest/Express parsers, `configureApp`, and
  `HttpExceptionFilter`, with only a synthetic domain endpoint. It is not a
  provider/browser journey, whole-AppModule or canonical backend receipt.
  No production fix, typecheck/build, full backend suite, mutation-restoration
  PASS, ledger closure, release readiness or production behavior is claimed.
- `python3 -B docs/evidence/defense-scans-20261207/artex-qwen/verify-evidence.py`
  checks the retained wire responses, actual diagnostic result lines and all
  four recorded SHA-256 bindings without sending more requests. It exits zero
  with `EVIDENCE_CHECK: retained outputs and all four recorded SHA-256 bindings
  agree`. This is evidence consistency only, not a passing application gate.

## Proposed tracker row T01 text

T01 | ARTEX local-Qwen staging-B triage | PARTIAL — all three authorized probes
reproduced their wire observations. CORS omission is expected under ADR-005 /
INV-SEC-078, and the malformed-escape HTTP/1.1 400 is a pre-application parser
refusal (HTTP/2 reset not retested). One HIGH wire-contract defect: provisional
SEC-030, shared body-cap 413 bypasses canonical envelope/correlation; propose
adding unregistered SECURITY.PAYLOAD.TOO_LARGE to SEC-028, not SEC-031. Real
Nest HTTP regression: 3 intentionally failing cases and 1 passing control;
existing body-cap/envelope checks: 11 passed; new-spec lint exits 0. Production
code unchanged. Full SEC-001..029 duplicate check and ledger/tracker admission
remain blocked until the orchestrator supplies the ledger inside the permitted
workspace. Evidence: docs/evidence/defense-scans-20261207/artex-qwen/TRIAGE.md.
