# SEC-099 — current-base non-reproduction and regression proof

## Disposition

NOT REPRODUCED on assigned base `da1a4e4af1`. No production code or Compose
configuration fix is warranted on this base. The pre-existing stand-in already
issues ES256 user sessions, exposes public asymmetric JWKS, and runs the backend
with `NODE_ENV=production` and `AUTH_JWKS_VALIDATION=enforce`. This change only
strengthens the existing real-provider regression proof; it does not certify a
live deployment or edit the external findings ledger.

Source/history command:

    git log -5 --oneline -- deploy/selfhost/docker-compose.yml deploy/selfhost/tests/public-jwks.test.mjs

Decisive existing-history lines:

    8dfae313a9 fix(selfhost): unblock public JWKS discovery; real proxy ES256 and mutation prove verification
    d61159c0a3 fix(selfhost): replace HS256-only user signer; prove JWKS and old-secret refusal

## Boundary and instance sweep

- `deploy/selfhost/generate-secrets.sh`: one ES256/P-256 signing JWK; the HMAC
  JWK is verify-only. No generator change or secret-file inspection was needed.
- `deploy/selfhost/docker-compose.yml`: GoTrue receives `GOTRUE_JWT_KEYS`;
  PostgREST and Storage receive the internal verification set. The backend has
  production/enforce settings and no `SUPABASE_JWT_SECRET` mapping.
- `backend/src/auth/supabase-token-verification.helper.ts`: both native Bearer
  and BFF verification share the issuer-bound JWKS and algorithm/key selection.
- `backend/src/auth/jwks-validation-flag.helper.ts`: production/enforce excludes
  a legacy shared secret; explicit non-release `dual` remains available.
- `deploy/selfhost/Caddyfile`: public JWKS is a narrowly scoped unauthenticated
  GET; other provider routes retain their existing boundary checks.
- Remaining `GOTRUE_JWT_SECRET`, Storage `AUTH_JWT_SECRET`, and legacy role JWTs
  are internal provider/service capabilities, not backend user-verification
  authority. The optional functions router is not the NestJS user-token path
  and was not enabled or changed.

No new invariant, endpoint, DTO, release-catalogue binding, generated contract,
ratchet or census pin is introduced. Existing INV-SEC-104 remains unchanged.

## Verification

Dependency prerequisite run from the repository root:

    pnpm install --frozen-lockfile --prefer-offline

Output:

    Lockfile is up to date, resolution step is skipped

Before every heavy run, the worker memory guard returned OK; heavy commands
were prefixed with `nice -n 10`. Jest parallelism was capped at three workers;
Docker proofs used one Node test worker and isolated `bp-job-p5b-*` projects.

### Existing test first, before any edit

Command:

    nice -n 10 docker info --format 'SEC099_DOCKER server={{.ServerVersion}}' && nice -n 10 node --test --test-concurrency=1 deploy/selfhost/tests/public-jwks.test.mjs

Decisive lines:

    P5B_PROVIDER password=200 algorithm=ES256
    P5B_VERIFIER asymmetric status=200
    P5B_VERIFIER legacy status=401
    ℹ pass 6
    ℹ fail 0

There is deliberately no failing-first bug reproduction: the assigned base
already refuses the attack. Claiming otherwise would invent a finding/fix.

### Strengthened regression on unchanged implementation

The test now asserts the compiled verifier's production/enforce environment,
supplies the exact legacy signing root in-memory over stdin, and checks both
BFF intake and native Bearer verification. This rules out a false negative
caused only by omission of the shared secret. No key or token is printed.

Command:

    nice -n 10 node --test --test-concurrency=1 deploy/selfhost/tests/public-jwks.test.mjs

Decisive lines:

    SEC099_RUNTIME NODE_ENV=production AUTH_JWKS_VALIDATION=enforce legacy_root_supplied=true
    P5B_VERIFIER asymmetric status=200
    SEC099_BEARER asymmetric status=200
    P5B_VERIFIER legacy status=401
    SEC099_BEARER legacy status=401
    ℹ pass 6

### Mutation sensitivity

Temporarily changed only the legacy-admission guard from
`if (mode === 'enforce' || isReleaseRestrictedRuntime(env)) return undefined;`
to `if (!secret && (mode === 'enforce' || isReleaseRestrictedRuntime(env))) return undefined;`.
This removes the protection for configured legacy roots. The production source
was restored immediately after the expected failure and is absent from the
final diff.

Mutation command:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 node --test --test-concurrency=1 deploy/selfhost/tests/public-jwks.test.mjs

Decisive expected-failure lines (exit code 1):

    ℹ fail 1
      AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
        assert.ok(result.includes('P5B_VERIFIER legacy status=401'))

Restored-source command: identical to the mutation command above.

Decisive restored-pass lines:

    P5B_VERIFIER legacy status=401
    SEC099_BEARER legacy status=401
    ℹ pass 6
    ℹ fail 0
    P5B_CLEANUP containers=0
    P5B_CLEANUP volumes=0
    P5B_CLEANUP networks=0

### Development/test compatibility

Command:

    nice -n 10 pnpm --filter backend exec jest src/auth/jwks-validation-flag.helper.spec.ts src/auth/supabase-token-verification.helper.spec.ts src/app-env-validation.spec.ts --maxWorkers=3

Decisive lines:

    Test Suites: 3 passed, 3 total
    Tests:       62 passed, 62 total

These include explicit non-release dual-mode compatibility, JWKS verification,
and production boot refusal of dual mode. This is targeted diagnostic evidence,
not canonical whole-backend verification.

### Lint and scope

The changed MJS test was linted with ESLint's recommended JavaScript rules and
Node globals using the existing backend-declared ESLint toolchain, without
suppressions. Final CLI command (run from the repository root):

    backend/node_modules/.bin/eslint --config scripts/agent-tool-eslint.config.mjs --global Buffer --global console --global fetch deploy/selfhost/tests/public-jwks.test.mjs --max-warnings=0 && printf 'SEC099_ESLINT errors=0 warnings=0\n' && git diff --check && git diff --quiet -- backend && printf 'SEC099_SCOPE backend_diff=empty regeneration=none\n'

Output:

    SEC099_ESLINT errors=0 warnings=0

No backend file remains changed, so backend changed-file ESLint and
`tsc -p tsconfig.build.json --noEmit` are not applicable to this test-only diff.
The integration test nevertheless builds and executes the compiled backend
image. No application migration, operator BFF login, application factor binding,
canonical full backend suite, release admission, or live verification is claimed.
The proof explicitly reports:

    P5B_JOURNEY prerequisite_application_tables=0 operator_login=NOT_RUN post_login_requests=NOT_RUN
