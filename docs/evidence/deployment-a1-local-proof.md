# Deployment readiness A1 — bounded local implementation evidence

Scope: the production environment-name census, authentication on internal cron
routes, and honest cron readiness. This is local evidence, not graph admission,
code convergence, release approval, provider activation or deployment evidence.
No hosted account/domain is required for these checks. Deployment-day actions
are in `docs/deployment/DEPLOYMENT_GUIDE.md` section 4.2.2.

## Decisions taken

- Use the existing failing detailed-health-item design, not a new boot failure:
  missing/blank cron configuration produces HTTP 503 with the names-only
  `CRON_SECRET_NOT_CONFIGURED` finding. Basic liveness remains available.
- Include optional source-read names in the census rather than guess which names
  are universally required. Classify them in the backend guide tables;
  conditional policy and local-only settings are not activation defaults.
- Expand finite app-version and system-email key families from their source
  enums; document the owner-selected BFF key-id naming contract separately.
- Register the census tests/check and both HTTP suites in existing gate [75],
  without changing its existing checks/floors. Backend Jest also automatically
  collects the new specs in the canonical suite. That full suite is NOT RUN here
  (orchestrator). No portal/Flutter suite is needed or run for this scope.
- Add INV-SEC-144 (allocated as INV-SEC-142 on the branch; renumbered in batch 67 because
  INV-SEC-142 is the portal same-origin routing clause), and
  extend feature 80 FR-008's traceability row. No release profile is activated.
- Add only a missing disposable cron credential to the release-authority health
  fixture; preserve every existing assertion. No existing assertion encoded an
  insecure outcome that needed replacement.

## Test-first and mutation evidence

From `backend/`, with the prepared NODE_PATH from the deployment guide:

    npx jest --runTestsByPath src/common/deployment-cron-readiness.spec.ts --maxWorkers=2

Before the implementation, the HTTP test reported:

    expected 503 "Service Unavailable", got 200 "OK"
    cron readiness RED exit=1

Mutation: remove the controller's cron health item, run that same spec, restore
it immediately. Result:

    Tests:       6 failed, 6 total
    cron readiness MUTATION exit=1

Mutation: allow the guard's missing-configuration branch, run
`src/common/deployment-cron-routes.spec.ts` with
`--runTestsByPath --maxWorkers=2`, then restore it immediately. Result:

    expected 401 "Unauthorized", got 200 "OK"
    Tests:       21 failed, 1 passed, 22 total
    cron authentication MUTATION exit=1

Mutation: make the census accept every name as present in the guide, then run
`node --test scripts/check-production-env-census.test.mjs` and restore it:

    ℹ pass 7
    ℹ fail 3
    final env census MUTATION exit=1

Restored passing command (from `backend/`):

    npx jest --runTestsByPath src/common/deployment-cron-readiness.spec.ts src/common/deployment-cron-routes.spec.ts src/common/health.controller.spec.ts src/common/health-release-authority.readiness.spec.ts src/common/guards/cron-secret.guard.spec.ts --maxWorkers=2

Observed:

    Test Suites: 5 passed, 5 total
    Tests:       64 passed, 64 total
    restored focused cron and health suites exit=0

Restored census tests and live check (repository root):

    node --test scripts/check-production-env-census.test.mjs
    node scripts/check-production-env-census.mjs

Observed:

    ℹ tests 10
    ℹ pass 10
    ℹ fail 0
    PASS: production env census (7834 source files, 214 names in template AND backend table)
    restored final env census tests and check exit=0

## Same-shape sweep

The HTTP census discovers internal route owners across production TypeScript,
not only `*cron.controller.ts`. It therefore also covers the asset-advisory and
alumni-expiry job-shaped route owners, the POST internal file-cleanup route,
non-scheduled webhook/job maintenance triggers and signal reads. Every Vercel
scheduled GET must resolve to exactly one guarded route. Business work is
replaced, but Nest route/guard metadata and the actual CronSecretGuard execute;
missing, blank, absent and wrong credentials refuse before the work spy, while
matching disposable credentials reach it. Other release/profile guards are
isolated, not weakened in production. The readiness HTTP suite uses the real
response projection/envelope interceptor and isolates an otherwise-installed
release authority so another 503 cannot hide a missing cron check.

The names census includes direct, bracket, alias and fallback environment reads,
ConfigService reads, Joi-required keys, declared indirect-key maps, validated
secret calls and the two finite computed families. Its production-source floor
is 7800. It reads only source and the explicitly named public placeholder
example/guide, never runtime dotenv files or provider state. The check is not a
secret-custody census or a replacement for owner/provider/release-policy gates.
No remaining cron-route site is exempted from the HTTP sweep.

## Contradictory documentation corrected

- `backend/.env.production.example`: missing source-read slots; the obsolete
  required shared JWT secret, CBC/passphrase guidance, BFF-validation-only/no
  registered routes status, and blanket optional-means-safe-to-omit wording.
  Email settings now explicitly distinguish inventory from production admission.
- `docs/deployment/DEPLOYMENT_GUIDE.md`: incomplete section 4.2 minimum list;
  Appendix A.1's false provider-JWT fallback/precedence for the dedicated cursor
  root; missing BFF, mail, monitoring, release and policy names; instructions to
  import all settings; liveness-only monitoring for a scheduled-work failure.
  The guide distinguishes API envelope success from `data.status` readiness.
- `features/feature-80-security-keys-supply-chain.md`: FR-008 now points at the
  enforced deployment census and cron readiness/authentication evidence.
- `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`: adds the normative A1
  clause and its registered enforcement paths; no prior clause is weakened.

Unrelated hosted routing, production release-authority delivery, provider
activation, migrations, accounts and domains are not claimed fixed here.

## Type/build and contract evidence

Background backend typecheck:

    NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit
    backend typecheck exit=0

Pinned Nest build:

    NODE_OPTIONS=--max-old-space-size=12288 npx nest build
    backend pinned Nest build exit=0

The built export was run with the canonical freshness check's fixed public
placeholder environment in a fresh, empty export directory, not from a runtime
`.env` directory. Its generated OpenAPI was byte-identical to the tracked spec:

    isolated pinned OpenAPI export exit=0
    regenerated OpenAPI exact-byte comparison exit=0

No schema or generated client projection changed. Independent check:

    node scripts/check-openapi-freshness.mjs
    PASS: backend/openapi.json exactly matches a fresh deterministic export
    OpenAPI freshness exit=0

The check ran with an empty inherited application environment and fixed public
export placeholders. It generated outside the runtime dotenv directory. The
backward-compatibility and response-schema gates also returned exit 0; their
existing exception/baseline files were not changed.

## Required self-check

The required self-check ran: the added-code forbidden-token scan, changed
production source caps, new-test registration, same-shape sweep, module suites,
mutations, typecheck/build, lint and contract checks. The changed health
controller is 141 lines (cap 150); the guard is 57 and its new helper 17. No
DTO/schema changed; the regenerated OpenAPI matched exactly, so no generated
client projection required replacement. No assertion was deleted/replaced and no
baseline, exception, floor or pre-existing gate was weakened.

The following required source gates all returned exit 0 in this session:

    node scripts/check-spec-traceability.mjs
    node scripts/check-tenancy-invariants.mjs
    node scripts/check-behavioural-proofs.mjs
    node scripts/check-ratchet-maintenance-policy.mjs
    self-check required source gates exit=0

Observed lint results after Prettier:

    final changed backend eslint exit=0
    final root-scoped census eslint exit=0

The backend lint command was retried with a longer background timeout after a
foreground timeout; it completed with zero errors/warnings. Script lint ran at
the repository root so files were actually in ESLint's base path. Non-code files
use their applicable parser/name/format/traceability checks, not ESLint.

Full backend/canonical, portal and Flutter suites, the complete multi-surface
gate battery, deployment and production probes: NOT RUN (orchestrator/owner).
This evidence establishes only the bounded A1 local behavior above.
