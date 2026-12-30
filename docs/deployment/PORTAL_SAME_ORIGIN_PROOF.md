# Portal same-origin deployment proof (A2)

Scope: local implementation evidence for ADR-005 decision 5 / AUTH-WEB-AC-010,
INV-SEC-142 and INV-SEC-048. Not a deployment, release approval, authenticated
journey receipt or claim about Vercel's live edge behavior.

## Decisions taken

- Use the offline generator because `@vercel/config` is not installed. Both
  checked-in Vercel JSON files are templates, not directly deployable artifacts.
  Root configuration remains authoritative; no second header layer is added.
- Preserve `/api` upstream: NestJS uses `/api/v1`. A rewrite stripping `/api`
  would turn valid client paths into `/v1` and break them.
- Generate before config ingestion, not in the build command. Until a reviewed
  pre-deployment wrapper is wired, disable portal Git auto-deployment and use
  the generated-config CLI path in deployment guide section 5.2.
- Register the new focused Node tests in existing gate [29], without changing
  existing floors. Add INV-SEC-142 (origin/dev's highest SEC id plus 20) and
  link the security spec's same-origin requirement. ADR-005 decisions 5–6 govern
  these choices; no new product/session policy is introduced.
- Keep canonical CSP/header values unchanged. Existing explicit CSP backend
  origins are policy inventory, not the origin used by browser BFF requests.
  Tightening that separate rollout is not part of A2.

## Deterministic checks (no accounts, secrets or network service required)

From the repository root, with the prepared workspace dependencies:

```bash
node --test --test-concurrency=2 scripts/portal-vercel-routing.test.mjs scripts/fr-010-portal-csp-single-layer.test.mjs
pnpm --filter @brightpath/portal exec vitest run --maxWorkers=2 --no-coverage src/tests/deploy/pages-headers-parity.test.ts src/tests/lib/inv-sec-078-no-cross-origin-api-url.test.ts src/tests/components/pwa/OfflineIndicator.health.test.tsx
```

Expected: zero failures, exit 0. The Node suite invokes the actual generator,
parses its output, compares all header paths/names/values with `_headers`, and
checks active deployment instructions and non-test portal readers. A synthetic
HTTP transport fixture tests effective rewrite selection, full path/query,
method/body, Origin, CSRF, Cookie, multiple Set-Cookie headers, upstream error
status and non-followed redirects. It is explicitly not an auth backend.

If anything fails, stop: repair the generator, templates or instructions. Do not
edit generated output, weaken CSP, change assertions to admit a browser backend
URL, or run the full application suites on this shared worker host.

Mutation proof: temporarily remove `/api` from the generator's destination, run
the focused Node HTTP-rehearsal test and require failure, then restore the
original destination and require the complete focused suite to pass. The
additional in-suite mutations reject route reordering and changed headers. Do
not commit a mutant.

## Actual built portal against self-host Caddy and NestJS

Prerequisites: Docker is running, the repository-pinned Caddy image is cached,
and an owner-prepared local self-host backend is already running. This command
never creates credentials, reads dotenv files, starts/resets Supabase or changes
any existing container. It starts only an isolated, named Caddy project and
removes that project on completion/failure. It makes read-only GET requests to
the existing backend. Do not point it at a hosted/production network.

```bash
docker info --format '{{.ServerVersion}}'
docker network ls --format '{{.Name}}'
# Choose the existing local self-host app network from that list.
# The rehearsal used this exact local network:
node scripts/prove-portal-same-origin.mjs --network bp-v1b-20261127_app
```

Expected final proof lines, followed by exit 0:

    PASS: isolated portal production build completed without dotenv inputs.
    PASS: built portal origin /api/v1/health reached the existing local NestJS backend (200 JSON).
    PASS: Caddy served the actual built SPA deep link and immutable JavaScript, not HTML for assets.
    PASS: unknown API path stayed a backend JSON refusal, not SPA fallback.
    PASS: only the rehearsal-owned Caddy compose project was removed.

The script copies only tracked portal inputs, excludes all dotenv files, uses an
allowlisted environment and the existing production build wrapper, then mounts
that fresh build read-only behind the unchanged self-host Caddyfile. Its compose
file is generated in an ignored worker-owned directory and joins only the
explicitly selected existing local app network. Its image comes from the
checked-in self-host compose; `--pull never` prevents a registry install. It
does not use the self-host compose's environment or restart its backend. Build
output is retained under `apps/portal/.vercel/same-origin-proof-*`.

On missing Docker/network/image, stop and ask the local-stack owner to prepare
those prerequisites; do not start/reset the shared Supabase stack. On a build
failure, fix the reported build error before serving anything. On a routing
failure, inspect the local backend health and Caddy path handling; do not
substitute the SPA or a synthetic health response for the actual backend. The
generated-config tests separately prove exact Vercel header parity: Caddy has
its existing self-host header policy and is not evidence of live Vercel response
headers.

## Same-shape sweep and documentation reconciliation

Updated contradictory instructions:

- `docs/deployment/DEPLOYMENT_GUIDE.md`: generated-config procedure, project
  root, deployment-day setting, BFF-only browser configuration and live check.
- `docs/deployment/DOMAIN_SETUP.md`: origin changes regenerate server routing,
  not a browser URL or a wider CSP.
- `docs/LAUNCH_RUNBOOK.md` and `docs/LAUNCH_STATUS.md`: same deployment-day
  path.
- `docs/frontend/API_CONTRACTS_EXPECTED.md`: same-origin `/api/v1`, not a public
  environment-selected backend; legacy endpoint sketches are not canonical.
- `deploy/selfhost/README.md`: no obsolete browser API setting in build command.
- `docs/ops/SELFHOST_WEB.md`: no obsolete URL/provider-auth setup; root header
  authority and generated Vercel routing distinguished from Pages Functions.
- `docs/architecture/CSP_NOTES.md`: root template/generation and no second
  layer.
- `docs/architecture/specs/SECURITY_SPEC.md`: same-origin rule links
  INV-SEC-142.

The two CI build environments no longer set the obsolete public API URL name.
The existing Pages parity assertion is strengthened from SPA-only rewrites to
API-first plus the unchanged SPA fallback; no assertion is deleted. Assertion
replacement: `apps/portal/src/tests/deploy/pages-headers-parity.test.ts:103`,
before: exactly one SPA fallback; after: API forwarding first, then that same
SPA fallback. All header, asset and Pages fallback assertions are retained.

Retained references are not instructions or BFF readers: invariant prohibition
and historical rationale, dated owner/audit records, hostile/placeholder test
fixtures and canary build inputs, and explanatory comments. Do not rewrite
historical evidence or read tracked/local dotenv files to inspect old values.

Remaining non-reader sites from the sweep (not activation instructions):
`scripts/secret-canary-scan.mjs:63` (placeholder build input),
`scripts/masterpiece/corpus_contract.py:62` (corpus vocabulary),
`scripts/check-portal-csp.mjs:60` (legacy CSP comment),
`scripts/feature-80-fr-007-public-secret-prefix.test.mjs:23` and `:36`,
`scripts/feature-80-supply-chain.test.mjs:32` (fixtures),
`docs/qa/OVERNIGHT_REVIEW_2026-05-29.md:36`, `docs/LOOP_FINDINGS.md:1034`,
`docs/audit/FINDINGS_REGISTER.md:333–341`, and
`docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:2108–2112`
(historical records). INV-SEC-078 and its portal tests intentionally name the
forbidden setting so a future reader cannot silently return.

## Deployment-day checks still required

Use deployment guide section 5.2 to supply `BACKEND_ORIGIN` and deploy with the
generated configuration, then section 5.4 to require JSON through the approved
portal origin. No target host/domain/account is assumed by the generator. Verify
actual Vercel cookie preservation, exact security headers, Origin/Fetch
Metadata/CSRF handling and login/refresh/logout from a browser, recording flags
and outcomes only. Failure blocks promotion; retain/promote the last known-good
BFF artifact/configuration, never a browser-token fallback. Release authority
and the other readiness audit sections remain separate prerequisites.

Full backend, portal and Flutter suites and CI-wide canonical verification: NOT
RUN (orchestrator). Focused local checks do not claim code convergence, release
readiness or live status.
