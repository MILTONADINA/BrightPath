# Preflight section B, second wave: rows G5.5 and G3.3 (2026-11-28)

Tree: batch 37 clone (`w-preflight-w2-a-release-census-finance-scope-1128`),
base `ea75b97b69` (Merge dev into batch 37), which holds preflight parts 1 to 4
and their records `docs/evidence/preflight-b*-20261128.md`. Local evidence only:
no deployed build, no canonical backend receipt, no live service. Backend
commands ran from `backend/` after `npx prisma generate` with `NODE_PATH` set to
the pnpm tslib directory; jest capped at `--maxWorkers=2`. This file proposes
evidence-cell text; it does not edit `docs/release/V1_PREFLIGHT_EVIDENCE.md` or
`docs/release/V1_PREFLIGHT_GAPS.md`.

The working tree carried three modifications before this work that are not
part of it and are not committed here (`backend/openapi.json`,
`packages/dart-sdk/lib/src/model/sync_operation_batch_dto.dart`,
`packages/dart-sdk/lib/src/model/sync_operation_record_dto.dart`: the generic
sync `operation_id` enum loses `students.delete` and `classes.delete`). They
are outside this job's lanes and left for the owner of that change.

## G5.5 / 137

Criterion: current-capability/profile/resource navigation and deep links cannot
publish candidates.

Before: PARTIAL. Part 1 (`preflight-b1-authz-proofs-20261128.md`) built the
guard-level census `release-operation-disabled.census.G5.5.spec.ts` over the
reflected AppModule graph; its record named the remaining step "an HTTP run of
the census against the built release artifact".

### The release build on this tree

`cd backend && npm run build` (the configured release build: `nest build`,
`verify-build-artifact.js`, `verify-build-catalogue.js`) exits 1 on this tree:

    PASS: backend build artifact is complete (7708 source modules, 7710 emitted modules, 28080 local edges)
    FAIL: operation catalogue does not match the built artifact:
      orphan: catalogue operation backend:GET /api/v1/security/gate-passes has no handler in the built artifact
      ... (6 orphans: security gate-passes x2, incidents, stats; students counseling sessions x2)
    EXIT 1

`nest build` completed and the emitted module graph verified, so `dist/` is
complete; only the G2.2 catalogue check refused. The orphans are rows of
`backend/operation-catalogue.json` (outside this job's lanes; the catalogue's
admission fields are off-limits). This is a G2.2 regression on the merged
tree, not something this row can close. The census below ran against that
emitted `dist/`.

### What a production boot of the artifact needs

A first boot of `dist/serverless.js` with `NODE_ENV=production` and the
placeholder environment, without a build allowlist, refuses to start (startup
totality, `release-catalogue-startup.service.ts`):

    BOOT/HANDLER ERROR RELEASE.CATALOGUE.REFUSED: MISSING_MAPPING=2802,UNRECOGNIZED_BINDING=4 | UNRECOGNIZED_BINDING:POST /api/v1/auth/web-session/login; ...

So a release-restricted artifact boots only with `RELEASE_BUILD_ALLOWLIST_JSON`
(as `deploy/selfhost/docker-compose.practice-release.yml:45` supplies), and the
release build exclusion then unmounts every handler the allowlist does not
name. An allowlist naming every catalogue id also refuses (the 4 BFF
web-session entries are not compiled while the BFF is off). A boot whose
allowlist included the GENERIC_SYNC entries showed a shadowing effect: the
mounted `POST /api/v1/sync/:table` captures static non-catalogued paths, e.g.

    SYNC POST /api/v1/sync/intents 503 {"code":"RELEASE_AUTHORITY_UNAVAILABLE", ...}

(also `/sync/operations`, `/sync/repair-advisories`), so those answer the
containment 503 instead of the 404. The harness therefore uses the widest
TYPED allowlist; an approved profile allowlist that names a generic-sync id
would reintroduce the shadowing (finding, for the profile owner).

### Built

`scripts/release-artifact-http-census.test.mjs` (5 node:test tests, registered
in `scripts/ci-local-gates.sh` gate [6] with floor 5). In the test process it:

- strips ambient runtime/provider variables, sets the
  `check-openapi-freshness.mjs` placeholder environment with
  `NODE_ENV=production` and a `DATABASE_URL` on closed port `127.0.0.1:1`, and
  `chdir`s to a fresh empty directory so no environment file is read;
- reads the built AppModule graph from `dist/` BEFORE the boot (the exclusion
  deletes route metadata) and classifies every compiled binding: 2802 with no
  catalogue entry, 5 legacy GENERIC_SYNC, 85 typed, 2 probes (pinned);
- derives the widest typed allowlist (every non-GENERIC_SYNC catalogue entry the
  graph compiles, closed under dependencies; 87 = 85 typed + 2 probes) and boots
  `dist/serverless.js`, the handler `backend/api/index.js` re-exports, behind a
  node:http server on 127.0.0.1;
- sends one HTTP request per binding (path parameters filled with a UUID) and
  asserts, for each of the 2802 non-catalogued bindings and the 5 generic-sync
  bindings: status 404; `success:false, data:null` and an error member exactly
  equal to the registered O-53-4 member (`RELEASE.OPERATION.DISABLED`,
  `message_key error.release.not_available_for_school`, `retryable:false`,
  `client_transition not_available_for_school`, `next_action
  CONTACT_ADMINISTRATOR`, ...), which carries no path, binding or operation
  name; and `meta` holding exactly `{timestamp, path, method}` with the
  caller's own path and method. The same check passes for a path that never
  existed in any build, so a compiled-but-unadmitted route is
  indistinguishable from a never-built one;
- asserts every typed catalogue binding is mounted and is NOT that refusal
  (today all 85 answer `503 RELEASE_AUTHORITY_UNAVAILABLE`: no boot policy is
  installed).

No docker, no network beyond localhost, no database query: every census route
is refused by the router's not-found handler before any guard.

Path echo: the error member never echoes the path. The global envelope's
`meta.path` does echo the caller's own request path (the exception filter does
so on every response, including a never-built path). It carries nothing the
caller did not send and no route template, but if "no path echo in the
refusal" is meant to cover the whole body, `meta.path` is a finding for the
API envelope owner (HttpExceptionFilter); this job did not change it.

### Commands and result lines

    cd backend && npm run build
    FAIL: operation catalogue does not match the built artifact:
    EXIT 1

    node --test --test-timeout=580000 scripts/release-artifact-http-census.test.mjs
    G5.5 HTTP census: non-catalogued=2802 refused-404-disabled=2802
    G5.5 typed answers: 503 RELEASE_AUTHORITY_UNAVAILABLE x85
    ℹ tests 5
    ℹ pass 5
    ℹ fail 0

Mutation proof (the built refusal removed: in
`dist/release-catalogue/adr007-unregistered-route.helper.js`,
`isReleaseRestrictedRuntime(process.env)` replaced by `false`, then the
byte-identical backup copied back, `cmp` clean):

    G5.5 HTTP census: non-catalogued=2802 refused-404-disabled=0
    ℹ pass 2
    ℹ fail 3      (mutated)
    ℹ pass 5
    ℹ fail 0      (restored)

    node --test scripts/script-tests-registered.test.mjs
    ✔ registered floor equals the real test count

### Proposed evidence cell (status PARTIAL)

> 2026-11-28 (`docs/evidence/preflight-w2-a-release-census-finance-scope-20261128.md`):
> HTTP census against the built artifact,
> `scripts/release-artifact-http-census.test.mjs` (5 tests, gate [6] floor 5,
> mutation-proved): `dist/serverless.js` booted in-process, release-restricted
> (NODE_ENV=production), placeholder env, no database, localhost only, with the
> widest typed build allowlist (87); all 2802 non-catalogued compiled bindings
> and the 5 legacy generic-sync bindings answer 404 RELEASE.OPERATION.DISABLED
> with the registered error member, byte-identical to a never-built path;
> all 85 typed bindings are mounted and answer the ADR-007 containment 503,
> never the disabled refusal. A production boot without a build allowlist
> refuses to start (RELEASE.CATALOGUE.REFUSED). Still open: `npm run build`
> exits 1 on this tree (6 orphan rows in `backend/operation-catalogue.json`,
> G2.2); `meta.path` echoes the caller's own path in the envelope (owner
> decision); a profile allowlist naming a GENERIC_SYNC id would let
> `POST /sync/:table` capture static `/sync/*` paths; the run is against the
> widest typed allowlist, not an approved profile allowlist, and not a deployed
> artifact; signed projection end to end; `/departments`-style portal modules
> beyond the profile's ABSENT list. Closer: ENG (catalogue orphans, then rerun
> on the profile allowlist), API owner (`meta.path`), release receipt.
