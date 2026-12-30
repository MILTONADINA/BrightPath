# Flutter native routing verifier repair (R2)

## Decisions taken and boundary

The verifier's blocker is a native page/transition regression, not a request to
change navigation policy. This repair retains `origin/dev`'s Material page
semantics on both Android and iOS, including its nested `ShellRoute`. It does
not substitute `CupertinoPage` for iOS: dev uses `MaterialApp.router`, whose
`MaterialPage` delegates transitions to the active platform theme.

API lookup was against the installed sources before implementation:

- `go_router-17.3.0/lib/src/pages/material.dart`: automatic detection imports
  `package:flutter/material.dart` and searches for that exact `MaterialApp`; its
  default page carries the state key, name/path, combined path/query arguments
  and restoration ID.
- `go_router-17.3.0/lib/src/builder.dart`: both builder-only `GoRoute` and
  `ShellRoute` fall back to the automatic adapter. An unrecognized app uses
  `NoTransitionPage`. Explicit `pageBuilder` is the supported escape hatch.
- `go_router-17.3.0/lib/src/route.dart`: public constructors expose the route,
  navigator, observer, redirect, exit and restoration fields retained here. Its
  changelog does not introduce standalone Material detection in 17.3.0.
- Installed Flutter `packages/flutter/lib/material.dart` deprecates the legacy
  entry point after `v3.47.0-0.0.pre`, directing consumers to `material_ui`.
  This is a deprecation, not removal or a runtime requirement to switch app
  types. Keeping standalone Material avoids those diagnostics while meeting the
  required clean analysis; no legacy ancestor or second app is inserted.
- Both installed legacy Flutter and standalone Material `PageTransitionsTheme`
  defaults select `PredictiveBackPageTransitionsBuilder` on Android and
  `CupertinoPageTransitionsBuilder` on iOS. The regression test pins those
  builder types and both forward/reverse durations to the active theme.

`native_material_routes.dart` explicitly supplies standalone `MaterialPage`s
recursively for builder-only routes and shells, preserving custom page builders
and redirect-only routes. It preserves keys, route metadata, navigator identity,
observer notification policy, redirects and exit callbacks. Unknown route kinds
fail explicitly rather than silently getting zero-transition pages. The typed
unavailable error page uses the same adapter and retains both existing actions.

Same-shape sweep: `apps/flutter/lib` originally contained one `ShellRoute`
(`core/router/app_router.dart`) and no explicit custom page builders. Adapting
its complete route tree covers imported route lists as well as inline routes;
there are no remaining unadapted production builder-only paths in that tree.

## Red, green, mutation, restored green

All commands below ran on installed Flutter 3.50.1 / Dart 3.14.0. Flutter's
parallelism option is `--concurrency=2`, not Jest's `--maxWorkers`.

Command (from `apps/flutter`):

    flutter test --no-pub --concurrency=2 test/core/router/production_router_transitions_test.dart --reporter expanded

Before production changes, the permanent production-router test failed all four
Android/iOS root-push and shell-child cases:

    PRODUCTION ROUTER PROBE: platform=android; page=NoTransitionPage<void>; transition=0ms
    RED production-router exit_code=1

After explicit native page construction:

    PRODUCTION ROUTER PROBE: platform=android; page=MaterialPage<void>; transition=450ms
    PRODUCTION ROUTER PROBE: platform=iOS; page=MaterialPage<void>; transition=500ms
    GREEN production-router exit_code=0

Mutation: replace only the production `nativeMaterialRoutes([...])` call with
`List<RouteBase>.of([...])`, bypassing the adapter. The same four cases fail:

    MUTATION bypass-native-adapter exit_code=1

The adapter was restored. The permanent test additionally asserts in-flight
animation, reverse duration, page metadata/restoration identity, retained shell
element, nested navigator ownership and successful pop back to `/home`:

    00:01 +4: All tests passed!
    RESTORED production-router exit_code=0

The test is collected by the existing unrestricted `flutter test` in gate [40]
and Flutter CI. No new runner, maintenance entry point, script corpus, floor or
baseline is introduced or modified.

## Dependency constraint and historical count correction

Decision taken: use the requested smallest Freezed 4 constraint, `^4.0.0`. There
is no demonstrated requirement for a `4.0.1` lower bound. The unchanged lockfile
still records the solver's `4.0.1` selection.

Command (from `apps/flutter`): `flutter pub get --enforce-lockfile`:

    freezed 4.0.1 (4.0.3 available)
    PUB minimum-constraint exit_code=0

Historical source comparison, before this repair's new test was committed:
`git diff origin/dev...HEAD -- apps/flutter/test`, parsed for added/removed
`test(` / `testWidgets(` declarations and added `expect(` calls:

    REVIEWED HEAD source test-case declarations changed=0
    REVIEWED HEAD added localization assertions=2
    FULL-SUITE +2 attribution: not explained by added source test cases; per-test run receipts required

Thus the reported 4,766 versus 4,764 cannot honestly be attributed to two new
source test cases. Their identities/cause are not established by the repository
comparison. Reconcile the orchestrator's two per-test event receipts; do not
invent names or infer a cause from the two added assertions. This repair itself
adds four explicitly named platform/route cases, independently exercised above.

## Other executed checks

Scoped command (from `apps/flutter`):

    flutter test --no-pub --concurrency=2 test/core/router test/core/capabilities/capability_shell_router_agreement_test.dart test/app_root_typed_wake_test.dart test/i18n/localization_rtl_test.dart --reporter expanded

    00:06 +57: All tests passed!
    SCOPED Flutter suites exit_code=0

`flutter analyze --no-pub`:

    No issues found! (ran in 13.0s)
    FLUTTER analyze exit_code=0

`flutter build apk --debug --no-pub`:

    ✓ Built build/app/outputs/flutter-apk/app-debug.apk
    ANDROID debug build exit_code=0

This is a local debug artifact, not native release approval. The build still
warns about existing plugins applying Kotlin Gradle Plugin.

`bash scripts/mobile-dart-sdk.sh --check`:

    PASS: mobile Dart SDK matches backend/openapi.json (OpenAPI Generator 7.20.0 + build_runner)
    MOBILE SDK freshness exit_code=0

`bash packages/dart-sdk/tool/regenerate_contract_apis.sh --check` completed:

    Normalized 1345 nested BuiltValue assignments across 5180 generated model types and 12 invalid JsonObject scalar defaults
    FAIL: committed legacy Dart SDK runtime surface is stale:
    stale (2):
    lib/src/api/audit_api.dart
    lib/src/model/update_invoice_dto.dart
    LEGACY SDK freshness exit_code=1

`git diff --exit-code origin/dev HEAD -- backend/openapi.json packages/dart-sdk scripts/mobile-dart-sdk.sh scripts/mobile-dart-sdk`:

    SDK inputs versus origin/dev exit_code=0

An isolated `git archive origin/dev` snapshot under ignored
`apps/flutter/build/r2-origin-dev-sdk.uyImOG/` ran the same complete legacy
check, without switching this branch or changing the generated SDK. It completed
with the identical stale-file list:

    FAIL: committed legacy Dart SDK runtime surface is stale:
    stale (2):
    lib/src/api/audit_api.dart
    lib/src/model/update_invoice_dto.dart
    ORIGIN DEV LEGACY SDK freshness exit_code=1

Therefore complete legacy freshness is NOT passing; the two stale runtime files
also fail on dev, rather than being introduced by this Flutter repair. Per the
owner's explicit disposition, no generated files or freshness guard were edited.

`node --test --test-concurrency=2 packages/dart-sdk/tool/contract_surface.test.mjs`:

    ℹ pass 13
    LEGACY SDK surface-guard tests exit_code=0

After the final platform-transition assertions, the regression file was rerun
alone, together with analysis:

    FINAL native-transition analysis=0 tests=0

The final debug APK rebuild also completed:

    FINAL ANDROID debug build exit_code=0

Self-check ran: spec traceability, tenancy, behavioural proofs, maintenance
policy, gate floors and `r122-verification-wiring.test.mjs` (48 tests):

    SELF-CHECK traceability=0 tenancy=0 behavioural=0 ratchet=0 gate-floors=0 wiring=0

Additional commands: `node scripts/check-flutter-async-test-waits.mjs`,
`node scripts/check-openapi-breaking.mjs`,
`node scripts/check-openapi-response-schemas.mjs`, and
`node scripts/check-openapi-freshness.mjs`:

    FLUTTER async test waits exit_code=0
    OPENAPI breaking=0 response-schemas=0
    PASS: backend/openapi.json exactly matches a fresh deterministic export
    OPENAPI freshness exit_code=0

The requested root `npx eslint` invocation cannot find a root flat config (exit
2). Retrying with `--config apps/portal/eslint.config.js` exits 0 but explicitly
ignores every Dart/YAML target as having no matching configuration; this is NOT
an ESLint-clean claim. Native analysis is the applicable lint gate. Only the two
authored Dart files were formatted with `dart format`; no existing spec or
unrelated file was reformatted.

Full Flutter/backend/portal suites and complete gate [40]: NOT RUN
(orchestrator), per the final machine rule. No deployment, release admission,
production effect or full-suite pass is claimed.
