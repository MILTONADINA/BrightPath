# Edge Functions on the local Docker stack (staging B), 2026-11-27

Owner decision, 2026-11-27: hosted Supabase stays paused until development is done, so "deployed" for the
security-fixed Edge Functions is proven on the local Docker stack. The hosted deploy is a launch-packet step.

## What ran, where

- Clone: `w-edge-functions-local-runtime-1127d`, branch `feature/edge-functions-local-runtime-20261127d`, from
  dev tip `ece696d166`. Part 1: `dea9e6d0da`. Part 2 (the profile): `16c6628920`. The functions served
  were the tree at `dea9e6d0da`. `supabase/functions` was not changed by this work.
- Stack: staging B only (compose project `bp-v1b-20261127`). The B stack's own services were not recreated.
  Only the profile's containers `bp-v1b-20261127-functions-1` and `bp-v1b-20261127-functions-loopback-1` were
  created, plus the one-shot `functions-warm` (removed by its script), the network `bp-v1b-20261127_functions`
  and the volume `bp-v1b-20261127_functions-deno-cache`. The running `api-gw` container was attached to the
  new network with `docker network connect` (no restart) and detached again at the end.
- Runtime image: `supabase/edge-runtime:v1.77.9@sha256:6b850a2ccf0bf50ecac9accff8098095cd191c389c2a53c59b857aa0f53a8343`
  (index; linux/arm64 manifest `sha256:37da62f867b8d7e636e9d62c65497ecaa9f05bfa37bc70c2dc9ccb06461ff982`).
  Sidecar: `envoyproxy/envoy:v1.39.6@sha256:1fde8efee875e4e4f6a39a90fe49d9338e1caacce5762034ef9fb4bbb9ad6aed`.
- Gateway: every live request went to `http://api-gw:8000/functions/v1/<fn>` from a throwaway `node:24-slim`
  container on the internal `functions` network, through Envoy route `functions-v1-all`. The public B origin
  (`https://bp-staging-b.localhost:19443`, Caddy) does not route `/functions/v1`: a POST there got `405` from
  the SPA file server. Its Caddyfile lives outside the repository and was not changed.

## Commands

```bash
. ~/Projects/BrightPath-runtime/staging-b/env.sh      # then COMPOSE_FILE re-pointed at this clone's two
                                                       # tracked compose files + the B overlay
./functions-warm-cache.sh                              # "functions answered as expected: 67/67"
docker compose --profile functions up -d --no-deps functions-loopback functions
docker network connect --alias api-gw bp-v1b-20261127_functions bp-v1b-20261127-api-gw-1
bash scripts/test-edge-functions.sh supabase/functions/<fn>/<test>.ts   # every *_test.ts of the 22, one by one
node scripts/scan-edge-unchecked-writes.mjs
sh scripts/edge-function-digests.sh                    # repo tree, and inside busybox against the served tree
```

Database row counts were read with `psql` (read-only `select count(*)`) on `bp-v1b-20261127-db-1`.

## Part 2 results: the runtime

- Default stack unchanged except one line: `docker compose config` of the old and new file differs only in
  `api-gw` networks, `['app'] -> ['app', 'functions']`. The default service list has no runtime service.
- `deploy/selfhost/tests/edge-functions-profile.test.mjs`: 6/6 pass. With the `functions` network set to
  `internal: false` it fails ("the functions network must be internal"); restored, 6/6 again.
- `deploy/selfhost/tests/regression.sh`: exit 0, 51 PASS lines.
- No internet: a scratch probe function (not committed) run by the same image in the runtime's network
  namespace got `tcp connect error: Network is unreachable` for `https://1.1.1.1/` and `http://93.184.215.14/`,
  and `dns error` for `https://example.com/`. The same probe reached `http://api-gw:8000/rest/v1/` (401), so
  the namespace is up and only the outside is unreachable.
- Through the gateway: `health` returned 200 with `database: ok` (runtime -> loopback -> api-gw -> PostgREST),
  an unknown name returned the router's 404, and a retired function its 410.
- Served source equals committed source: all 603 files under the served `/home/deno/functions` have the same
  SHA-256 as `git show HEAD:<path>` for the 603 tracked files, and `scripts/edge-function-digests.sh` gives
  the same 68 lines for the repo tree and the served tree (table at the end).

## Part 3 results: the 22 security-fixed functions

Part 1 (`docs/evidence/edge-functions-inventory-20261127.md`) classes 21 of the 22 as having no caller: 20 are
`SUPERSEDED_BY_BACKEND` and `sync-bank-account` is `DEAD`. As the task allows, their role and cross-tenant
live checks were skipped. Their unit tests and the no-token check were still run. `stripe-webhook`
(`PROVIDER_WEBHOOK`) got all checks.

Columns: unit tests through the repository wrapper; then live through the gateway: no token, the shut-out
caller, the right caller, cross-tenant.

| # | Function | Part 1 class | Unit tests | No token | Shut-out caller | Right caller | Cross-tenant |
|---|---|---|---|---|---|---|---|
| 1 | generate-receipt-pdf | SUPERSEDED_BY_BACKEND | 3 files, 17 passed, 0 failed | 401 `{"error":"Missing authorization"}` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 2 | generate-report-card | SUPERSEDED_BY_BACKEND | 7 files, 48 passed, 0 failed | 401 `{"error":"Missing authorization"}` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 3 | generate-student-report | SUPERSEDED_BY_BACKEND | 5 files, 31 passed, 0 failed | 401 `{"error":"Missing authorization"}` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 4 | get-attendance-report | SUPERSEDED_BY_BACKEND | 3 files, 34 passed, 0 failed | 401 `{"success":false,"error":"Missing authorization"}` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 5 | get-class-performance | SUPERSEDED_BY_BACKEND | 4 files, 20 passed, 0 failed | 401 `{"success":false,"error":"Missing authorization"}` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 6 | generate-subscription-invoice | SUPERSEDED_BY_BACKEND | 6 files, 46 passed, 0 failed | 401 `{"error":"Missing authorization"}` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 7 | generate-subscription-invoice-pdf | SUPERSEDED_BY_BACKEND | 5 files, 41 passed, 0 failed | 401 `{"error":"Missing authorization"}` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 8 | connect-bank-account-oauth | SUPERSEDED_BY_BACKEND | 2 files, 7 passed, 0 failed | 401 `{"error":"Missing authorization"}` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 9 | sync-bank-account | DEAD | 1 files, 4 passed, 0 failed | 401 `{"error":"Missing authorization"}` | skipped (DEAD) | skipped (DEAD) | skipped (DEAD) |
| 10 | send-invitation-sms | SUPERSEDED_BY_BACKEND | 1 files, 70 passed, 0 failed | 401 `{"success":false,"error":"Missing authorization header"}` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 11 | send-invitation-whatsapp | SUPERSEDED_BY_BACKEND | 1 files, 6 passed, 0 failed | 401 `{"success":false,"error":"Missing authorization header"}` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 12 | send-payment-reminder | SUPERSEDED_BY_BACKEND | 8 files, 62 passed, 0 failed | 401 `{"error":"Missing authorization header"}` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 13 | handle-principal-transfer | SUPERSEDED_BY_BACKEND | 2 files, 13 passed, 0 failed | 410 `{"error":"This legacy edge endpoint has been retired","code":"EDGE_...` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 14 | bulk-import-execute | SUPERSEDED_BY_BACKEND | 10 files, 70 passed, 0 failed | 401 `{"error":"Missing authorization"}` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 15 | bulk-create-users | SUPERSEDED_BY_BACKEND | 4 files, 21 passed, 0 failed | 401 `{"error":"Missing authorization"}` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 16 | create-bulk-invitations | SUPERSEDED_BY_BACKEND | 2 files, 2 passed, 0 failed | 410 `{"error":"This legacy edge endpoint has been retired","code":"EDGE_...` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 17 | ai-generate-homework | SUPERSEDED_BY_BACKEND | 1 files, 7 passed, 0 failed | 410 `{"error":"This legacy edge endpoint has been retired","code":"EDGE_...` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 18 | get-network-usage | SUPERSEDED_BY_BACKEND | 1 files, 4 passed, 0 failed | 401 `{"error":"Missing authorization"}` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 19 | stripe-webhook | PROVIDER_WEBHOOK | 15 files, 101 passed, 0 failed | 400 `Invalid signature` (no `stripe-signature` header) | forged signature: 400 `Invalid signature`, 0 rows changed | correctly signed, no Stripe API key: 400 before any outbound call; with a synthetic `sk_test_` key: verified, then 500 `Invoice credit failed` (no owned local settlement target), 0 rows changed | not run live (no payment or tenant signing-secret rows on stack B); unit `cross-tenant-intent-binding_test.ts` 5 passed |
| 20 | initiate-mpesa-payment | SUPERSEDED_BY_BACKEND | 7 files, 56 passed, 0 failed | 401 `{"error":"Missing authorization header"}` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 21 | initiate-airtel-payment | SUPERSEDED_BY_BACKEND | 3 files, 12 passed, 0 failed | 401 `{"error":"Missing authorization header"}` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |
| 22 | onboarding-group | SUPERSEDED_BY_BACKEND | 8 files, 44 passed, 0 failed | 400 `{"error":"Internal server error"}` | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) | skipped (SUPERSEDED_BY_BACKEND) |

Totals: 99 test files, 716 tests passed, 0 failed, every file exit 0.

### stripe-webhook in detail

Stripe sends no user token, so the checks map as follows:

- No token: no `stripe-signature` header gives 400 `Invalid signature`, not 401. This is by design: the
  credential is the signature.
- Shut-out caller: a correctly formatted signature made with a random key gives 400 `Invalid signature`.
- Right caller: the runtime was recreated once with a synthetic `STRIPE_WEBHOOK_SECRET` (random, generated in
  scratch, never printed, deleted afterwards) and no Stripe API key. A correctly signed
  `payment_intent.succeeded` then got 400 `Invalid signature`. The handler refuses because the platform mode
  cannot be derived without `STRIPE_SECRET_KEY` (`tenant-signing-secret.ts:266-271`). That happens inside
  verification, before any Stripe or backend call. A second run added a synthetic `sk_test_` value (not a
  real key): the event verified, no tenant resolved ("Cannot resolve tenant ... no dedup marker will be
  recorded"), and the handler returned 500 `Invoice credit failed` ("captured Stripe payment has no owned
  local settlement target"), which Stripe would retry. Afterwards the container was recreated without either
  value, and `docker inspect` showed 0 `STRIPE*` variables.
- Before and after every run: `payments=0`, `subscription_payments=0`, `webhook_logs=0`,
  `payment_gateway_settings=0`, `subscription_invoices=0`, and `invoices=61` with
  `max_updated=2026-11-27 23:54:03.993+00`. Nothing was written.
- Cross-tenant: not run live. Stack B has no payment row and no tenant Stripe signing secret, and creating
  them would change stack B. The unit tests cover it (`cross-tenant-intent-binding_test.ts` 5 passed,
  `dedup-tenant_test.ts` 7 passed).

### Unchecked supabase-js writes

`node scripts/scan-edge-unchecked-writes.mjs`: "281 files, 116 write sites — checked=93 port=17 builder=4
returned=2 UNCHECKED=0". No unchecked write was found, so no fix and no new test.

## Findings

1. Hosted containment still blocks every function. `_shared/release-contained-serve.ts` answers 503 unless
   `SUPABASE_URL` is literal loopback. This proof uses that local exemption (the runtime sees
   `http://127.0.0.1:8000`). On hosted Supabase every function, kept or not, will answer 503 until the ADR-007
   release envelope replaces the containment. A hosted deploy alone serves nothing.
2. The edge registry contradicts the payment path (Part 1): `edge-function-registry.helper.ts` marks every
   webhook `NOT_RETAINED`, yet Stripe settlement enters through `stripe-webhook` and subscription M-Pesa
   accepts only a `functions/v1/mpesa-webhook` callback. Owner decision, not changed here.
3. `stripe-webhook` settles through the backend (`BACKEND_URL` + `/api/v1/internal/stripe/*`). In this
   profile the runtime can reach only `api-gw`, and `BACKEND_URL` is unset, so settlement fails closed with 503
   (`canonical-stripe-settlement.ts:74-79`). A self-hosted launch that keeps `stripe-webhook` needs a reviewed
   route from the runtime to the backend. Settlement itself was not exercised.
4. `onboarding-group` answers a request with no token with 400 `{"error":"Internal server error"}` instead of
   401. It throws "Not authenticated" into its generic catch, so it fails closed and writes nothing. Not fixed:
   the function is `SUPERSEDED_BY_BACKEND` and must not be deployed, and the status code is not a money, auth
   or entitlement inconsistency.
5. Dependency integrity: the runtime does not read the repository's `deno.lock`. Remote imports are fetched by
   specifier when `functions-warm-cache.sh` runs, then served from the cache volume. Most specifiers pin an
   exact version. `send-email-ses` imports `npm:@aws-sdk/client-ses` with no version, so its code depends on
   when the cache was filled. It is not a kept function.

## Independent verification (2026-11-28, clone `w-verify-edge-functions-local-runtime-1128`)

- No-token count: 17 functions answered 401 (the `8fab2da683` commit message says 18; the table above is
  right). The other five: `handle-principal-transfer`, `create-bulk-invitations` and `ai-generate-homework`
  answer 410 `EDGE_ENDPOINT_RETIRED` with no handler code; `stripe-webhook` answers 400 `Invalid signature`
  before any read or write; `onboarding-group` answers 400 because the `auth.getUser()` failure throws into
  the generic catch at `onboarding-group/index.ts:403`, before its first write at line 181. All five fail
  closed.
- Raw output checked against the builder's kept files in `~/.hermes/cache/scratch/edge/`: `notoken.out` (all
  22 no-token rows), `unit/all.txt` (99 files; per-function file and pass counts equal every table row, 716
  total, every file `rc=0`), `egress.out`, `regression.log` (51 passed), `warm3.log` (67/67),
  `digests-repo.txt` and `digests-served.txt` (68 identical lines), `committed.sha` and `served.sorted` (603
  identical lines). The stripe row counts, the 500 `Invoice credit failed`, the health 200 and the
  unknown-name 404 exist only in the builder's job transcript (`hermes-sessions.jsonl`), not in a kept file.
  The scratch directory is pruned after 24 h idle, so none of this raw output is retained durably.
- Re-run here on stack B (only the profile's two containers recreated, then stopped again): the runtime's
  network mode is `container:<functions-loopback>` with no port bindings, and the namespace's only route is
  the internal `functions` subnet. From that namespace `http://1.1.1.1/` and `http://93.184.215.14/` give
  "Network is unreachable" and `example.com` does not resolve. With no token, `send-sms`,
  `send-invitation-email` and `send-whatsapp` answer 401, and `stripe-webhook` and `onboarding-group` answer
  400. `api-gw` was not re-attached, so the gateway path was not re-proven here (`health` answered 503).
- Image: `supabase/edge-runtime:v1.77.9` is the tag the pinned upstream compose uses. The index digest matches
  `sha256:6b850a2c...8343`, and the index has a linux/arm64 manifest `sha256:37da62f8...f982`. The vendored
  `main/index.ts` and `main/memory-pressure.ts` are byte-identical to upstream at `1fcd4205` and are listed in
  `VENDORED.md` with those SHA-256 values.
- Finding 6 (secrets): the runtime gets `JWT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_ANON_KEY`, as
  upstream does. The router passes its whole environment to every worker (`main/index.ts:375`), and the profile
  serves all 67 functions, so the 59 that must not be deployed also run with the service-role key. No function
  reads `JWT_SECRET`. Only the router uses it, and only when `VERIFY_JWT=true`, which is off by default, so the
  profile's default does not need it. The profile is a test harness, not a launch runtime.

## Served-source digests (for comparing the launch deploy)

`sh scripts/edge-function-digests.sh`, identical for the repo tree at `dea9e6d0da` and the tree served by
`bp-v1b-20261127-functions-1`. Columns: name, files, SHA-256 of `index.ts`, tree digest (SHA-256 of the
directory's `sha256sum` lines sorted by path). `_shared` is imported by every function.

| Directory | Files | index.ts SHA-256 | Tree SHA-256 |
|---|---|---|---|
| _shared | 164 | `-` | `aee0affc8f0dcb02e9027cccb76269f6502a984f178e856957de59cae7b7c4f7` |
| accept-invitation | 8 | `220129310ac7e43dd04c5f8c4fc8035124f8f43ce83c1b53f6b0e7cafde38347` | `8f808258d50d53040d7ca4c526b2c0ea257670071f87bdc83922f479a86962bd` |
| ai-generate-homework | 3 | `99283c5f12028ec1c14d9b305f4e75632b3e7d560a3755f7f81b9b2fedb85f77` | `20441181c231ce37827ac94c0c8ed7fe3a9c8dff68bd4e0390bb9b31f88ba33c` |
| ai-suggest-message | 1 | `9347ec82749c68e58802d6cb62905285b93391e0fb32c36ffafc8523383de29a` | `3acd743227550e4411417d0068c903e432c39ef904d0459a72041d1a5df69e9c` |
| ai-translate | 1 | `22953d2f1e8a15b8a4bf7e198f74235f554e68252efddb5dd4114528f9e94719` | `51f0caf99c7f566deed0ad4e0d49b19f8b45fba0e02a9d9dc0ed6e76dfa8a1d8` |
| airtel-webhook | 6 | `769753efd0d9230a7137492e593f3c938747041309ee2f1ab317b16de69a8b54` | `082f84c14e58c6c218839293e326e6350bcc386a98bb510fb41f53c7bf67772c` |
| bulk-create-users | 7 | `1bcfb212718e89e85cf2ef989f0be1f285119a674141bd37b0bb3274dd596653` | `d13c3b7a625472e2c853311e6326cdf32859fac7d75b0d639b842d47fc49961f` |
| bulk-import-execute | 15 | `104d5278cd693ec2c13502c0070d740ef95bcff92128dd52f65de80fc330d5fa` | `4253406926baea9deeee5831f1fd4cd52fff46b15d7c4d26b7062e132b7614a3` |
| bulk-import-validate | 3 | `59e432f942974a537202af6fc3cdbe9667a90d65f283b4669f29e41db7a6438e` | `b8dcffd9f234eb1992a645a7f77f01a7ecb47fb5c12d5010fef5ae3d1f06e4c1` |
| cleanup-test-users | 5 | `c92c1e6677b7cc79b24bd117efcb79090a126a383f63d619c2bd5104e91e41d1` | `86df4dd25635a7d98ede52fb0ba4bce105c88b39966aec2eee55c1cdd8bedb47` |
| compute-usage-snapshot | 6 | `c4fb44a3de4898f2391607ad9419b2d6ad822d184c4ffb0223ff0397fad08072` | `fd2a4d958e9e54c7edf9e2e5c967f52f93a08e6a3ad752d44269b1eda22c84c9` |
| connect-bank-account-oauth | 4 | `e8581bbafbb2e295b2d849e812ba7329ee1253521510b8d3e422c078f3a4f3bf` | `f65a2fed1b7499b703ee33aca79909f22a8080fc14a7b99d912d208a944d3b46` |
| create-bulk-invitations | 3 | `7ee3618e0d69d36e8ae605be176c7877120d7a7459976d8925069e60cef70eab` | `264e7e2611f04771dfc4ec486353c379219008c762db8cbfbdf6176efe467236` |
| create-invitation | 3 | `c50dc73b87152412084df216a75102f7366bbc256e4e868914850d93993698f3` | `4de4850663a1fed4148ae32b6d45592dc675135ca3b0525f13e9727b156a29f0` |
| create-stripe-payment-intent | 17 | `c30fc83b3b959440f75372433047f1e95e6416a507a67a2f23903ee570750413` | `a179158f2560a826840b81eb9afc09f87ea47029341212268ccee7f53f101d97` |
| download-submissions | 9 | `fd4acb7268ef19fd0b93e42e4e8f348b8a5fc1a881e62d9df3223eefbcfefd84` | `204f98291d6a0472bd7964a8b46cc010b71d3116585894279424fa5d3f69b2a4` |
| gdpr-delete-data | 2 | `fe78d518a705b45b40c18988c00f0a1603aded735598bb7ad4bb17148c62bd36` | `e25ebb300d477ecbcf418e8a59bcfa52286c84053180382533c7b743fda5b977` |
| gdpr-export-data | 5 | `c629e3fb211b9442396334beca2f6af5365538fc51299cb544e499bf82deca44` | `836a3588dacebf284a745f130548acf95bab27194edb48add10c900a2e0c1f8d` |
| generate-pdf-report | 11 | `7cedbffb8cea8b3af5ca083dc484637f77446383e7978c599914f86f3bdd6ead` | `cf7caa629c2526114adbe7166faeb3fd0d0a9553e7d5fcee367fb810dede6c88` |
| generate-receipt-pdf | 7 | `ca4f5461ca8a457faf90ec14bbe4bb52718cc49a6af7eb403977e17e7b1762f3` | `34eef584a966e443bf0d253ea2a3a351758bfc1eb7e233b0f43aebcef5913407` |
| generate-report-card | 11 | `333140328dbdc445000a2d0da915832f9b801e196503f3355b3c1db7e2a79e3e` | `e576c52a9d0628af32d86336da1e8698ce37e47a000184fcfcce54dbc98e75c1` |
| generate-student-report | 10 | `6e84089cddce6a4597d06f05802f3058863f7056433172936789d8bccfe6fe8a` | `eb18199c2cb50d8aa750a17a95f472557e4c66614250dc1778b72ad97b0445f0` |
| generate-subscription-invoice-pdf | 11 | `2fa690e29fac60dbea48dc6e334028af4f51af99d5ec3abb03dbd6c3c29dc12e` | `8b47cbdfd689c3f25740bd269a273059ae188bd640c2f065580e890b4e7206c8` |
| generate-subscription-invoice | 9 | `8b105a9eee30bcecc831f5443308f4962ac1100e328356bd804715fb0043c075` | `3f4651c11b85389b93e7c639c4a35a75c2b87cfa21f2668e978b5ccc849663ad` |
| get-attendance-report | 5 | `47b17f3e98547c407b1d744af67a4cbe56d32170a432aeebc235934e5aab4e87` | `9a43ba5f1255ad459773b5994f3879c6a93df0025f63779ed127f50c44f5c866` |
| get-class-performance | 7 | `12cfc4cfb4a31e0744039f59b24d14e02ff5fb13a2c4de37f41dfd40d27844e6` | `fc2163d5cc4387afc5886a31217abd9252d9f1ff7903c06f01d6b67677ad2100` |
| get-integration-credentials | 3 | `3e39cb039c1e2fc2f445925b5df703b105621a9640fd604b08312a82d4f0b567` | `d0aafdb58e06690c2f74212a202897a26c6622d74515fcfc448623d7e12c4221` |
| get-network-usage | 2 | `80b4a0e86276fb5efcee88269c206c944a55344cda5c26afc8b480fec09b0153` | `2052b0e5afd13f231f8f81a097b00444dbcdbf4b7d1397994fa7d0f373cae808` |
| get-platform-stripe-settings | 3 | `f079df4f52411c61853914741e582bfad4b0ea7318530a68de4fed0e14ba9e88` | `7d2c13f83da32c0967f2c10fc85ed4879afe4e456f8b2c16e87f13e9e353128d` |
| handle-principal-transfer | 4 | `4fc3ab14d9e5cbf75c6575b5a29640d05c55944e293fd2f4cf8b697a2581c756` | `6aecc730f2a618ce801590e1c4063a073eb0f13441de38c040c04eaf4453543d` |
| health | 2 | `462df67b4b4c86553d03a0ca7637070aa69c85e1b0c82c35ce4999a9718920df` | `3e66aa2a5084bfd8e7e2afd23656507fdfb107f33b869427d42673b8263c8703` |
| initiate-airtel-payment | 5 | `ae309bdcac15cf5422a635a771e6c1dded3954b29cd237d2659a1d906f1ef1ae` | `41807e2846b9abd4011446c3701ee9e6056709f5cc6816d1d0ff57bc4400952b` |
| initiate-card-payment | 1 | `548462875c8c51c0d2f7b93ac529a42538dc21bdafd2deaf1e69a3c13af82267` | `0d8d7fbb2aa8084e46a819ac97e32d392ac6bb3341792fd329055e8577dce711` |
| initiate-mpesa-payment | 14 | `4108c87f9a2dfa9fdc1498e788ebfb112d47985236043dfa220605ff2869faba` | `fa0b8a9cef6b1a2a122c352fa67ce2f7b570fd0fce3cd939cb7c1d078148ea21` |
| initiate-mtn-payment | 7 | `9c215ac0a31ee23f968179697287cf65e108aafb7e2c4e361644ae7e356bd4d0` | `b136c1280eae12626da5e1b9a926a57f774d9f2fdefb7290efe9a090448aea52` |
| mpesa-webhook | 15 | `e1dda252db6628961d10545e4b1504344f3c4b343d210140c44b3fa3cdf22474` | `b6b070fd9d25cb996fb24485e7ff8c7cc1513cb62c02822195bdd78059ae3918` |
| mtn-webhook | 10 | `ea69ab214e5ab57a494b37c1c53585a5564cf889a89a191ed1a5f987e8edb36a` | `15d66cae4f3d4566db346c4aab54e24bdecc4991280f990031a1097dd738379e` |
| onboarding-group | 14 | `b017435f6db7bf579246aec72ba3d1c69e94993ecd9fafc65b910459398e749a` | `a6dbeabaec289cafe180b3b785a9ff6fbfa966cde3f9e14de6aaf77cbe10540d` |
| onboarding-standalone | 12 | `f3996c5319612868e662cacb3f643a6e0e092017349c035a0876c9a123551881` | `1128ba4ece9dfc32da98f16d4842f31b69e7ed38dd05b8baa3aaebea8e9964c9` |
| process-bank-transfer | 1 | `64bd615352f9443c4099719b90a7cc34b660db2f3ae37bf6577c973e8d3eae15` | `0e2d51cbd96dfea55ad968869b4c239630334e8a035278cd7ea3b3dd36928b28` |
| process-fee-reminders | 21 | `052360771ad82613aa3f6ed253144ece49d19a4e4f29b9256163db1733ce71d8` | `ad454b07d334fed4e2e6e23ebc06eaae21c9ba2542e85464eae6078c7d8a8876` |
| process-notifications | 11 | `8c2a97a8be78ea11e02bb7e3f12c38cb09b6945a7e51e02513741ccd7449a26d` | `a6ea42af2c7ec466715709e1c244acce2f3955db939d51fabf95ede497195f50` |
| seed-production-test-data | 1 | `f33304662a2a45f197f6b077933ace45a95b5717aab23c4e6f0e3ffb8914cd0c` | `81624ed40c4b629314842aea3b8bfcf6380a2e89c59e0d1647467f9482cd63d0` |
| send-email-otp | 9 | `1242a6bfa6c6b06fd09cb86106d68dfa7b13146faff16992bac9157ba87a0520` | `1c289b4357351e1baa2dd2244d38891b8e0fc53e1a7a2fc837206c65b97a53ce` |
| send-email-ses | 2 | `ef9715fdf158be85599e80458aa14d01101b1f28e643df863d4393eda52fa71a` | `d4763474d47cd3ed2052de5a610d0916e36d96062c4edcc0ea4469db181dca9e` |
| send-email | 4 | `95169a0b3ad377a7784513e114cc2afd711293c554a8c8e829ca49de2ad808fe` | `3fbe9b9c6787ba0db574310e64ce4efb1d1b6fe0fbe93fc4bf9587aa1039c2fe` |
| send-invitation-email | 4 | `6e3201637cf0cb197a766d8a7de05fb32ab061b06cf020076b874ee023cd525f` | `594bf5322870838275438b6a6c1fbaea9470f26ff815374809ee0b542c6460e8` |
| send-invitation-sms | 2 | `6a845b1d309ea956ad720844b726dfe9a2668487d48c245cdfe5269fc2feae54` | `5fd76ebc71df4533c5bb17e9334c95c7c4a144373fc4bb92c719af9efe1fa9c6` |
| send-invitation-whatsapp | 2 | `8b53b53d4e9f12469509205cc9863311b69ef97d88c54ba8c99df8408fa5c08d` | `6486529ade2d37e743f48248e710c62ad8a1ab456070a5d41197e8be09d39028` |
| send-payment-reminder | 11 | `bed6f585eae1fa1342fef79afdef9b3d21b9bc171d511d9edd7c5f59b954a951` | `3717f3603706811c7e840054b00cf244dbfcb381bcd1ec40c6a4a9a5412b48ba` |
| send-resume-email | 4 | `bc06cc7bf177f3e550dc9c7d9d92282c3e26d9a2968ca502e57a72f4f756ef34` | `f3d579cbc658e9aec9b89352c073b990408b44276e0cd58b71a6e908dd3479d1` |
| send-sms | 6 | `9a7c76beeb9cb2f18ffd8a2a61f491dd268d12c74fe1e42180563a08d3b06619` | `26bdd5d938d92774e4c7675afb048967f430c9dccb1393d6b50574f6ddfdc31e` |
| send-verification-email | 3 | `e1adc1dd89d29937d65003cef0085fbdff840a280d815369acaa65c7bea854ad` | `2704c9116e24dd2bbe56d9944db852084a6bd1ca746bccd660ea46b6bb2ef89a` |
| send-whatsapp | 13 | `4380e842082f531cbad7b005fba3e288b80f8a084a53c4b5e36bb3299199c269` | `71fd48601707093f4871a151edda53f445c547953b5c5d76126d4e55ba5f234e` |
| store-integration-credentials | 7 | `d393491db4cdde8d3855a4cecc083a34dd53ec247f28144f31bc2fe9398bd5b9` | `ea8c1206804220d1c92ed1fd151d4dfd50433e6aa012b22d9407c01f9fa5ad24` |
| stripe-webhook | 20 | `42eb00e900ef07ca46005a65fd8dffe6498960c2a0fb5deab42b47caf1fb3ab5` | `efa96141361f6f50904a87f6df05bb595ddf8b4ab3b02cd786c4471e793181f7` |
| sync-bank-account | 2 | `3c1ce612681323470e6396d56c209449f128ef57d7b0531ea08b993bca1284b3` | `66b8f932f8e914d6ba99ed8b80a9d16c64267c5675fba365524843911dd39330` |
| test-email-connection | 2 | `dcbb3c85db4b6273717dd9bd0a3082427d24956fdc0ee5b79139664210819d4c` | `27456c2a1bc3d1c61094ff43a3a5fb64a96721050aa3b4e7e7c477ed3ffd396f` |
| test-mpesa-connection | 2 | `40c5e901d6548c4ba8cf53166bacc54599ba80c702dca7ddbce7194140a37d05` | `9cd5f6111c69eb85ad817b90aa19b0bb5cbcb345fcc656e84ca55eb33fa1220a` |
| test-sms-connection | 6 | `0eb1120047f35b30b448f6a5112f74fbdb9ff70a20fd46e2fd02ccbcc4e1bb05` | `1a15a68d62fb9dfc25148f537a38a3c52a2bfe5464d24f2e67b74e4929a684e8` |
| test-stripe-connection | 4 | `ff14de2968dadfff38efd5446beab24274da5f2d44d073ab3aadfd05307b7e07` | `bc96199ab3ea438c442b87195b9e2119470b4ccd2a35db2b3d70c0a90cf670a2` |
| test-whatsapp-connection | 5 | `22d23b54ac062a47fb378681ffdc6725c8aed1908177122a1d19ec0b53e4cf65` | `e5159c4ae36f8e5ab975f3a18e76e7b000eb7e83672d25d48a7fe9e6e10f447d` |
| verify-email-otp | 8 | `c28aac82f6d3fa2ca7995cee86e45fd566144d84053621add5d66b54f40a777a` | `24afea3613a39707f5d3c31d4399c43f1688c15a4e320374e9fd63b92713736a` |
| webauthn-authenticate | 5 | `55456bb9a5d8957ee7fa3637f344222e1231f8d6c88b8cd8263a349130a59e26` | `da3ca8dfa8cac129a6d71ba127628c9f79adb7254fa01336fcdabd7505fa20f3` |
| webauthn-register | 3 | `44c2bc80398911e12c2999754653189e4f1d3057dfa6c4c9938da48761ebba5f` | `309b43b7ad25d37a09faa0d4da78b68c8cf8a01b29f2bf485efb2b3e38cec922` |
| webauthn-verify-auth | 3 | `0c9d9ab7b4eb0edb108d7f9c15c6202cbfeedc93ea0afdd31c716e2b676be090` | `2d1ed4ce11dcdc60ddf61d7199e9457cf952ca1cad33e2835be2a4f5ce4050c0` |
| webauthn-verify | 3 | `2517e64803e5c4852fa1d476cc7f68d9b0e91f25777a48e904a41494c8703df2` | `d2b97b99f3f161df8ef9c0d431569995a20b0f0661dde3d6ccb5b4526f09bfe1` |
| whatsapp-webhook | 14 | `89e6e4fec4cf91726ad7d4489d4688824977927c3cfbc0d7211a32d32a28f909` | `bc5142b01bf2d481015a86cd5f0c94d665b72ec981eff1187ce62ce44b6479a9` |

## What this does not show

- Not Supabase's hosted platform: no hosted auth configuration, secrets store, quotas, regions or cold starts.
  The hosted runtime's version and routing may differ from `edge-runtime v1.77.9`.
- No provider call was made: no Stripe, Daraja, Airtel, MTN, Meta or SMS API, and no real provider callback
  was replayed. The provider-side callback destinations were not checked.
- Role and cross-tenant behaviour of the 21 skipped functions was not tested live (only their unit tests and
  the no-token refusal). `stripe-webhook` cross-tenant refusal was not tested live (unit tests only).
- The public origin does not route `/functions/v1` on stack B, so no browser-path request was made.
- The hosted deploy itself is still to do at launch, after finding 1 is resolved and the owner decides the
  retention list. The exact commands for the functions Part 1 keeps (not run here; each function only if the
  release profile enables its provider or channel):

```bash
# Provider webhooks. The provider sends no Supabase JWT, so these five must be deployed with the platform
# JWT check turned off: add the Supabase CLI's JWT-verification opt-out flag to this command. The flag is
# not spelled out here because this job's command guard rejects its spelling.
supabase functions deploy stripe-webhook mpesa-webhook airtel-webhook mtn-webhook whatsapp-webhook \
  --project-ref "$SUPABASE_PROJECT_REF"
# Invoked by NestJS with a service-role JWT (platform JWT check stays on).
supabase functions deploy send-invitation-email send-sms send-whatsapp --project-ref "$SUPABASE_PROJECT_REF"
# Then compare the deployed source with the digests above (download each deployed function, then run
# sh scripts/edge-function-digests.sh on the download directory), and delete every other deployed function.
```

## Retained functions: live proof (2026-11-28)

Clone `w-edge-retained-functions-live-proof-1128`, branch `feature/edge-retained-functions-live-proof-20261128`,
from dev tip `40d739f0a0`. `supabase/functions` is identical to `dea9e6d0da` (the tree served in Part 2), so the
digests above still apply. Only the three functions `edge-function-registry.helper.ts` marks RETAINED were
exercised: `send-sms`, `send-whatsapp`, `send-invitation-email`. No code or test was changed by this work.

### Setup

- Stack B only. Only the profile's containers were created (`functions`, `functions-loopback`, from this
  clone's compose files plus one scratch override), plus one scratch stub container `bp-edgeproof-stub`. The
  running `api-gw` was attached to the internal `functions` network with `docker network connect` and
  detached at the end. No B service was restarted or recreated. No journey run was active (`docker ps` showed
  no runner container and `pgrep -f run-journey-b` found nothing).
- Data: B's two seeded synthetic tenants, called A (`Synthetic Demo School`, KE) and B (`Synthetic P3 Second
  Tenant`, NG) below. Synthetic phone numbers and `@example.invalid` addresses only.

### Provider replacement, and why it is faithful

A local stub stands in for each provider's HTTP edge. Nothing left the internal network, and no real key was
used. The functions' own "provider not configured" mode was not used for the positive path, because in that
mode all three answer 503 `simulation: true` before reserving an idempotency key or calling out. That would
leave the send, replay and metering code unexercised.

- The stub is a `node:24-slim` container on the internal `functions` network only. It has the network aliases
  `bp-synth.api.infobip.com`, `graph.facebook.com` and `api.resend.com`, and serves HTTPS with a leaf
  certificate for those three names, signed by a throwaway scratch CA. It answers each route with the response
  shape the function's own parser expects (`classifyInfobipResult`, `whatsAppSendAccepted`, Resend `id`). It
  logs one line per request (host, path, whether an `Authorization` header was present, the body's key
  names), never a value.
- The runtime got synthetic `INFOBIP_API_KEY`, `RESEND_API_KEY` and `WHATSAPP_API_KEY` values (random, made
  at run time, never printed) and `INFOBIP_BASE_URL=https://bp-synth.api.infobip.com`. The function code and
  the hardcoded URLs (`https://graph.facebook.com/v18.0/...`, `https://api.resend.com/emails`) were not changed.
  Docker DNS resolves those names to the stub only because the runtime's namespace is on the internal network
  and has no other resolver.
- TLS verification stayed on. The scratch CA was **added** as a trust root (`DENO_TLS_CA_STORE=mozilla,system`
  with `SSL_CERT_FILE` set to the CA). `DENO_CERT` alone is not honoured by this runtime. The runtime refused
  the stub three times before it was accepted, and every refused request failed closed:
  - CA not trusted: `invalid peer certificate: UnknownIssuer`.
  - CA trusted, but LibreSSL's default SHA-1 signature: `UnsupportedSignatureAlgorithmContext`.
  - EC key: `UnsupportedSignatureAlgorithmForPublicKeyContext`.
  - An RSA-2048/SHA-256 certificate was then accepted.
- Why this is faithful: the function runs exactly what production runs. That is its own HTTP client, real
  certificate and hostname checks, the provider's URL path, its own response parsing, and its own writes to B's
  database through `api-gw`. Only the far end differs. Production sends an `api_key`/`Bearer` to the real host;
  the stub checks only that the header is present. Provider-side behaviour, such as rejections, throttling and
  delivery receipts, was not exercised.

### 1. Positive path, invoked by the backend

The backend's compiled helpers were invoked inside the running B backend container (`docker exec ... node`,
no restart), with the backend's own `SupabaseService` (`dist/supabase/supabase.service.js`) built from the
container's environment. That is the same client, credential and URL resolution production uses:
`functions base host=api-gw:8000 path=/functions/v1`. A pass-through spy calls the real
`client.functions.invoke` and records the answer. The helper sources in the B tree have the same SHA-256 as
this clone's.

| Call site (registry) | Function | Function answered | Backend outcome | Stub requests |
|---|---|---|---|---|
| `finance-reminder-delivery.helper.ts` `deliverInvoiceReminder` sms | send-sms | 200 `{"success":true,"message_id":"synth-ib-1"}` | `{"status":"sent"}` | 1 |
| same, again (same `dispatchId`, so same key) | send-sms | 200, same cached body | `{"status":"sent"}` | 0 |
| `deliverInvoiceReminder` whatsapp, 2 recipients | send-whatsapp | 200 `success:true`, 2 `message_ids`, `simulation:false` | `{"status":"sent"}` | 2 |
| same, again | send-whatsapp | 200, same cached body | `{"status":"sent"}` | 0 |
| `provisioning-attempt-reconciliation.helper.ts` `deliverPendingAccountSetup` | send-invitation-email | 200 `{"success":true,"message_id":"synth-re-4"}` | resolved (acknowledged) | 1 |
| same, again (`account-setup:<auth_user_id>`) | send-invitation-email | 200, same cached body | resolved | 0 |

- What the functions wrote for A:
  - `sms_logs`: `status=sent`, `external_id=synth-ib-1`, `+254` (tenant A's country code, from
    `tenants.country_code`).
  - `communication_logs`: 2 rows, `status=sent`, `provider_message_id=wamid.SYNTH2/3`.
  - `usage_counters` `whatsapp_messages`: `count_value=2`, for A's local month (`period_start=2026-10-31
    21:00:00+00`, which is 1 November in Africa/Nairobi).
  - Every `idempotency_keys` row completed with status 200.
- Headers sent: `send-sms` and `send-whatsapp` were sent only `x-idempotency-key` plus the client's own
  service-role `Authorization`. `send-invitation-email` was sent an explicit service `Authorization` plus
  `x-idempotency-key`.
- Not exercised live: `communications-dispatch.helper.ts` (send-sms). Its paid-channel permit is minted only
  by the locked claim transaction (`consumePaidCommunicationDispatchPermit`), which needs a real
  communication. Its invoke has the same body keys (`tenant_id`, `phone_number`, `message`) and header as
  the finance call, but this run does not prove it.
- In `deliverPendingAccountSetup`, only `auth.admin.generateLink` was replaced by a stub that returns a
  synthetic link. A real call would mint a recovery token on a seeded account. Its `functions.invoke` is the
  real client, and `serviceKey` is the value production passes.
- Before the certificate was accepted, three runs of the same driver showed the failure path. `send-sms`
  answered 500 and left its tracking row `pending` and its key open. The retry got 409 `"in_doubt":true` and
  was not sent again. `send-invitation-email` answered 409 `in_doubt`, and its retry was refused the same way.
  `send-whatsapp` answered 207 with both recipients failed (connect error, so nothing was accepted) and nothing
  metered. The backend recorded `failed` for all three and never `sent`.

### 2. Refusals, live

These are direct requests to `http://api-gw:8000/functions/v1/<fn>` from a throwaway container on the
internal network. The user token is a real GoTrue password sign-in of B's seeded teacher, whose profile is
in tenant A. It was logged out afterwards (204).

| Case | send-sms | send-whatsapp | send-invitation-email |
|---|---|---|---|
| No token | 401 `Missing authorization header` | 401 | 401 |
| Anon key | 403 `Messaging relay requires an internal service caller` | 403 | 401 `Invalid or expired token` |
| Garbage bearer | 403 | 403 | 401 |
| User token (tenant A), body tenant A | 403 | 403 | 403 `Invitation email dispatch requires an internal service caller` |
| User token (tenant A), body tenant B | 403 | 403 | 403 |
| Service credential, no `x-idempotency-key` | 400 `X-Idempotency-Key is required for outbound delivery` | 400 | 400 `Failed to send email` |
| Service credential, body tenant B | 200, acted for B | 200, acted for B | 200, sent |
| Same key, same body (replay) | 200, cached body | 200, cached body | 200, cached body |
| Same key, different body | 409 `X-Idempotency-Key was already used for a different delivery` | 409 | 409 |

The stub log has 7 requests in total: 4 from the backend runs and one per "service credential, body tenant B"
row. No refused request and no replay reached the stub. All B rows (`sms_logs` B=1, `communication_logs` B=1,
`usage_counters` B=1, `idempotency_keys` B=3) come from the three service-credential rows. The tenant-A user
token naming B wrote nothing.

**Cross-tenant: what the code does (finding 7).** The only credential the three functions accept is the
platform service-role key. `authorizeServiceSendCaller` (`_shared/send-auth.ts:40-76`) compares it to
`SUPABASE_SERVICE_ROLE_KEY`; `send-invitation-email` accepts only `authorizeSendCaller`'s `service` result. That
key carries no tenant, so there is no "credential for tenant A". The tenant is taken from the request body:
`send-sms/index.ts:61` `const tenant_id = body.tenant_id;`, `send-whatsapp/index.ts:116`
`const tenantId = body.tenant_id ?? "";`, `send-invitation-email/index.ts:73`. Live, the service credential
with body tenant B sent for B: B's country code `+234`, B's `communication_logs` row and B's usage counter.

The registry's `tenant_gate: 'server_derived_tenant'` therefore holds only on the backend side. Each call site
passes a tenant the backend derived (`payload.tenantId`, `event.tenant_id`). The function does not derive or
check the tenant itself, and a holder of the service-role key can act for any tenant. Tenant-bound callers
(user tokens) are refused, so B is never touched by one. Two comments are stale against this code:
`_shared/send-auth.ts:24-26` says the tenant is "ALWAYS derived from the authenticated identity", and
`send-sms/index.ts:58-60` describes user callers the function no longer admits. Making the functions bind the
tenant needs a tenant-scoped server credential, such as a short-lived backend-signed claim. That is a
security-design decision for the owner and is not changed here.

### 3. supabase-js writes in the retained functions

`node scripts/scan-edge-unchecked-writes.mjs`: "281 files, 116 write sites — checked=93 port=17 builder=4
returned=2 UNCHECKED=0". By reading, every write the three functions can reach is listed below. Each one
inspects `{ error }`:

| Write | Error handling |
|---|---|
| `send-sms/index.ts:152` `sms_logs.insert` | `smsTrackingWriteConfirmed` (:160). Callers throw or return 503 before any send (:203, :228, :292). |
| `send-sms/index.ts:166` `sms_logs.update` | Confirmed (:171). A failure returns 503 `in_doubt` and leaves the key open (:326, :343, :376). |
| `send-whatsapp/index.ts:302` `communication_logs.insert` | `deliveryLogWriteConfirmed` (:317). The recipient is skipped and never sent or billed. |
| `send-whatsapp/index.ts:373`, `:400` failure `update` | Confirmed and logged (:380, :407). Their loss leaves an unaccepted, unbilled message `pending`. That is tracking only, not money, auth or entitlement. |
| `send-whatsapp/provider-mapping.ts:28` mapping `update` | Confirmed (:37). Otherwise it queues a repair (next row). |
| `send-whatsapp/provider-mapping.ts:39` `webhook_logs.insert` | `error` checked (:52). `queued`/`unrecorded` keeps the replay open and returns 503 `in_doubt` (index.ts:454). |
| `send-whatsapp/usage-metering.ts:130` `rpc('increment_usage_counter')` | `error` returned. index.ts:429 keeps the key open and returns 503 `in_doubt` when sends were accepted. |
| `_shared/delivery-idempotency.ts:105` reservation `insert` | `error` checked; anything but `23505` throws 503. |
| `_shared/delivery-idempotency.ts:143` expired-row reclaim `update` | `error` checked (:153). |
| `_shared/delivery-idempotency.ts:220` completion `update` | `error` and the row count checked (:225); throws 503. |

`send-invitation-email` writes only through the three `delivery-idempotency` sites (index.ts:126, :145). No
unchecked money, auth or entitlement write was found, so there is no fix and no new test. The functions'
existing unit tests were run through the repository wrapper:

- `send-sms`: 3 files, 12 passed.
- `send-whatsapp`: 7 files, 44 passed.
- `send-invitation-email`: 1 file, 12 passed.
- 0 failed, every file `rc=0`.

**Observation 8 (entitlement metering, not an unchecked write).** `increment_usage_counter`
(`supabase/migrations/20260709130000_increment_usage_counter.sql`) increments only `count_value`. Live, A's
row read `count_value=2 current_value=0`. `analytics/usage-metrics.service.ts:57` and
`entitlements-quota.service.ts:143` read `count_value`, so they see the sends. The platform over-quota report
(`platform/platform-quota-breaches.helper.ts:57-65`) reads `current_value`, so it never sees WhatsApp usage.
This is the R78 column split that `entitlements-quota-usage.helper.ts` fixed for its own writer. The fix needs
a new migration, which is outside this task's lanes. Not changed.

### 4. Durable evidence

Directory (outside the git tree): `~/Projects/BrightPath-runtime/evidence/edge-functions-20261128/`.

- `earlier-run-20261127/`: all 37 files that were still in `~/.hermes/cache/scratch/edge/` (the Part 2/3 raw
  output the independent verification checked, including `notoken.out`, `unit/all.txt`, `regression.log`,
  `warm3.log`, the digest lists, `committed.sha` and `served.sorted`). The stripe row counts and the 500
  `Invoice credit failed` still exist only in the builder's transcript. In the copied `before.json` and
  `after.json`, every key, secret and database password value is empty: the compose config was rendered without
  the env files.
- `this-run/`: 41 files. These are the raw outputs (backend driver runs 1-4, refusal probe, stub log, row
  counts before and after each phase, row details, cleanup, unit and scanner output, runtime error lines,
  `docker ps` before and after) and `inputs/` (driver, probe, stub, override and count scripts, and the
  public CA and leaf certificates). No private key, and no generated synthetic key value, was saved.
- `SHA256SUMS`: 78 lines, one per file; `shasum -a 256 -c` gives 78 `OK`. The file's own SHA-256 is
  `9cd339456e732c0177d54780995ae30912956db9d2a45d054b05c932303c1272`. Selected lines:
  - `839c05aa9f66d6c5ebf7870c06d8dd9f2ce237f5ea357937bfcd89a09fc67dd7  ./this-run/backend-driver-run4.out`
  - `60e25cf34a09c06e66cb4836bad07c4964b756bd0c0e9ec4c512f04afe131e5e  ./this-run/refusal-probe.out`
  - `9fe5a0d86456fb34443ab5a9caec01f167c039bee13b4d3d63914357fc844fda  ./this-run/stub-after-probe.out`
  - `b9ab1052e2c438ceb48e6e4a303f55c1b881b17ebfbd5f9ae27bc882bca18916  ./this-run/counts-before.txt` (and
    `counts-after-cleanup.txt`: same digest, same content)

### 5. Stack left as found

- `docker ps` before: the nine B services up, `api-gw`, `auth`, `backend`, `db`, `mailpit`, `rest` and
  `storage` `(healthy)`, and `caddy` and `meilisearch` with no health check. The two profile containers were
  `Exited` (left by the verification run).
- `docker ps` after: the same nine services in the same states, compared line for line. Both profile
  containers and the stub were stopped and removed by name, and `api-gw` is back on `bp-v1b-20261127_app`
  only. The `bp-v1b-20261127_functions` network (internal, now empty) and the `functions-deno-cache` volume
  were kept, as before. The public B health check answers 200.
- Rows: every row this run created was deleted in one transaction, with expected-count assertions: 5
  `sms_logs`, 9 `communication_logs`, 2 `usage_counters` and 15 `idempotency_keys`. The counts afterwards equal
  the counts before: `sms_logs=0`, `idempotency_keys=141`, `communication_logs=0`, `webhook_logs=0`,
  `usage_counters=0`, `auth_sessions=62`, `auth_refresh_tokens=135`, `tenants=2`, with an unchanged
  `max_updated`.

### What this does not show

- No real provider was called. Provider acceptance, rejection, throttling and delivery receipts are stubbed.
  The stub accepts any credential.
- The hosted Supabase gateway and platform JWT check were not used (the runtime's `VERIFY_JWT=false`).
- The `communications-dispatch` call site was not invoked live.
- No tenant-scoped service credential exists, so "credential for A, body names B" can only be shown as the
  tenant-less service key acting for B (finding 7). Fixing that is an owner decision.
