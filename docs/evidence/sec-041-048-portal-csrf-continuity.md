# SEC-041 / SEC-048 verifier follow-up: portal CSRF continuity

Scope: independent verifier findings against `be418f2773`, on the assigned
`fix/sec-041-048-backup-code-handle-rotation-20261210` branch. This receipt
records local regression evidence only, not release, deployment or live-provider
approval.

## Requirement and change

ADR-005 AUTH-WEB-AC-004 requires a valid same-origin request to succeed while
stale CSRF remains refused. BFF_SESSION_STORAGE_SPEC, MFA assurance transition
(INV-SEC-216), already requires deriving the replacement handle's proof from
no-store session status. The missing portal continuation is now explicit in that
clause and its feature-boundary table.

`verifyMfaFactor` and `elevateBffSession` await the same bounded, cookie-only
`GET /api/v1/auth/web-session/status` transport and validate its existing
browser-safe projection before installing the new in-memory proof and reporting
success. Failed or malformed status clears the old proof and reports the mapped
failure, without replaying the TOTP request. A revoking replacement clears the
proof and does not read status. MFA DTO projections were extracted unchanged to
`bff-mfa-projections.ts` to keep the formatted ceremony client below 300 lines;
its existing public exports are preserved.

## Test-first reproductions and mutations

The two continuity tests were added before production edits. The fetch fixtures
model cookie rotation, derive status from the current handle and reject a later
unsafe request unless its actual CSRF header matches that handle. They exercise
the real portal ceremony and HTTP wrappers; they are not a browser or
live-server integration. The already-accepted Nest/PostgreSQL HTTP proof was
rerun separately.

Verification probe command:

`pnpm --filter @brightpath/portal exec vitest run src/lib/web-session/us-42-1-mfa-ceremony-via-bff.test.ts --no-coverage --maxWorkers=2 --reporter=verbose -t 'verification rotation continuity'`

- Before fix:
  `VERIFICATION_CONTINUITY rotation=true result={"ok":false,"failure":"rejected"} statuses=200,403 csrfCurrent=false`;
  `VERIFICATION_BASELINE_RC=1`.
- Fixed:
  `VERIFICATION_CONTINUITY rotation=true ok=true statuses=200,200,200 csrfCurrent=true`;
  `VERIFICATION_FIXED_RC=0`.
- Mutation: remove only verification's post-success re-derivation. Same command:
  `VERIFICATION_CONTINUITY rotation=true ok=false statuses=200,403 csrfCurrent=false`;
  `VERIFICATION_MUTATION_RC=1`.

Purpose-step-up probe command:

`pnpm --filter @brightpath/portal exec vitest run src/lib/web-session/fr-014-biometric-no-elevation.test.ts --no-coverage --maxWorkers=2 --reporter=verbose -t 'step-up rotation continuity'`

- Before fix:
  `STEPUP_CONTINUITY rotation=true result={"ok":false,"failure":"rejected"} statuses=200,403 csrfCurrent=false`;
  `STEPUP_BASELINE_RC=1`.
- Fixed:
  `STEPUP_CONTINUITY rotation=true ok=true statuses=200,200,200 csrfCurrent=true`;
  `STEPUP_FIXED_RC=0`.
- Mutation: remove only purpose-step-up's post-success re-derivation. Same
  command:
  `STEPUP_CONTINUITY rotation=true ok=false statuses=200,403 csrfCurrent=false`;
  `STEPUP_MUTATION_RC=1`.

Both mutations were restored. The final module run below reruns both probes and
all added failure/delay/revocation cases without name filtering.

## Decisions taken and existing assertions

- Reuse validated no-store status, not refresh or another TOTP attempt,
  consistent with ADR-005 AUTH-WEB-AC-004 and BFF_SESSION_STORAGE_SPEC's
  assurance transition.
- Add behavioural cases to the two existing auto-discovered Vitest files; no new
  test file, gate, threshold, baseline or migration registration is needed.
- Extend the existing INV-SEC-216 clause and feature-boundary row additively;
  the invariant specification was not formatted.
- `apps/portal/src/lib/web-session/fr-002-reauth-passkey-bff-mode.test.ts:163`:
  total fetches 1 -> 2, with an added assertion that exactly one request is POST
  and the second request is status. The original no-replay intent is preserved.
  Its status fixture is valid only after elevation, preserving the other tests'
  no-session fixture and every original outcome assertion.
- Existing verify/elevate success fixtures now answer the additional status
  read; no successful-result, body-shape or denial assertion was removed.

## Same-shape sweep and limits

- `MfaCeremonyPanel.tsx:112` and `:245` await the corrected verification and
  elevation clients before their next enrolment/replacement continuation.
- `SignInMfaStep.tsx:101-120` already awaits `refreshStatus` after sign-in
  challenge; `:135-137` runs that confirmation before its success callback. Its
  existing sign-in suite was included in the focused module run.
- `bff-session-client.ts:153-163` and `:188-207` already accept login/refresh
  through the status-backed core wire and replace their in-memory proof.
- Remaining legacy surface, not claimed repaired by this bounded follow-up:
  `components/auth-ceremonies/mfa/ProviderMfaCeremony.tsx:74-88` does not read
  status in its verification callback. Its enrol/replace/remove transport still
  targets native `/auth/mfa/*` paths (`mfa-transport.ts:57-58,83-91`), unlike
  the corrected cookie-session enrolment surface. Native/legacy surface
  migration is not established by these two fixes; the native cookie-refusal
  proof stays intact.

## Local verification

- `pnpm --filter @brightpath/portal exec vitest run src/lib/web-session src/components/web-session src/components/auth-ceremonies/mfa/us-05-4-sign-in-challenge.test.tsx --no-coverage --maxWorkers=2 --reporter=dot`
  returned `Test Files  25 passed (25)`, `Tests  205 passed (205)`,
  `PORTAL_MODULE_SUITES_RC=0`.
- `node --test --test-concurrency=1 scripts/cross-repo-contracts/auth--bff-mfa.pglite.test.mjs`
  returned `ACCEPTED_BACKEND_HTTP_RC=0`; its existing 20-scenario assertion
  remains.
- `NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 pnpm --filter @brightpath/portal typecheck`
  returned `portal typecheck: 0 errors (baseline 0, syntax-class 0)` and
  `PORTAL_TYPECHECK_RC=0`.
- From `backend`,
  `NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 npx tsc -p tsconfig.build.json --noEmit`
  returned `BACKEND_TYPECHECK_RC=0`.
- The production Vite configuration was built through `runPortalProductionBuild`
  in a fresh scratch working directory, with `envDir: false` and a closed
  placeholder-free build environment, so the configuration's explicit
  environment lookup could not read repository dotenv files. It returned
  `PORTAL_ISOLATED_BUILD_RC=0`; output is at
  `/Users/milto/.hermes/cache/scratch/sec041-portal-build-JAtqvr/dist`. Rollup's
  non-fatal dependency annotation notices remained visible; this is
  production-configuration compilation evidence, not production configuration or
  deployment approval.
- Changed TypeScript files were formatted with the repository Prettier options;
  `npx eslint` on all seven changed TypeScript files, `--max-warnings=0`,
  returned `CHANGED_ESLINT_RC=0`.
- Spec traceability, tenancy invariants and behavioural proofs returned
  `SPEC_TRACEABILITY_RC=0`, `TENANCY_INVARIANTS_RC=0`,
  `BEHAVIOURAL_PROOFS_RC=0`.
- Ratchet maintenance, gate floors and R122 wiring returned
  `GATE_REGISTRATION_RC=0` (wiring: `pass 48`, `fail 0`). Portal vacuous-test
  ratchet returned `PORTAL_VACUOUS_RC=0` with its unchanged baseline.
- OpenAPI freshness returned
  `PASS: backend/openapi.json exactly matches a fresh deterministic export` and
  `OPENAPI_FRESHNESS_RC=0`. Breaking/response-schema checks returned
  `OPENAPI_CONTRACT_RC=0`. No controller, DTO or OpenAPI change was needed here.
- The required self-check includes the same-shape sweep, registration, caps,
  suppression scan, lint and mandatory static gates. The measured branch-added
  suppression count was `BRANCH_ADDED_SUPPRESSIONS=0`; the invariant diff
  against origin/dev contains only added lines. The final mandatory static
  battery returned `FINAL_STATIC_SELF_CHECK_RC=0`. Changed portal files are at
  most 291 physical lines; the invariant-spec diff returned
  `INVARIANT_SPEC_REMOVED_LINES=0` and the full working comparison returned
  `WORKING_BRANCH_ADDED_SUPPRESSIONS=0`.

Full backend, portal and Flutter suites: NOT RUN (orchestrator). The focused
portal modules and existing isolated PostgreSQL HTTP proof are the executed
behavioural scope, not full-suite or release evidence.
