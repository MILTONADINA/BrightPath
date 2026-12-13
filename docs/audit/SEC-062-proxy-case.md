# SEC-062 — provider-prefix case refusal

Scope: Batch 76, roadmap item 51. Local repository fix and Docker-free proof;
rebuilt staging B HTTP verification belongs to the orchestrator and is pending.
No deployment, migration, live provider call or finding-ledger closure is claimed.

## Pinned Caddy semantics (important correction to the initial diagnosis)

`deploy/selfhost/docker-compose.yml` pins
`caddy:2.10.2-alpine@sha256:4c6e91c6ed0e2fa03efd5b44747b625fec79bc9cd06ac5235a779726618e530d`.
The staging overlay inherits that image. The version's own source is:

https://github.com/caddyserver/caddy/blob/v2.10.2/modules/caddyhttp/matchers.go

Fetched in this session from the corresponding raw URL:

- Line 67: `// MatchPath case-insensitively matches requests by the URI's path. Path`
- Line 404: `// Provision lower-cases the paths in m to ensure case-insensitive matching.`
- Line 431: `reqPath := strings.ToLower(r.URL.Path)`
- Lines 701/703: `cleanedPath := cleanPath(r.URL.Path)` followed by
  `return m.MatchRegexp.Match(cleanedPath, repl), nil`
- Line 1462: `re, err := regexp.Compile(mre.Pattern)`

Thus plain `path /auth/v1/* /storage/v1/*` is already case-insensitive in the
pinned version. The reported explanation that these plain matchers themselves
miss upper case is not supported by this source. `path_regexp`, however, retains
case unless given `(?i)`. Production's storage regexp was case-sensitive, and
neither public Caddyfile uniformly refused all six provider prefixes (including
bare prefixes and unexposed subtrees) before the SPA fallback. No live staging
reproduction was run by this worker; the original observed response and the
source-level diagnosis must not be conflated.

## Fix and sweep

Both checked-in public Caddyfiles now begin their literal `route` with the same
method/header-independent refusal:

- Match `(?i)^/(auth|storage|rest|realtime|functions|graphql)/v1(/|$)`.
- Exempt only the case-sensitive `^/(auth|storage)/v1/` public subtrees.
- Respond `Not found` / 404, before any provider handler or SPA catch-all.

This refuses all non-canonical prefix case, all bare provider prefixes and all
unexposed provider subtrees. It does not lowercase paths or object identifiers.
Canonical Auth/Storage requests continue through the existing handlers and
unchanged client-address overwrite rules. Staging now uses `route` as production
already did, so ordinary `handle` sorting cannot move a refusal behind a proxy.
The invariant is `INV-SEC-231` in `PLATFORM_INVARIANTS_SPEC.md`.

Sweep disposition:

| Path / use | Disposition |
| --- | --- |
| `deploy/selfhost/Caddyfile` — production stand-in, base/rehearsal compose, local same-origin proof | Fixed: first ordered refusal; existing Auth/Storage limiter transport retained. |
| `deploy/selfhost/staging/Caddyfile.staging` — staging overlay, asymmetric-JWT rehearsal | Fixed: first ordered refusal inside a new literal route. |
| `deploy/selfhost/docker-compose.practice-release.yml` | No separate proxy table; inherits base Caddy unless an operator supplies an out-of-tree overlay, which this repository proof cannot attest. |
| `deploy/selfhost/volumes/api/envoy/lds.template.yaml` | No change: parsed provider case permutations terminate in the existing generic 404 with Basic auth disabled; no Studio catch-all remains. |
| `deploy/selfhost/volumes/api/envoy/envoy.yaml`, `cds.yaml`, `docker-entrypoint.sh` | Bootstrap, clusters and template rendering, not additional public provider path matchers. |
| `deploy/selfhost/volumes/functions/loopback-envoy.yaml` | No HTTP path routing: internal loopback TCP forwarding only. |
| Inline Caddy in `deploy/selfhost/tests/provider-account-limiter.test.mjs` | Isolated test-only Auth upstream fixture, plain case-insensitive `handle_path`; no SPA/dashboard fallback. Not a shipped public route table. |

The test discovers Caddyfiles recursively under `deploy/`, requires both known
public files, and fails closed on a discovered site without the ordered refusal.
It checks all prefix-case permutations with bare, slash, token and case-sensitive
object suffixes, plus preservation examples for non-provider/near-miss paths.
This is a constrained configuration parser, not Caddy's adapter or an HTTP test.
The existing gate [71] harness `deploy/selfhost/tests/regression.sh` runs it as
`test_sec062_provider_prefix_case`; no parallel Caddy validation entrypoint was
introduced.

## Local execution evidence

Dependencies were synchronized first:
`pnpm install --frozen-lockfile --prefer-offline` (after memory admission, under
`nice -n 10`), exit 0: `Done in 1m 22.7s`.

1. Attack test first, before editing either Caddyfile, at
   `ff7bdd46c941b134c60f2c8e954773bf3287f458`:

   ```sh
   git rev-parse HEAD
   node --test --test-concurrency=3 scripts/selfhost-proxy-case.test.mjs
   ```

   Exit 1; decisive line:
   `AssertionError [ERR_ASSERTION]: deploy/selfhost/Caddyfile: missing first provider case-refusal matcher (SEC-062)`.
   The staging case also failed. A preliminary test-parser run had first exposed
   handling of the global `{` block; that parser error was corrected before this
   attack failure and before changing the configuration.

2. Green after adding the refusal:
   `node --test --test-concurrency=3 scripts/selfhost-proxy-case.test.mjs`, exit 0
   (`SEC-062 green_exit=0`). At that point the Caddy/harness corpus had four tests;
   the later Envoy sweep added a fifth, not a replacement assertion.

3. Mutation: remove the entire `@provider_not_public` matcher and its 404 handler
   from both actual Caddyfiles, leaving all other handlers and assertions intact.
   Run `node --test --test-concurrency=3 scripts/selfhost-proxy-case.test.mjs`.
   Expected exit 1: `SEC-062 guard_removed_mutation_exit=1`; the production and
   staging cases each report `missing first provider case-refusal matcher (SEC-062)`.
   Restore both refusal blocks before the next run.

4. Restored passing run:
   `node --test --test-concurrency=3 scripts/selfhost-proxy-case.test.mjs`, exit 0:

   ```text
   SEC-062 SWEEP Caddyfiles=deploy/selfhost/Caddyfile,deploy/selfhost/staging/Caddyfile.staging
   SEC-062 SWEEP Envoy=deploy/selfhost/volumes/api/envoy/lds.template.yaml checked=8424 mixed_case=404 no_basic_challenge=true
   SEC-062 CASES deploy/selfhost/Caddyfile checked=8448 canonical_auth_storage=preserved
   SEC-062 CASES deploy/selfhost/staging/Caddyfile.staging checked=8448 canonical_auth_storage=preserved
   ℹ pass 5
   ℹ fail 0
   SEC-062 restored_green_exit=0
   ```

5. Existing harness and neighboring static limiter/comment contracts, after
   memory admission:

   ```sh
   nice -n 10 bash deploy/selfhost/tests/regression.sh 'test_sec062_provider_prefix_case test_dec_settings_staging_gotrue_limiter test_caddy_postgrest_comment_matches_gap'
   ```

   Exit 0: `regression: 3 passed, 0 failed` and
   `SEC-062 focused_harness_exit=0`. `bash -n deploy/selfhost/tests/regression.sh`
   also exited 0 in the earlier focused harness run.

6. ESLint (run from the repository root):

   ```sh
   node backend/node_modules/eslint/bin/eslint.js --config scripts/agent-tool-eslint.config.mjs scripts/selfhost-proxy-case.test.mjs --max-warnings=0
   ```

   Exit 0: `SEC-062 final_eslint_exit=0`. An initial invocation through
   `pnpm --filter backend exec` had exited 1 because ESLint treated the script as
   outside its base path; the root invocation above fixes the invocation, without
   adding an ignore or changing lint policy.

7. Invariant traceability (after memory admission):
   `nice -n 10 node scripts/check-spec-traceability.mjs --selftest` exited 0:
   `PASS: 32 selftest cases`. The first full check rejected the direct test and
   audit-note references in the clause's enforcement field because it does not
   resolve the harness's transitive Node invocation or treat Markdown as a
   mechanical check. The clause now names the actual wired gate [71] and Caddy
   harness as enforcement, retaining the test/evidence paths in its rationale.
   `nice -n 10 node scripts/check-spec-traceability.mjs` then exited 0:
   `SEC-062 final_traceability_exit=0`. No checker, threshold or baseline changed.

These results are repository configuration evidence only. They are not Caddy
adaptation, a rebuilt-stack proof, rate-limit load testing or release approval.

## Exact rebuilt-staging-B curl checks (orchestrator; not run here)

Set `STAGING_B_ORIGIN` to the rebuilt B listener's HTTPS origin (no trailing slash)
and `STAGING_B_CA` to its existing public CA certificate path. Use B's actual
port, not an assumed shared-stack port. Resolve `bp-staging.localhost` to loopback
if that is the selected origin's hostname. Do not use `--insecure` or credentials.

The following commands print status codes only (no response bodies, headers,
provider tokens or credentials). Every request in the refusal matrix must print
`404`, never `200` SPA HTML, a redirect or a Basic-auth challenge response.

```sh
: "${STAGING_B_ORIGIN:?set the rebuilt staging B HTTPS origin}"
: "${STAGING_B_CA:?set the public staging B CA certificate path}"
for method in GET POST OPTIONS; do
  for path in \
    '/AUTH/v1/token?grant_type=password' '/Auth/v1/token' '/auth/V1/token' \
    '/STORAGE/v1/object/Bucket/Item' '/Storage/v1/object/Bucket/Item' '/storage/V1/object/Bucket/Item' \
    '/REST/v1/example' '/Rest/v1/example' '/rest/V1/example' \
    '/REALTIME/v1/websocket' '/Realtime/v1/websocket' '/realtime/V1/websocket' \
    '/FUNCTIONS/v1/example' '/Functions/v1/example' '/functions/V1/example' \
    '/GRAPHQL/v1' '/Graphql/v1' '/graphql/V1' \
    '/AUTH/v1' '/Storage/v1' '/REST/v1' '/Realtime/v1' '/FUNCTIONS/v1' '/Graphql/v1' \
    '/auth/v1' '/storage/v1' '/rest/v1' '/realtime/v1' '/functions/v1' '/graphql/v1' \
    '/rest/v1/example' '/realtime/v1/websocket' '/functions/v1/example'; do
    curl --silent --show-error --path-as-is --max-time 15 \
      --cacert "$STAGING_B_CA" --request "$method" \
      --output /dev/null --write-out '%{http_code}\n' \
      "${STAGING_B_ORIGIN}${path}"
  done
done
```

Canonical credential-free public Auth preservation (expected `200` on a healthy B).
Do not use `/auth/v1/settings` as an unauthenticated 200 control: the checked-in
Envoy policy requires an API key for that route, unlike public JWKS discovery.

```sh
curl --silent --show-error --path-as-is --max-time 15 \
  --cacert "$STAGING_B_CA" --output /dev/null --write-out '%{http_code}\n' \
  "${STAGING_B_ORIGIN}/auth/v1/.well-known/jwks.json"
```

Retain the rebuilt image/config identity and actual statuses separately. A local
GREEN does not substitute for those orchestrator-owned results.
