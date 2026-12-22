# PR 921 targeted preflight remediation

Scope: the five reported reds only; not a complete preflight, release approval,
or a new canonical backend verification run. Source input:
`e2784c6c43325d240d1b7fff1b263f859a1e096e`.

The requested `work/preflight-e2784c6c43.log` is absent from this checkout.
Consequently, the before evidence below is from commands executed in this
worker session, not a reconstruction of the orchestrator's historical log.

## Before, cause, and local remediation

1. Legacy Dart digest coverage: invoking `inspectDigestCoverage` reported
   `uncovered generated Dart part: lib/src/model/learner_onboard_membership_dto.g.dart`.
   The full canonical `--check` independently reproduced the same failure
   (exit 1). The orphan inventory also found
   `tenant_subscription_terms_view.g.dart` and
   `tertiary_feature_phone_check_in_dto.g.dart` in that same model directory.
   The canonical `packages/dart-sdk/tool/regenerate_contract_apis.sh --write`
   reconciled the orphan build_runner outputs (exit 0); no generated Dart
   source was hand-edited. `git diff --exit-code -- packages/dart-sdk` exited 0:
   the canonical tracked source was already fresh; the leftovers were local.
2. Preconditions: `bash scripts/ci-local-gates-preflight.sh` exited 1 with
   `deno 2.9.8 found, .deno-version pins 2.9.0 — [12] compares exactly`, and a
   transient occupied port 8080. The check is run with the existing exact Deno
   pin via `npx --yes --package=deno@2.9.0 -c 'bash scripts/ci-local-gates-preflight.sh'`.
   No pin is changed and no other job's process is stopped.
3. Override compatibility: `node scripts/check-override-runtime-compat.mjs`
   exited 1 with `installed pnpm package not found: ws@7.5.14`.
4. Planted-name lint proof: the original five tests existed, but the command
   exited 1 with only two passes because the clean fixture could not import
   `globals`. This is an incomplete installation, not a floor disagreement.
5. Scripts/deploy lint exited 2 because `eslint.config.mjs` could not import
   `globals`; it did not reach warning analysis.

The existing root manifest already declares `globals`. The existing lockfile
already supplies the compatibility pins. Running
`CI=true nice -n 10 pnpm install --frozen-lockfile --ignore-scripts` completed
successfully. No manifest, lock, lint rule, test assertion or floor was changed.
The initial noninteractive install without `CI=true` only displayed a confirmation
prompt; the subsequent CI-mode command performed the actual reinstall.

## Passing targeted evidence at the source input

All commands below ran in this worker session. Temporary probes after initial
reproduction use `TMPDIR=$HOME/.hermes/cache/scratch`; heavy work uses `nice -n 10`
after the worker memory guard.

- Pinned-Deno preconditions, exit 0:
  `PASS: every tool, pin, dependency tree, receipt and repository precondition is present.`
- Preflight detector selftest, exit 0:
  `PASS: preflight selftest (an empty tool PATH is refused and every required tool is named)`
- Exact ci-local-gates section [7c], exit 0:
  `PASS: override compatibility selftest (11 mutations: exactness, maps, locks, audit, orphan, tracked inventory, smoke wiring)`
  `PASS: exact override maps/locks, all active direct imports, and 8 representative consumer smokes`
- Exact section [15c] with the runner's unchanged `node_test_floor` function,
  exit 0:
  `PASS (5/5, floor 5)`
  `PASS (1/1, floor 1)`
  `PASS: scripts/deploy zero-warning lint`
- `node --test --test-concurrency=3 packages/dart-sdk/tool/contract_surface.test.mjs packages/dart-sdk/tool/regenerate_contract_apis.test.mjs`, exit 0:
  `ℹ tests 17`
  `ℹ pass 17`
  `ℹ fail 0`
- Canonical legacy writer, exit 0:
  `Generated the complete legacy Dart SDK runtime library from backend/openapi.json (OpenAPI Generator 7.20.0)`
- Post-writer digest inventory, exit 0:
  `PASS: no uncovered generated Dart parts; inventoried 10641 Dart sources`
- Independent post-writer
  `nice -n 10 bash packages/dart-sdk/tool/regenerate_contract_apis.sh --check`,
  after the memory guard and with the scratch TMPDIR, exit 0. This reran the
  pinned generator, normalization, package resolution, formatting, build_runner,
  analyzer and full surface comparison, rather than reusing the writer's
  temporary output.
- Post-check inventory through `inspectOpenApi`, `inspectSurface` and
  `inspectDigestCoverage`, exit 0:
  `PASS: legacy inventory has 192 APIs, 5213 models, 5416 generated sources, and 10641 inventoried Dart sources`

Sections [7c] and [15c] were extracted verbatim through the file tool and executed
with `bash -c`; the rest of the local CI mirror was not executed.

## Boundary and handoff

All five targeted reds are locally cleared at the source input. The committed
change is this receipt only: the fixes were restoration of the existing locked
dependencies, use of the already-declared Deno pin, and canonical writer cleanup
of ignored generated leftovers, not changes to source contracts or thresholds.
A documentation commit changes HEAD and therefore invalidates a prior
HEAD-bound backend receipt; the preconditions pass above is explicitly bound to
the source input, not to a later documentation-only receipt commit. A new full
preflight requires a new canonical backend receipt at its own exact HEAD.
