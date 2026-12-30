# SEC-030 / SEC-028 payload-code extension — local fix round

Scope: the CTO's 2026-12-07 fix authorization supersedes the provisional
deduplication question in the historical ARTEX T01 triage. SEC-030 owns the
body-cap envelope bypass; only SECURITY.PAYLOAD.TOO_LARGE is added to the
registry here. No canonical lifecycle/ledger state is edited.

Specification: BP-ERROR-CONTRACT-001 FR-001..003, feature 53 FR-007, feature 79
FR-015, SECURITY_SPEC §4 / SEC-ERR-AC-001. The refusal must retain the unchanged
route cap, HTTP 413 and public code, and use the canonical filter's complete
envelope, correlation and response headers. Unsupported parser charset/encoding
must remain a safe application refusal, not an internal 500.

These are bounded local HTTP fixtures, not AppModule/provider journeys,
canonical backend coverage, code-convergence or deployment evidence. Logs
without an `r2-` prefix were inherited from round 1; only the `r2-` results
below were executed in this round.

The committed `round-2-command-evidence.json` bundles the raw `r2-*.log` outputs
named below, including the expected mutation failures and the intermediate
listener-probe failure. Individual `.log` files remain local because the
repository ignores that extension. JSON escaping preserves their original
whitespace without introducing trailing whitespace into the diff.

## Implementation and sibling sweep

- `body-cap.middleware.ts` delegates 413 and parser-owned 415 refusals to
  `HttpExceptionFilter` using `DomainException`, rather than serializing a
  second envelope. The 1,048,576-byte default and 10,485,760-byte transport
  ceiling are unchanged.
- The JSON parser now matches the middleware's existing `application/*+json`
  classification. The suffix-media mutation demonstrates that omitting this
  match allowed an oversized body to reach the domain probe instead of being
  capped.
- `SECURITY.PAYLOAD.TOO_LARGE` alone gains a registry row and
  `error.security.payload_too_large` message key. No other registry code is
  added. The unregistered-code debt baseline is tightened from 1130 to the
  measured 1129; the existing equality test is unchanged and passes.
- Merge coordination: `ops/def-strix-qwen-20261207` owns the other SEC-028/029
  registrations. Recompute the combined unregistered-code count after merging
  both branches; do not retain either branch's standalone count without
  measuring.
- Malformed JSON already passes through Nest's canonical error path: the
  original 400 control remains intact. Unsupported charset and content encoding
  now produce safe 415 envelopes rather than falling through to 500. Unhandled
  `text/plain` still passes through; this is not a new blanket content-type
  denial.
- An application-admitted 4096-character path produces a canonical 404. The
  local Node HTTP listener rejects both a 32 KiB request target and a 32 KiB
  header with an empty 431 before Express/Nest runs: no application handler,
  content type or request-id header. Those listener-owned responses are outside
  the application envelope. Proxy-owned 414/431 or other transport refusals are
  likewise outside this boundary; no proxy/live-system probe was performed here.
- Existing provider-callback raw parsers were inspected: their parser failures
  deliberately continue without a body to the provider signature verifier,
  rather than writing their own HTTP refusal. They are not replaced by a generic
  parser envelope in this fix.

## Reproduction and mutation evidence

All Jest commands use explicit `--runTestsByPath` and `--maxWorkers=2`. Each log
records the command. Mutation runs restore the defect in production code, leave
assertions intact, and are expected to exit 1; their separately recorded
restored runs exit 0.

| Fix                          | Expected failing mutation     | Failure                                                          | Restored proof                                        |
| ---------------------------- | ----------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------- |
| 413 envelope                 | `r2-mutation_413.log`         | `6 failed, 8 passed, 14 total`; missing canonical fields/header  | `r2-restored_413.log`: 14 passed; exit 0              |
| Unsupported charset/encoding | `r2-mutation_415.log`         | `2 failed, 12 passed, 14 total`; expected 415, got 500           | `r2-restored_415_raw_listener.log`: 14 passed; exit 0 |
| JSON suffix streaming cap    | `r2-mutation_json_suffix.log` | `1 failed, 13 passed, 14 total`; expected 413, got handler's 400 | `r2-restored_json_suffix.log`: 14 passed; exit 0      |
| Payload registry row         | `r2-mutation_registry.log`    | `1 failed, 13 passed, 14 total`; registry lookup returned null   | `r2-restored_registry.log`: 14 passed; exit 0         |

The first round-2 ratchet run demonstrated the stale baseline (`Expected: 1129`,
`Received: 1130`, exit 1) before the authorized update. `r2-ratchet_final.log`
proves both ratchet assertions pass afterward.

One intermediate restored run (`r2-restored_415.log`) encountered
`read ECONNRESET` in the new listener-owned-header probe. The test now observes
the complete raw TCP response through EOF instead of relying on Supertest's
HTTP-client lifecycle for a connection the listener closes early. It still
requires the exact 431 status, no request-id/content-type headers, an empty body
and zero domain calls. No existing assertion was weakened or removed. Three
subsequent fresh-process final HTTP runs (`r2-http_final_1.log` through
`r2-http_final_3.log`) each passed all 14 tests with exit 0.

An early diagnostic command omitted `NODE_PATH` and could not resolve `tslib`;
subsequent commands use the prepared workspace path. Another diagnostic command
named a nonexistent `error-contract.registry.spec.ts`; the corrected run uses
the discovered `error-contract-rows.spec.ts`. Neither failed invocation is
counted as a passing check.

## Final local checks

- `r2-related_tests_final.log`: 8 suites / 100 tests passed; exit 0. Includes
  the HTTP regression, standalone Express caps, canonical filter/headers,
  registry publication and debt ratchet.
- `r2-body_cap_sibling_controls.log`: 2 suites / 57 tests passed; exit 0.
  Existing global-control and parser-order/cap-preservation tests are unchanged.
- `r2-typecheck.log`: production `tsc -p tsconfig.build.json --noEmit`; exit 0.
- Changed TypeScript files were formatted with `npx prettier --write` before
  scoped `eslint --max-warnings=0`; `format_and_eslint_final exit_code=0` in the
  command transcript.
- `r2-spec_traceability.log`, `r2-tenancy_invariants.log`,
  `r2-openapi_breaking.log`, and `r2-openapi_response_schemas.log`: all exit 0.
  These checks retain their existing debt/exception catalogues; they are not
  zero-debt claims.
- `r2-openapi_freshness.log`:
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`;
  exit 0. This gate builds a fresh production graph using the canonical exporter
  and placeholder environment. There is no OpenAPI schema/catalogue diff to
  regenerate into SDKs.
- `r2-shared_ts_projection.log`: generated TypeScript operation projection
  matches OpenAPI; exit 0. `git diff --quiet -- backend/openapi.json packages`
  also exited 0. No generated client file was hand-edited.

No canonical lifecycle state is advanced. Full backend coverage and release
admission remain the orchestrator's canonical verification responsibility, not a
conclusion from these bounded runs.
