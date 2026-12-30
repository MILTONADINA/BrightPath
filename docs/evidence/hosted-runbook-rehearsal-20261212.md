# P8 verification and hosted rehearsal boundary — 2026-12-12

HOSTED RUNBOOK: NOT RUN. Part A has focused local verification; Part B is
BLOCKED by conflicting worker authorization. First school is NOT REACHED. This
is not a replacement for the actual
[2026-12-10 rehearsal](hosted-runbook-rehearsal-20261210-b.md).

## Inputs and authority

- Assigned worktree:
  `/Users/milto/Projects/BrightPath-runtime/work/w-l3-p8-1212`.
- `git branch --show-current`, exit 0:
  `fix/bff-passthrough-release-gate-20261212`.
- `git rev-parse HEAD`, exit 0: `52ba7c168c186a6832fcf2b4b8672a27d3f1ec3b`;
  initial `git status --short`, exit 0, had no output.
- Read the entire prior evidence record, especially P8, then ran
  `git show 52ba7c168c`, exit 0. The response-ownership helper and emitting
  guard were inherited WIP, not newly authored in this session.
- New changes keep the emitting guard installed during JSON encoding and the
  final fence, add the helper to measured TCB modules, add real-controller HTTP
  regressions/attacks, and correct INV-AUTHZ-043.
- No endpoint, DTO, generated client, migration, threshold, ratchet or existing
  spec was edited. No full backend suite or canonical verification runner ran.

## Scope stop before Part B

The worker prompt's rule 5 says, verbatim:

> Work only inside /Users/milto/Projects/BrightPath-runtime/work/w-l3-p8-1212.
> You may change only paths matching these globs (relative to the repo root):
> backend/src/**, backend/scripts/**, docs/**, deploy/**, scripts/**. Any other
> path is a violation.

Part B instead requires a new `bp-job-l3-rehearsal4-<random>` project following
[HOSTED_RUNBOOK.md Appendix A](../deployment/HOSTED_RUNBOOK.md#appendix-a-external-only-rehearsal-materializer-and-command-recorder).
Step 2 explicitly requires an external `rehearsal.mjs`, not a repository file;
the materializer rejects a path under the repo (`HOSTED_RUNBOOK.md:1011-1018`).
The practice generator independently rejects roots inside a Git tree
(`deploy/selfhost/practice/gen-practice-release-root.mjs:72-91`). Rule 6 also
forbids "any migration apply", whereas Part B requests replay on its new DB. No
exception resolving those worker restrictions is explicit in the rules.

A read-only scope check was run from the authorized worktree:

```sh
python3 -c 'from pathlib import Path; import sys; root=Path.cwd().resolve(); required=root.parent / "bp-job-l3-rehearsal4-<random>" / "rehearsal.mjs"; outside=not required.is_relative_to(root); print("REHEARSAL_SCOPE_CHECK required_external_materializer="+str(required)); print("REHEARSAL_SCOPE_CHECK outside_worker_root="+str(outside).lower()); sys.exit(2 if outside else 0)'
```

Exit 2; exact decisive lines:

```text
REHEARSAL_SCOPE_CHECK required_external_materializer=/Users/milto/Projects/BrightPath-runtime/work/bp-job-l3-rehearsal4-<random>/rehearsal.mjs
REHEARSAL_SCOPE_CHECK outside_worker_root=true
```

This is an authorization/scope check, NOT a product error or an attempted Docker
rehearsal. No external directory was allocated, no credentials were generated,
no Docker project was started, and no migration was applied. The `<random>` text
is an unallocated path template, not a claimed project identifier. The runbook's
existing rehearsal-3 prefix was not changed merely to bypass scope. The
owner/orchestrator must explicitly authorize the external materializer and its
generated files, and migration replay on the exact fresh project, before Part B
can run. An in-repository substitute would violate the runbook's custody
boundary and is not used.

## Part A: commands, results and limits

Heavy commands were preceded by
`python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600`;
every observed result was `OK level=1 ...`. Heavy consumers used `nice -n 10`.
Jest used `--maxWorkers=3`, not the mutually exclusive combination of
`--runInBand` and `--maxWorkers` requested in the prompt. Commands below are
relative to `backend/` unless stated otherwise.

| Check                                                 | Actual command (after memory guard where applicable)                                                                                                                                        | Exit and decisive line                                                                                                                   |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Initial WIP typecheck                                 | `NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit -p tsconfig.json`                                                                                                      | 0, no TS errors                                                                                                                          |
| Initial preservation discovery                        | `nice -n 10 npx jest --maxWorkers=3 --testPathPatterns='release-authority/\|auth/web-session/'`                                                                                             | 1; `Test Suites: 1 failed, 75 passed, 76 total`                                                                                          |
| Preservation run 1, restored guards                   | Same Jest command                                                                                                                                                                           | 0; `Test Suites: 79 passed, 79 total`; `Tests:       1284 passed, 1284 total`; `P8_PRESERVATION_RUN_1 PASS`                              |
| Preservation run 2, fresh process                     | Same Jest command                                                                                                                                                                           | 0; `Test Suites: 79 passed, 79 total`; `Tests:       1284 passed, 1284 total`; `P8_PRESERVATION_RUN_2 PASS`                              |
| Actual BFF/ceremony sibling run 1                     | `nice -n 10 npx jest --maxWorkers=3 --testPathPatterns='auth/bff-web-session\|auth/web-ceremonies/'`                                                                                        | 0; `Test Suites: 40 passed, 40 total`; `Tests:       446 passed, 446 total`; `P8_BFF_SIBLINGS_RUN_1 PASS`                                |
| Actual BFF/ceremony sibling run 2                     | Same sibling command, fresh process                                                                                                                                                         | 0; `Test Suites: 40 passed, 40 total`; `Tests:       446 passed, 446 total`; `P8_BFF_SIBLINGS_RUN_2 PASS`                                |
| Final typecheck after fixture fixes                   | `NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit -p tsconfig.json`                                                                                                      | 0; `P8_TYPECHECK_FINAL PASS tsconfig.json`                                                                                               |
| Focused restore run                                   | `nice -n 10 npx jest --maxWorkers=3 --testPathPatterns='adr007-passthrough\|adr007-response-ownership\|release-authority-gate.helper.cov\|adr007-cross-instance-fence\|tcb-import-closure'` | 0; `Test Suites: 6 passed, 6 total`; `Tests:       52 passed, 52 total`; `P8_RESTORED_REGRESSION PASS`                                   |
| ESLint, all eight P8 TS files including inherited WIP | `nice -n 10 npx eslint <explicit eight-file list> --max-warnings=0`                                                                                                                         | 0; `P8_ESLINT PASS zero warnings`                                                                                                        |
| Spec traceability, repo root                          | `nice -n 10 node scripts/check-spec-traceability.mjs`                                                                                                                                       | 0; `spec traceability: 470 clauses, 107 gates, 455 mechanical, 13 PROCESS, 0 UNENFORCED, 468 falsifiable / 0 not, 468 justified`; `PASS` |

The literal directory `backend/src/auth/web-session` does not exist (file tool
returned `File not found`). The second pair of runs therefore explicitly covers
the actual BFF web-session files and `auth/web-ceremonies/`; no empty directory
match is presented as BFF coverage. Both named existing preservation specs were
included in the release-authority runs and the focused restore run, untouched.

The initial failure was the unchanged TCB closure assertion:

```text
release-authority-response-ownership.helper <- release-authority-gate.helper, release-authority-fence.interceptor
```

The helper is now measured in `FENCE_READER_OPERATION_GATE`, rather than added
to the shrink-only unmeasured allowlist. This changes that component's digest; a
real deployment needs a newly reviewed owner-signed root/pins. No owner receipt
was created or altered.

New-test bring-up failures were retained in the session log: missing
`AbuseBudgetService` wiring; an assertion using the unnested rather than shipped
nested BFF error code; synthetic sibling catalogue omissions; fixture callable
and nullable-bound TS errors; and four `require-await` errors. These were fixed
in new test/fixture code only. The inherited WIP itself initially typechecked.
Sibling test warnings about provider-revoke outbox/drain and unfamiliar-address
ceiling were visible; those suites still returned exit 0. They are not claimed
as live provider/drain success.

### Real-controller and hostile HTTP evidence

`adr007-passthrough-bff.http.spec.ts` uses the actual `BffWebSessionController`,
real production-mode release guard/gate/fence, real BFF HTTP policy/intake, and
Nest/Express sockets. Provider/session lifecycle and signed authority snapshots
are explicit doubles. It pins login's Nest passthrough metadata to exactly
`true`; checks opaque subject reference plus CSRF only, cookie flags, refresh
rotation and CSRF refusal, logout's 204/clear cookie, `RESPONSE_BOUND_EXCEEDED`,
and missing bound refusal before lifecycle execution. This is not a
database/provider/browser journey.

`adr007-passthrough-ceremonies.http.spec.ts` runs the actual elevation, MFA
challenge/factor, and enroll/replace/verify controllers through the real
gate/fence/intake. Its extra admission adapters are deliberately SYNTHETIC,
response-test-only definitions and signed fixture enablement. They do not
install the absent production prerequisite adapters or establish an authorized
live elevation. Supabase authentication and downstream ceremonies are doubles.

`adr007-response-ownership.spec.ts` checks real HTTP responses and real socket
writes at the moment of denial. Handler-owned `@Res()` is refused by the gate,
and independently by the fence with stage two explicitly bypassed only in that
defense-in-depth test. Returned `StreamableFile` is destroyed and refused after
admission. Passthrough attempts to write/end/writeHead/flushHeaders/send interim
headers, caught refusals, and `toJSON` emission are refused before any handler
byte. The typed error response is allowed to emit afterwards; "zero bytes" means
zero HANDLER bytes before denial, not an impossible byte-free HTTP 503. A gate
cannot predict the value returned by a handler or its runtime write attempt:
static raw ownership refuses at both checks, runtime emissions and returned
streams refuse at the output fence. Every attack asserts the actual
release-denial signal.

### Mutation proofs (expected RED, each restored)

| Mutation                                                                               | Actual Jest command after memory guard                                                                                                                       | Exit; decisive output                                                                                                                                                                                                                                    |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gate site treats passthrough as raw (`usesRawResponse` returns ownership != FRAMEWORK) | `nice -n 10 npx jest --maxWorkers=3 --runTestsByPath src/release-authority/adr007-passthrough-bff.http.spec.ts`                                              | 1; `Received` included `1: "release_authority_denied_total{reason=RAW_RESPONSE_ADAPTER_NOT_INSTALLED}"`; `Tests:       3 failed, 1 passed, 4 total`                                                                                                      |
| Fence site treats passthrough as raw                                                   | Same BFF command                                                                                                                                             | 1; `1: "release_authority_denied_total{reason=RAW_RESPONSE_UNFENCED}"`; `Tests:       3 failed, 1 passed, 4 total`                                                                                                                                       |
| Gate raw refusal broken (ownership == PASSTHROUGH instead of HANDLER_OWNED)            | `nice -n 10 npx jest --maxWorkers=3 --runTestsByPath src/release-authority/adr007-response-ownership.spec.ts --testNamePattern='gate refuses handler-owned'` | 1; `Expected: "release_authority_denied_total{reason=RAW_RESPONSE_ADAPTER_NOT_INSTALLED}"`; `Received: "release_authority_denied_total{reason=RAW_RESPONSE_UNFENCED}"`; `Tests:       1 failed, 13 skipped, 14 total` (selection filter, no source skip) |
| Restore WIP's premature lift before JSON serialization                                 | `nice -n 10 npx jest --maxWorkers=3 --runTestsByPath src/release-authority/adr007-response-ownership.spec.ts`                                                | 1; `expected 503 "Service Unavailable", got 200 "OK"`; `Tests:       2 failed, 12 passed, 14 total`                                                                                                                                                      |

All mutations were restored. The serialization mutation specifically reproduces
an additional WIP bug: `toJSON` could write to the socket after the guard had
already been lifted. The corrected guard remains installed through encoding and
the last durable fence (`release-authority-fence.interceptor.ts:84-98`). Direct
`res.socket` access remains an explicitly documented unobservable limit;
first-party handler review is part of this trusted computing base.

## Baseline bounds / next source-bound stop

Appendix A calls the repository generator, whose
`practice-root-core.cjs:345-364` delegates baseline construction to
`backend/src/release-authority/practice-baseline-manifest.helper.ts:79-110`.
That baseline declares `max_bytes: 1_048_576`, `chunk_bytes: 65_536` for exactly
login, refresh and logout (`:44`, `:82-96`). Elevation and MFA are NOT enabled
and have NO baseline bounds. The runbook explicitly states this exact-three
boundary (`HOSTED_RUNBOOK.md:637-646`); it does not authorize adding those
operations to the baseline. No manifest, catalogue or bound was widened.

Thus login/refresh/logout are not source-unbounded. For sibling prerequisites,
`release-authority-decision.helper.ts:90-103` can first refuse `NOT_ENABLED`,
and the installed registry still does not install RELEASE_CONTROL adapters
(`release-authority-execution-registry.helper.ts:42-43,229-235`).
`RESPONSE_UNBOUNDED` would apply if passthrough admission reached the fence
without a bound, but that is NOT a measured live failure here. No HTTP request,
response, server signal or persisted state from a fresh rehearsal exists in this
session. These are source-bound continuation risks, not a new observed P9.

## Sixteen-step disposition (Part B)

| Runbook step | Command/status                                                    | Disposition                                                      |
| ------------ | ----------------------------------------------------------------- | ---------------------------------------------------------------- |
| 1            | Git identity captured above; Docker/version prerequisites NOT RUN | PARTIAL                                                          |
| 2            | Read-only scope check, exit 2; `R init` NOT RUN                   | BLOCKED authorization conflict                                   |
| 3            | `R build`, portal build NOT RUN                                   | BLOCKED by step 2                                                |
| 4            | `R core` NOT RUN                                                  | BLOCKED                                                          |
| 5            | `R db`, `R migrate` NOT RUN                                       | BLOCKED; no migration apply authorized under worker rule 6       |
| 6            | `R buckets` NOT RUN                                               | BLOCKED                                                          |
| 7            | `R root`, root-no-proof diagnostic, `R install-root` NOT RUN      | BLOCKED; no practice or owner signature                          |
| 8            | `R backend`, `R probe`, restart/readbacks NOT RUN                 | BLOCKED                                                          |
| 9            | scheduler diagnostic NOT RUN                                      | BLOCKED; P4 neither closed nor remeasured                        |
| 10           | provider operator/bootstrap NOT RUN                               | BLOCKED                                                          |
| 11           | policy, login, step-up, control admission NOT RUN                 | BLOCKED; local HTTP regression is not a rehearsal                |
| 12           | first school provisioning NOT RUN                                 | BLOCKED                                                          |
| 13           | delivery/setup/acceptance/admin sign-in NOT RUN                   | BLOCKED; P3 not remeasured                                       |
| 14           | health/lifecycle/school smoke NOT RUN                             | BLOCKED                                                          |
| 15           | backup/restore/rollback NOT RUN                                   | Separate owner authorization still required                      |
| 16           | `R down` NOT RUN                                                  | No project/resources created; no cleanup success receipt claimed |

The three retained Edge Functions were neither served nor called on a stand-in.
No cleanup or protected-project invariance claim is made without Docker output.
No live comparison of P8 with 12-10 is available; only its local regression and
mutations have been exercised.

## Owner-only acts: exact commands, NOT RUN

The owner must supply reviewed public inputs and real signer custody. All
`PUBLIC` paths below are external, separately authorized paths, never repository
receipts. Never replace a missing owner signature with practice output.

- O1: independently install protected public root/pins for the newly measured
  build and approved target; offline root/online key custody is not a worker
  act.
- O2:
  `node backend/scripts/hosted-release-root.mjs show "$PUBLIC/boot-receipt.payload"`,
  then human
  `SIGN "$OWNER_ROOT_KEY_FILE" "$PUBLIC/boot-receipt.payload" "$PUBLIC/boot-receipt.signature"`.
- O3:
  `node backend/scripts/hosted-release-root.mjs show "$PUBLIC/artifact-manifest.payload"`,
  then human
  `SIGN "$OWNER_ARTIFACT_KEY_FILE" "$PUBLIC/artifact-manifest.payload" "$PUBLIC/artifact-manifest.signature"`.
- O4: `python3 scripts/sign-adr007-amendment-4.py show`, then only after owner
  review/pin reconciliation,
  `python3 scripts/sign-adr007-amendment-4.py SIGN --allowed-signers '<absolute-owner-allowed-signers-path>'`.
- O5:
  `node backend/scripts/hosted-release-root.mjs show-profile "$PUBLIC/baseline-profile.body.json"`,
  then human
  `SIGN "$OWNER_PROFILE_KEY_FILE" "$PUBLIC/baseline-profile.payload" "$PUBLIC/baseline-profile.signature"`;
  repeat separately for `school-profile.body.json` / `school-profile.payload` /
  `school-profile.signature`.
- O6:
  `node backend/scripts/hosted-release-root.mjs show-widen "$PUBLIC/school-widen.body.json"`,
  then human
  `SIGN "$OWNER_ROOT_KEY_FILE" "$PUBLIC/school-widen.payload" "$PUBLIC/school-widen.signature"`;
  each baseline stage/enable transition also needs its own reviewed payload.

`SIGN` is the runbook's human-only function using
`openssl pkeyutl -sign -rawin -inkey "$1" -in "$2" -out "$3"`. No show/SIGN
result in this session is claimed.

## PREFLIGHT measurements and PR #879 citation boundary

| Checklist row                                    | This session's disposition                                                                                                                                     |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gate 0 repository/branch/HEAD and inherited work | Captured; authorization conflict explicit. No overall Gate 0 PASS.                                                                                             |
| Gate 1 spec challenge                            | INV-AUTHZ-043 corrected: passthrough is not raw ownership; actual raw/streams still refuse; serialization attack added. Broader profile/spec approval PENDING. |
| Gate 2 small mutation-proven TCB                 | Focused gate/fence mutation results above; helper measured. Signed artifact/profile/runtime and production root PENDING.                                       |
| Gate 3 ADR-005 cookie/CSRF/no provider token     | Local real-controller HTTP with doubles only; production/provider/browser proof PENDING.                                                                       |
| Gate 4 generated endpoint contract               | No endpoint/DTO change; no generation/freshness claim.                                                                                                         |
| Gate 6 relevant typecheck/lint/tests/mutations   | Focused evidence above; canonical full-suite/coverage/build/security/independent review remain PENDING.                                                        |
| Gate 7 staging rehearsal/restore/rollout         | PENDING/BLOCKED, not run.                                                                                                                                      |
| Gate 8 convergence                               | PENDING; no convergence, release-ready or production-complete claim.                                                                                           |

PR #879 must cite this record as PARTIAL local P8 verification only, with the
mutation failures and restored passing outputs, the changed measured TCB, and
the explicit lack of a from-zero rehearsal. It must continue citing the actual
12-10-b record for that rehearsal's observations. It must not claim a successful
operator sign-in/step-up, first school, retained Edge serving/calls, owner
acceptance, cleanup, production approval or P3/P4 closure from this record.
