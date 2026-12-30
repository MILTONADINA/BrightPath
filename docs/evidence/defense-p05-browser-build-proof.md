# P05 N08 — production-build browser/cache and secret-canary proof

## Disposition and authority

N08 remains PARTIAL: CSP target promotion, ADR-005 activation and deployed-response evidence remain OPEN.
The bounded local implementation/proof slice is DONE; this is not release approval,
finding closure, a provider journey or a real-host response receipt.

This continuation preserves commit `1ac6dd4793` and supersedes its header blocker.
The assignment's CTO round-c decision authorizes the real marketing response owner
(`apps/marketing/src/proxy.ts`) and explicitly permits nonce-bound Next framework
inline output. Un-nonced inline scripts, script `unsafe-inline` and production
`unsafe-eval` remain forbidden. No target policy was promoted or CSP widened.

Selected profile: `FIRST_SCHOOL_PORTAL_V1` (online-only, PWA mode off). Protected
clauses: INV-SEC-002 (single/profile/staged CSP), INV-SEC-085 (source ceiling),
INV-SEC-066 (real build canaries), INV-SEC-047 and INV-CONTRACT-019 inverse
(worker/cache retirement), feature 27 FR-010/FR-011 and feature 79 FR-009/FR-012
(response/referrer/cache policy). These extend existing checks, not a new numbered
gate, baseline, exception or normative policy.

## Local work now DONE

- Marketing's actual proxy sets `Referrer-Policy: strict-origin-when-cross-origin`.
  The full Next production browser lane proves all six public pages' nonce binding,
  script/frame ceiling, runtime/hydration and client navigation, plus referrer and
  `no-store` on those pages and a 404. Cache/referrer checks are separate cases so
  one failure cannot hide the other; all original assertions remain.
- Portal's real production artifact mounts React, emits no inline script or SW,
  calls no SW registration, has no active controller/registration, purges a seeded
  synthetic signed-URL cache on reload, refuses an offline synthetic POST and does
  not replay it on reconnect. Cache Storage is empty afterward. This is the
  PWA-disabled boundary, not an offline-business-journey claim.
- Vite preview does not own deployed CSP. The loopback-only production-build
  adapter in `scripts/check-portal-csp.mjs` serves unchanged artifact bytes with
  the canonical root `vercel.json` headers. Browser assertions inspect enforced
  script/frame/referrer policy, distinguish the report-only target, and prove an
  injected inline script does not execute. The adapter is explicit local
  conformance machinery, not a response override, BFF or deployment receipt.
  Its API/storage/write denials expose no business bytes and are fixture safety,
  not evidence about NestJS authorization or authenticated cache headers.
- Actual portal and marketing builds and logs are scanned with fresh random
  canaries for all 17 example-derived server-secret names, in every existing
  encoding/chunk/floor path. This is not the separate N11 complete-consumer census.
  Canaries remain in process/child environments except the deliberately leaking
  mutation artifact; no canary value is printed or copied into evidence.

## Env-file-free reproduction envelope

No actual credential file is opened, renamed or masked. The scanner reads only
its existing committed example sources to derive variable names. Portal source
and config bytes are copied unchanged to a fresh source projection, excluding
all `.env*` paths before opening them; only installed dependencies are linked.
Its existing production build wrapper runs there. Marketing uses its ordinary
`pnpm --filter marketing build` in the original app directory, after a filename-only
fail-closed refusal of every `.env*` entry there. This preserves Turbopack's normal
workspace/dependency resolution without changing its config or bundler.

Build children inherit only HOME, PATH and TMPDIR, explicit synthetic public
inputs and generated canaries. API/provider targets are loopback port 1; no local
Supabase stack or provider account is needed. The marketing public portal target
is loopback port 8080. Initial scratch allocation inherited the shell's macOS
TMPDIR rather than the advertised Hermes scratch path; that completed output was
moved to Hermes scratch. Subsequent commands explicitly set:

    export TMPDIR=/Users/milto/.hermes/cache/scratch
    BUILD = env -i HOME="$HOME" PATH="$PATH" TMPDIR="$TMPDIR" CI=true NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=4096 NEXT_PUBLIC_API_URL=http://127.0.0.1:1/api/v1 NEXT_PUBLIC_PORTAL_URL=http://127.0.0.1:8080
    MARKETING = env -i HOME="$HOME" PATH="$PATH" TMPDIR="$TMPDIR" CI=true NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_API_URL=http://127.0.0.1:1/api/v1 NEXT_PUBLIC_PORTAL_URL=http://127.0.0.1:8080
    PORTAL = env -i HOME="$HOME" PATH="$PATH" TMPDIR="$TMPDIR" CI=true E2E_SERVE_BUILD=true VITE_SUPABASE_URL=http://127.0.0.1:1 VITE_SUPABASE_PUBLISHABLE_KEY=canary-build-publishable-placeholder VITE_SUPABASE_PROJECT_ID=canary-build

The all-surface passing scanner output is at
`/Users/milto/.hermes/cache/scratch/n08-build.2tL8mM`.
The portal artifact was copied byte-for-byte to its projected `apps/portal/dist`;
only the current verification script/spec were refreshed after the build (no
client production source changed). PORTAL below runs with
`pnpm --dir /Users/milto/.hermes/cache/scratch/n08-build.2tL8mM/source`.
Playwright starts production Vite preview, never a dev server, and the explicit
policy adapter serves that same dist tree. Marketing Playwright starts Next
production (`pnpm start`). CI/build lanes do not reuse an existing server.

## Commands, verbatim result markers and exit codes

All rows below ran in this continuation. Marker lines are emitted after capturing
`$?`; PASS is credited only for exit 0. Expected failures are mutation evidence,
not passing tests. Command prefixes above are expanded in the worker command log.

| Command | Observed result / last marker | Exit |
| --- | --- | --- |
| `node --test --test-concurrency=1 scripts/fr-010-portal-csp-single-layer.test.mjs scripts/feature-80-fr-010-secret-canary.test.mjs scripts/g62-secret-canary.test.mjs apps/portal/e2e/offline-service-worker-policy.check.ts` | `ℹ tests 31`; `ℹ pass 31`; `ℹ fail 0`; `ℹ skipped 0` | 0 |
| `node scripts/check-portal-csp.mjs --selftest` | `portal-csp: SELFTEST PASS 15 hostile and clean header layers classified` | 0 |
| `node scripts/check-portal-csp.mjs` | `PASS: portal CSP is singular in vercel.json (rollout step 5), the target policy matches profile FIRST_SCHOOL_PORTAL_V1, and no other portal header layer exists` | 0 |
| Node syntax checks for the three edited scripts, the preceding Node battery, canary selftest, CSP selftest/checker, strict portal E2E lint and marketing `lint:ci` (one `&&` chain) | `N08_FINAL_FOCUSED_CHECKS_EXIT=0` | 0 |
| `env -i HOME="$HOME" PATH="$PATH" TMPDIR="$TMPDIR" node scripts/secret-canary-scan.mjs build --out /Users/milto/.hermes/cache/scratch/n08-build.2tL8mM` (fresh directory) | Both surfaces scanned with 17 canaries; portal 1261 samples, marketing 345; `N08_BUILD_CANARY_RETRY_EXIT=0` | 0 |
| PORTAL `pnpm --dir /Users/milto/.hermes/cache/scratch/n08-build.2tL8mM/source --filter @brightpath/portal exec playwright test e2e/pwa-disabled.spec.ts --workers=2 --reporter=list` | `2 passed (1.6m)`; `N08_PORTAL_BROWSER_FINAL_EXIT=0` | 0 |
| `node --test --test-concurrency=1 /Users/milto/.hermes/cache/scratch/n08-build.2tL8mM/source/apps/portal/e2e/pwa-disabled-contract.check.ts` | `ℹ tests 2`; `ℹ pass 2`; `ℹ fail 0`; `N08_PORTAL_ARTIFACT_CONTRACT_EXIT=0` | 0 |
| Restored scanner `build --out <fresh scratch> --surface marketing`, then MARKETING `pnpm --filter marketing exec playwright test e2e/marketing.spec.ts --workers=2 --retries=0` | `N08_MARKETING_CANARY_RESTORED_EXIT=0`; `29 passed (4.0m)`; `N08_MARKETING_BROWSER_FINAL_EXIT=0` | 0 |
| `pnpm --filter marketing typecheck` | `N08_MARKETING_TYPECHECK_EXIT=0` | 0 |
| `node scripts/check-spec-traceability.mjs`; `node scripts/check-tenancy-invariants.mjs`; `node scripts/check-openapi-breaking.mjs`; `node scripts/check-openapi-response-schemas.mjs` | `N08_REQUIRED_STATIC_EXITS traceability=0 tenancy=0 breaking=0 responses=0` | all 0 |
| `env -i HOME="$HOME" PATH="$PATH" TMPDIR="$TMPDIR" node scripts/check-openapi-freshness.mjs` | `PASS: backend/openapi.json exactly matches a fresh deterministic export`; `N08_OPENAPI_FRESHNESS_EXIT=0` | 0 |
| `node docs/evidence/defense-p05-gap-items-20261207.check.mjs` | `PASS P05 document integrity: 23 rows; 8 NOW dispositions; 7 ready tasks; 4 LAUNCH acts; 95 valid file:line references`; `N08_GAP_DOCUMENT_CHECK_EXIT=0` | 0 |

Tenancy's exit 0 preserves its recorded identities/baseline; it is not zero tenancy
debt. OpenAPI breaking/response checks preserve their existing reviewed exceptions
and sealed omissions. No backend contract or generated client was changed.

## Test-first and mutation proofs

| Boundary / exact command | Expected failing result | Restored result |
| --- | --- | --- |
| Missing real marketing referrer header: BUILD `pnpm --filter marketing build`, then MARKETING Playwright with `--grep 'production HTML carries'` | `/ explicit referrer policy`, undefined; `N08_MARKETING_RED_BROWSER_EXIT=1` | Real proxy fix; initial full lane `N08_MARKETING_FULL_GREEN_EXIT=0` (28 cases before splitting), final full lane above (29) |
| Remove marketing referrer and set public cache control in the actual proxy; rebuild, same Playwright grep | Both independent cases failed; `N08_MARKETING_HEADER_MUTATIONS_EXIT=1` | Both mutations removed; final production rebuild/scan and complete browser lane exit 0 above |
| New source-isolation selftest before implementation: `node scripts/secret-canary-scan.mjs --selftest` | `ReferenceError: prepareBuildSource is not defined`; `N08_ISOLATION_RED_EXIT=1` | `N08_ISOLATION_GREEN_EXIT=0`; final selftest chain exit 0 |
| Remove `.env*` exclusion, same selftest (nonexistent path-only hostile fixture, never a real credential file) | `ENOENT` attempting the nonexistent fixture copy; `N08_ISOLATION_MUTATION_EXIT=1` | Exclusion restored; `N08_RESTORED_POLICY_EXITS format=0 canary=0 cspSelftest=0 csp=0` |
| New adapter test before implementation: `node --test --test-concurrency=1 scripts/fr-010-portal-csp-single-layer.test.mjs` | Missing `startPortalPolicyBuildServer` export; `N08_PORTAL_ADAPTER_RED_EXIT=1` | `N08_PORTAL_ADAPTER_GREEN_EXIT=0`; final 31-case battery exit 0 |
| Remove the adapter's enforced CSP emission; same Node test | Expected canonical CSP, received null; `N08_PORTAL_CSP_MUTATION_EXIT=1` | Emission restored; final Node and production-browser lanes exit 0 |
| Remove actual compiled portal all-cache deletion (formatted scratch artifact only), then PORTAL Playwright on `n08-first-build/source` with `--grep '/sw.js'` | Cache assertion received `n08-stale-private`, not `[]`; `N08_PORTAL_CACHE_MUTATION_RETRY_EXIT=1` | Original compiled bytes copied back and `cmp` returned `N08_PORTAL_ARTIFACT_RESTORED_BYTE_IDENTICAL_EXIT=0`; final browser lane on the clean all-surface build exit 0 |
| Deliberately place the first real generated canary into marketing's public portal URL in the scanner child environment; `build --out <fresh scratch> --surface marketing` | Detected `AFRICAS_TALKING_API_KEY` in server and browser chunks, without printing its value; `N08_BUILT_CANARY_MUTATION_RETRY_EXIT=1` | Mutation removed; `N08_MARKETING_CANARY_RESTORED_EXIT=0`, then complete browser lane exit 0 |

The previous commit's script/frame-origin narrowing is retained, not rebuilt as a
new fix. Its production CSP/nonce/hydration assertions were all rerun by this
continuation's complete marketing lane. No existing assertion was replaced with
an insecure or weaker outcome, deleted or skipped; portal's exact two manifest
identities and 30-second timeout remain unchanged.

Unsuccessful intermediate attempts are not proofs: the first projected Next
build failed `Could not find the Next.js package (next/package.json)` because
Turbopack refuses dependencies outside its workspace; the filename-gated normal
marketing build resolves that without a config override. The initial adapter
returned 400 for `/` until root-document resolution was fixed. The first portal
spec used undefined ESM `__dirname`; it now uses `fileURLToPath`. Combined/redundant
portal navigations hit `Test timeout of 30000ms exceeded.`; checks were partitioned
between the existing two cases and the duplicate first-case navigation removed,
without increasing timeouts or removing assertions. An initial canary mutation
referenced `ENCRYPTION_KEY`, absent from the example-derived census, and exited 0;
it is not credited. The corrected mutation uses an actual generated canary.
An initial Prettier path was one directory too high and exited 1; the corrected
and final full-file formatting commands exited 0.

## Remaining owner/deployment acts and NOT RUN

OPEN: portal step-6 target promotion, ADR-005 browser-session activation, and exact deployed CDN/application response evidence.
The portal's enforced step-5 policy still differs from the report-only target;
styles/fonts and browser-provider-session transition are not silently certified.
The adapter's default public HTML revalidation and sensitive fixture denials are
not provider CDN cache defaults or authenticated NestJS response receipts. Capture
real domains, redirects, errors (including 5xx), assets and SW paths after the
separately authorized activation/deployment; validate actual header ownership,
cache variation and target compatibility. Owner/domain/profile decisions remain
with their canonical runbooks. Nonce interpretation is resolved by CTO round c,
not an outstanding question in this continuation.

NOT RUN: full backend suite/typecheck, portal-wide typecheck/lint/Vitest, full CI/canonical verification, device tests, deployment, migration apply, provider/account operations or real-host response capture.
This local task neither advances lifecycle state nor closes a security finding.
Rollback is the reviewed inverse of the bounded source/test commit; no external
runtime state was changed. Source/test formatting is required by the assignment;
format-only diff hunks do not change an allowlist, floor or assertion.
