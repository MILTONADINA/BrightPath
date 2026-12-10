# P5 self-host asymmetric identity-provider signing

Status: PARTIAL / BFF SUCCESS BLOCKED. This is local implementation and isolated
integration evidence, not release activation or code convergence. The production
BFF HTTP-200 acceptance criterion is not met. No release refusal was bypassed.

## Bound scope and decisions

Baseline: `53729fe36c5838325bd446afad8e6e91f66f4bc1`, returned by
`git rev-parse HEAD` and `git rev-parse origin/dev` before edits. Work stays on
the assigned current branch. Authority: ADR-007 section 7, INV-SEC-104, and
accepted Amendment 4 point 8. JWT signing configuration is not release
authority.

DECISIONS TAKEN: generate one ES256/P-256 user-token signer through the existing
repository secret generator; retain HS256 anon/service-role credentials and the
internal verify-only HMAC entry; give the backend no shared verification secret;
keep explicit enforce and every existing release restriction. Register five
contract tests in the existing self-host gate without changing existing floors.
No backend runtime, API contract, generated projection or migration is changed.

The generated private signing JWK goes only to auth's `GOTRUE_JWT_KEYS`.
`JWT_JWKS` is an INTERNAL verification set containing the EC public verifier and
a symmetric HMAC verifier: it must never be published. The auth public endpoint
omits symmetric and private material. REST uses `PGRST_JWT_SECRET`; Storage uses
`JWT_JWKS`. Anon/service-role tokens remain HS256 signed with `JWT_SECRET`;
GoTrue verifies its service token through the retained secret/HMAC entry, REST
and Storage through the internal HMAC JWK, and the gateway compares configured
API keys. The backend's user-token verifier does not trust those service roots.
Version-bound upstream option references and the coordinated rotation/restart
procedure are in `deploy/selfhost/README.md`.

## Real throwaway-stack execution

Command:

    BP_P5_IMAGE=bp-job-p5-candidate:local nice -n 10 node deploy/selfhost/tests/asymmetric-jwt-proof.mjs

Exit: 1. Exact relevant output lines:

    P5_PROJECT project=bp-job-p5-9d6a7a385d secrets=not-printed
    P5_HTTP public-jwks status=200 asymmetric-only=true
    P5_DATABASE application_tables=0
    P5_COMMAND action=migrate exit_code=0
    P5_HTTP seed-account status=200
    P5_HTTP provider-password status=200 algorithm=ES256
    P5_HTTP rest role=service_role status=200
    P5_HTTP rest role=authenticated status=200
    P5_HTTP storage role=service_role status=200
    P5_HTTP storage role=authenticated status=200
    P5_COMMAND action=backend exit_code=0
    P5_VERIFIER asymmetric status=200
    P5_VERIFIER old_shared_secret status=401
    P5_HTTP bff-password status=503 code=none
    P5_CLEANUP containers=0
    P5_CLEANUP volumes=0
    P5_CLEANUP networks=0
    P5_BFF_SIGN_IN_BLOCKED:status=503:code=none

The verifier statuses are the shipped backend helper's results in the real
production-mode backend container, not HTTP responses. It fetched the real
public JWKS over trusted local TLS; no shared user-token secret was supplied.
The HS256 negative reused the real signed-in token's claims with a MAC under
this run's own generated old-style secret. No token values were printed.

The BFF's HTTP 503 is the observed blocker. `code=none` means this diagnostic
did not extract a top-level code; it is not proof of a particular nested refusal
reason. No successful BFF session, cookie, tenant-link binding or baseline
installation is claimed. The script removed its exact project's resources and
checked absence by that project's labels. It used the repository migration
runner with `BP_DB_CONTAINER` naming only its measured-empty database, under the
explicit task authorization. No shared local stack was started or reset.

The prerequisite image build command was:

    nice -n 10 docker build --tag bp-job-p5-candidate:local --file backend/Dockerfile.selfhost backend

Exit: 0; final build output included `#23 DONE 2.8s`. The build performed Nest
compilation and the image's build-verification scripts. It is not the canonical
full backend-suite receipt.

## Checks executed in this session

All test parallelism was bounded; backend diagnostics used `--maxWorkers=2`.
Commands below ran from the repository root unless noted. An exit of zero does
not expand what the named check proves.

| Command                                                                                                                                                                                                                                                                  | Exit        | Exact result line                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- | ------------------------------------------------------------------------- |
| `node --test --test-concurrency=2 deploy/selfhost/tests/asymmetric-jwt.test.mjs` (restored configuration)                                                                                                                                                                | 0           | `p5-restored-contract exit_code=0`                                        |
| Same command with temporary Compose `AUTH_JWKS_VALIDATION: dual` mutation                                                                                                                                                                                                | 1, expected | `p5-mutation-expected-failure exit_code=1`                                |
| `node --test --test-concurrency=2 deploy/selfhost/tests/backend-env-passthrough.test.mjs deploy/selfhost/tests/provider-edge.test.mjs deploy/selfhost/tests/edge-functions-profile.test.mjs`                                                                             | 0           | `selfhost-sibling-contracts exit_code=0`                                  |
| `bash deploy/selfhost/tests/regression.sh 'test_l4_secrets_not_on_argv test_backend_required_env_provisioned test_gotrue_issuer_matches_backend test_static_shell'`                                                                                                      | 0           | `regression: 4 passed, 0 failed`                                          |
| `NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" pnpm --filter backend exec jest --runTestsByPath src/auth/jwks-enforce-default.f4.spec.ts src/auth/jwks-validation-flag.helper.spec.ts src/auth/supabase-token-verification.helper.spec.ts --maxWorkers=2` | 0           | `Tests:       59 passed, 59 total`                                        |
| `node scripts/check-spec-traceability.mjs`                                                                                                                                                                                                                               | 0           | `final-spec-traceability exit_code=0`                                     |
| `node scripts/check-tenancy-invariants.mjs`                                                                                                                                                                                                                              | 0           | `tenancy-invariants exit_code=0`                                          |
| `node scripts/check-behavioural-proofs.mjs`                                                                                                                                                                                                                              | 0           | `behavioural-proofs exit_code=0`                                          |
| `node scripts/check-ratchet-maintenance-policy.mjs`                                                                                                                                                                                                                      | 0           | `final-ratchet-policy exit_code=0`                                        |
| `node scripts/check-gate-floors.mjs`                                                                                                                                                                                                                                     | 0           | `final-gate-floors exit_code=0`                                           |
| `node --test --test-concurrency=2 scripts/r122-verification-wiring.test.mjs`                                                                                                                                                                                             | 0           | `final-wiring-tests exit_code=0`                                          |
| `node --test --test-concurrency=2 scripts/script-tests-registered.test.mjs`                                                                                                                                                                                              | 0           | `script-tests-registry exit_code=0`                                       |
| `node scripts/check-openapi-breaking.mjs`                                                                                                                                                                                                                                | 0           | `openapi-breaking exit_code=0`                                            |
| `node scripts/check-openapi-freshness.mjs`                                                                                                                                                                                                                               | 0           | `PASS: backend/openapi.json exactly matches a fresh deterministic export` |
| `node scripts/check-openapi-response-schemas.mjs`                                                                                                                                                                                                                        | 0           | `openapi-response-schemas exit_code=0`                                    |
| `pnpm --filter backend exec prettier --write ../deploy/selfhost/tests/asymmetric-jwt.test.mjs ../deploy/selfhost/tests/asymmetric-jwt-proof.mjs`                                                                                                                         | 0           | `authored-js-prettier exit_code=0`                                        |
| `backend/node_modules/.bin/eslint --config backend/scripts/eslint-hosted-bootstrap.config.mjs deploy/selfhost/tests/asymmetric-jwt.test.mjs deploy/selfhost/tests/asymmetric-jwt-proof.mjs`                                                                              | 0           | `authored-js-eslint exit_code=0`                                          |
| `bash -n deploy/selfhost/generate-secrets.sh scripts/ci-local-gates.sh`                                                                                                                                                                                                  | 0           | `shell-syntax exit_code=0`                                                |
| `shellcheck deploy/selfhost/generate-secrets.sh`                                                                                                                                                                                                                         | 0           | `generator-shellcheck exit_code=0`                                        |
| `git diff --check`                                                                                                                                                                                                                                                       | 0           | `final-diff-check exit_code=0`                                            |
| `gitleaks detect --log-opts="origin/dev..HEAD" --redact --no-banner` (before commit)                                                                                                                                                                                     | 0           | `gitleaks-before-commit exit_code=0`                                      |

An initial ESLint invocation through the backend package reported all external
paths ignored (`File ignored because outside of base path`); it was not counted
as JavaScript lint coverage. The root-cwd invocation above actually linted the
two authored JavaScript files. Markdown/YAML/shell are not covered by that JS
configuration. Existing documents/specifications were not globally reformatted.
Tenancy/behavioural gates retain their existing recorded debt; zero exit is not
a claim of zero findings. The pre-commit history secret scan examined zero new
commits; staged and post-commit scans are separate finalization checks.

Mutation-sensitive tests:

- `P5 Compose wires auth signing, REST and Storage verification without giving the backend a shared secret`
- `P5 missing signing material is invalid rather than an empty GoTrue array that falls back to HS256`

Both failed when enforce was replaced by dual. The restored suite passed all
five tests with no skips. Other refusal coverage includes generated-file
no-overwrite, tampered-signature rejection, invalid missing signing material,
and the existing backend
`restricted runtime (%s) with dual fails closed at boot and per token` and
`default mode refuses an HS256 token signed with the configured secret`.

## Self-check and remaining scope

The task self-check ran against the assigned baseline, not a newer dev tree:

    P5_SELF_CHECK base=53729fe36c5838325bd446afad8e6e91f66f4bc1 forbidden_additions=0
    P5_SELF_CHECK selfhost_gate_additive_only=true floors_unchanged=true
    P5_SELF_CHECK allowed_paths=true existing_migrations_untouched=true backend_runtime_unchanged=true
    P5_SELF_CHECK full_backend_portal_flutter_suites=NOT_RUN_orchestrator
    P5_SELF_CHECK same_shape_sweep=base_compose_and_hosted_appendix_updated_optional_edge_HS256_service_credentials_retained
    P5_SELF_CHECK exit_code=0

The same-shape change updates the hosted appendix's previously independent
HS256-only generator to call the repository secret generator. Optional Edge
service credentials remain HS256 by design; the isolated bucket-proof fixture
retains its own synthetic HMAC-only provider configuration, not a fresh-stack
user-login contract. Neither introduces backend `dual` authority.

Full backend, portal, Flutter and CI-wide suites: NOT RUN (orchestrator). No
canonical production-release, owner-signature, activation or live-host claim is
made. The required real BFF HTTP 200 remains NOT PROVED.

## OPEN QUESTIONS FOR THE CTO

- The real production BFF request returned 503. ADR-007 section 7 and Amendment
  4 point 8 require the exact admitted PUBLICATION baseline; P5 does not
  authorize adding release-control authority or installing activation rows.
  Complete the separately assigned bootstrap-baseline/runtime work and diagnose
  the full registered BFF refusal before repeating the HTTP-200 acceptance
  proof. The current diagnostic did not establish its exact refusal reason.
