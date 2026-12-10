# Flutter installed-stable migration — 2026-12-08

## Scope and decisions taken

Roadmap items 35 and 49; owner instruction: never downgrade Flutter. This is
local implementation evidence, not release approval or device-tier evidence.

`flutter --version && flutter upgrade --verify-only` returned:

```text
Flutter 3.50.1 • channel stable • https://github.com/flutter/flutter.git
Tools • Dart 3.14.0 • DevTools 2.61.0
The latest version: 3.50.2 (revision 7ba05ddf9b)
Your current version: 3.50.1 (revision ae9b586f34)
```

Decision: target installed stable 3.50.1, as explicitly instructed when a newer
stable is available; do not install 3.50.2 or put an older SDK on PATH. `.fvmrc`
remains the single version authority consumed by all Flutter-installing
workflows. Their triggers, permissions, job names and action revisions are not
changed. The ADR-012 host driver now invokes `flutter` from the caller's PATH
instead of an absolute path to the retired SDK.

Historical audit/device logs and their replay scripts retain their original SDK
observations. Rewriting those recorded 3.44.2 commands/results as 3.50.1 would
falsify evidence. The attendance-model comment about the old SDK's Arabic digits
is also a historical observation, not a toolchain pin.

## Dependency resolution

The initial `flutter pub get` failed with:

```text
So, because brightpath depends on both test ^1.31.0 and freezed ^3.2.6-dev.1, version solving failed.
```

Only the existing Freezed constraint changes (`^3.2.6-dev.1` to `^4.0.1`).
`flutter pub get` chooses its compatible closure while retaining unrelated
locked versions. The two design libraries below become direct dependencies
because the new SDK deprecates its old Material/Cupertino entry points.

| Package                 | Old lock     | New lock | Reason                                                        |
| ----------------------- | ------------ | -------- | ------------------------------------------------------------- |
| freezed                 | 3.2.6-dev.1  | 4.0.1    | Support analyzer 13 and the SDK test graph                    |
| analyzer                | 12.1.0       | 13.3.0   | Compatible generator/test intersection                        |
| _fe_analyzer_shared     | 99.0.0       | 103.0.0  | Analyzer closure                                              |
| dart_style              | 3.1.8        | 3.1.14   | Analyzer-compatible generator formatter                       |
| drift_dev               | 2.34.0       | 2.35.3   | Analyzer-compatible Drift generator                           |
| sqlparser               | 0.44.5       | 0.45.1   | Drift generator closure                                       |
| flutter_riverpod        | 3.3.2        | 3.5.0    | Coordinated Riverpod generator/runtime closure                |
| riverpod                | 3.3.2        | 3.5.0    | Coordinated Riverpod closure                                  |
| riverpod_annotation     | 4.0.3        | 4.0.8    | Coordinated Riverpod closure                                  |
| riverpod_generator      | 4.0.4        | 4.0.10   | Analyzer-compatible Riverpod generator                        |
| riverpod_analyzer_utils | 1.0.0-dev.10 | 1.0.0    | Riverpod generator closure                                    |
| test                    | 1.31.0       | 1.32.0   | SDK-pinned test_api 0.7.14                                    |
| test_api                | 0.7.11       | 0.7.14   | flutter_test SDK pin                                          |
| test_core               | 0.6.17       | 0.6.20   | Test runner closure                                           |
| matcher                 | 0.12.19      | 0.12.20  | SDK test closure                                              |
| clock                   | 1.1.2        | 1.1.3    | SDK closure                                                   |
| stack_trace             | 1.12.1       | 1.12.2   | SDK closure                                                   |
| meta                    | 1.18.0       | 1.19.0   | SDK closure                                                   |
| intl                    | 0.20.2       | 0.20.3   | SDK localization pin                                          |
| vector_math             | 2.2.0        | 2.4.4    | SDK closure                                                   |
| material_ui             | absent       | 1.13.0   | Official standalone Material library; direct import migration |
| cupertino_ui            | absent       | 1.1.8    | Official standalone Cupertino library and delegates           |
| listen                  | absent       | 1.0.1    | SDK closure                                                   |
| yaml_edit               | absent       | 2.2.4    | SDK closure                                                   |
| code_builder            | 4.11.1       | removed  | Pub removed the orphaned old generator closure                |
| mockito                 | 5.6.4        | removed  | Pub removed the orphaned old generator closure                |

`build_runner` stays 2.15.1, `json_serializable` stays 6.14.1, Drift runtime
stays 2.34.3, and SQLite/SQLCipher selection is unchanged. No lockfile entries
were removed by hand. `flutter pub get --enforce-lockfile` passed for both the
app and legacy Dart SDK.

Major-upgrade migration sources read in this session:

- https://pub.dev/packages/freezed/changelog — 4.0.0 supports analyzer 13;
  constructor-parameter `final` syntax is no longer supported. The app has no
  `@freezed`, `@unfreezed` or direct analyzer imports to migrate.
- https://pub.dev/packages/analyzer/changelog — 13.0.0 changes parameter and
  argument AST APIs. These are consumed by the resolved generators, not by app
  code; generation exercises that compatibility.
- https://pub.dev/packages/material_ui — documented import, localization and
  legacy-widget bridge migration. Imports move to the official standalone
  libraries, without introducing a web shell or desktop target.
- https://pub.dev/packages/material_ui/changelog — standalone design-library
  behavior and release notes.
- https://docs.flutter.dev/release/breaking-changes/migrate-to-built-in-kotlin/for-app-developers
  — supported legacy-KGP flags and the compilerOptions DSL.

## Code generation and localization compatibility

The copied legacy SDK build cache initially failed with a snapshot-version
mismatch. `dart run build_runner clean && dart run build_runner build` repaired
that local cache using the installed SDK and the existing lockfile. Subsequent
app generation used `dart run build_runner build`; generated build_runner parts
remain ignored, as before. Generated OpenAPI source was not hand-edited.

The new SDK initially reported 423 analysis diagnostics: deprecated design
library/delegate references and one redundant rendering import. The import
migration removes the redundant import and switches hand-written UI/tests to the
standalone native design libraries.

Flutter 3.50.1's own `gen-l10n` template still emits the deprecated SDK-global
Material and Cupertino delegate names. The documented `header-file` option in
`l10n.yaml` supplies import namespaces backed by two small delegate adapters.
The generated delegate list therefore resolves to the same modern localization
types used by the UI. Library documentation binds those namespaces in every
locale output. No new ignore, analyzer exemption or hand-edit to generated
output is used. All eight localization files are regenerated with
`flutter gen-l10n`.

`localization_rtl_test.dart` adds assertions that the generated delegate list
contains the modern Material and Cupertino delegates. Existing translated
locale, RTL, accessibility and native widget assertions remain intact.

The generator emits a language-version notice for analyzer 13 versus SDK Dart
3.14; the app's language floor remains unchanged, generation succeeds, and
strict `flutter analyze` reports no diagnostics. This notice is not suppressed.

## Verification completed before native builds

Commands run in fail-fast order: dependency resolution, generation, strict
analysis, then scoped tests. The final localization-generation/analysis run:

```text
No issues found! (ran in 5.4s)
Flutter localization generation and strict analysis exit_code=0
```

Explicit offline/security command, from `apps/flutter`:

```sh
nice -n 10 flutter test --concurrency=2 --no-pub --reporter=expanded \
  test/core/offline test/core/sync test/sync test/core/auth \
  test/session_custody test/core/network
```

Output:

```text
01:39 +1214: All tests passed!
Scoped sync/custody/redirect tests exit_code=0; log=apps/flutter/build/latest-stable-security.log
```

This explicitly includes:

- `test/core/offline/` sync queue/replay, ownership, fencing and recovery tests;
- `test/core/offline/custody/` and `test/core/auth/` custody/retirement tests;
- `test/core/sync/`, `test/sync/` and `test/session_custody/`;
- `test/core/network/authenticated_redirect_policy_test.dart`;
- `test/core/network/authenticated_redirect_trust_test.dart`.

A separate invocation selected changed `*_test.dart` files, excluding the
security directories already run, with `--concurrency=2`:

```text
Changed Flutter test files selected: 172
02:06 +1419: All tests passed!
Changed-file Flutter tests exit_code=0
```

These are scoped runs, not the full suite or gate [40]. Per the final CTO
machine rule, the orchestrator must run the full Flutter suite and section [40].
Its floor remains 2916; this change adds assertions, not test cases.

Workflow verification after the sole workflow-comment edit:

- `python3 scripts/test-verification-workflow-guards.py`: exit 0;
- registry, Flutter workflow fixture and size-floor tests: 17 passed, exit 0;
- `bash scripts/test-flutter-workflow-guards.sh`: exit 0;
- workflow selftest with the installed Python 3.12 on PATH: 4 accept, 40 reject,
  0 misclassified, exit 0. The system Python 3.9 first rejected the checker's
  existing `str | None` annotation; no checker was weakened to accommodate it.

Spec traceability, tenancy invariants, behavioral proofs, ratchet maintenance,
OpenAPI breaking/freshness/response-schema checks all returned exit 0. Gate
floors and verification wiring returned exit 0 (48 wiring tests passed). ADR-012
host driver tests returned exit 0 (12 tests).

## Native builds and remaining work

The original Android build failed because Gradle 8.14 was below the SDK's
minimum 9.3.1. The Android toolchain moves to the installed Flutter template's
Gradle 9.5.0 / AGP 9.3.1 / Kotlin 2.4.20, with the upstream distribution
checksum pinned. The app uses the typed AGP ApplicationExtension and Kotlin
compilerOptions DSL, removing the old deprecation suppression. Existing
legacy-KGP compatibility flags remain because two locked plugins still use KGP;
those warnings are not hidden.

`nice -n 10 flutter build apk --debug` returned exit 0:

```text
✓ Built build/app/outputs/flutter-apk/app-debug.apk
Android debug build with typed AGP DSL exit_code=0; log=apps/flutter/build/latest-stable-apk.log
```

Xcode 27.2 was present. `nice -n 10 flutter build ios --no-codesign` returned
exit 0:

```text
✓ Built build/ios/iphoneos/Runner.app (35.5MB)
iOS unsigned build exit_code=0; log=apps/flutter/build/latest-stable-ios.log
```

CocoaPods regenerated only its tool-version line in `ios/Podfile.lock` (1.16.2
to installed 1.17.0); pod versions and checksums did not change. iOS also
reports that the locked `open_filex` and `workmanager_apple` plugins use the
CocoaPods fallback rather than Swift Package Manager. These are visible
future-compatibility warnings, not hidden failures or new desktop targets. The
outputs are debug Android and unsigned iOS compile artifacts, not store
artifacts or production/device evidence.

## Localization mutation and final self-check

After canonical generation in dependency order, the final strict analysis
returned:

```text
No issues found! (ran in 6.2s)
Final Flutter strict analysis exit_code=0
```

The mutation changed the Material adapter to the English-only default delegate
and ran only the existing registration case:

```sh
nice -n 10 flutter test --concurrency=2 --no-pub --reporter=expanded \
  test/i18n/localization_rtl_test.dart \
  --plain-name 'all seven languages are registered'
```

The expected failing run returned:

```text
00:00 +0 -1: supportedLocales registration all seven languages are registered [E]
Localization delegate mutation exit_code=1 (expected nonzero)
```

The adapter was restored immediately. Running the complete existing
`test/i18n/localization_rtl_test.dart` suite then returned:

```text
00:00 +11: All tests passed!
Restored localization suite exit_code=0
```

The self-check ran: changed-source review, same-shape design import/pin sweep,
line-cap audit (208 non-generated Flutter library inputs; maximum 199 lines;
zero violations), whitespace check, clause/tenancy/behavioral/ratchet checks,
gate floors and wiring. No backend/portal production source, DTO, migration,
baseline, floor or suppression was added. ESLint has no Dart/Kotlin/Python
configuration in this repository; Dart is checked by strict Flutter analysis and
the changed Python host driver by its existing unittest suite. Formatting was
limited to this newly authored evidence document, not existing specs.

Full Flutter tests and section [40] remain NOT RUN (orchestrator), per the
standing CTO machine rule. Their floor is untouched. No graph-convergence,
release-readiness, signed-artifact or live-production claim is made.
