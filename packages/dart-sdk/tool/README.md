# Generated Dart toolchain

Both SDK projections are generated and formatted with Dart 3.14.0 (stable), the
Dart SDK bundled with Flutter 3.50.1. `apps/flutter/.fvmrc` pins that Flutter
release; the Flutter CI, Android, iOS, release and code-quality workflows all
consume that file rather than selecting a separate Dart release. Both generator
scripts reject any other Dart version before generation. Keep those pins and
this document together when upgrading Flutter; do not downgrade Flutter to
reproduce an older formatting result.

Run from the repository root with that Flutter's `bin` directory on PATH:

    bash packages/dart-sdk/tool/regenerate_contract_apis.sh --selftest
    bash packages/dart-sdk/tool/regenerate_contract_apis.sh --write
    bash scripts/mobile-dart-sdk.sh --write
    bash packages/dart-sdk/tool/regenerate_contract_apis.sh --check
    bash scripts/mobile-dart-sdk.sh --check

Both generators pin OpenAPI Generator 7.20.0 through wrapper 2.30.2. Resolve the
generated package before formatting to bind formatting to its own
pubspec/package_config language version. Legacy runtime formatting runs on the
directory (bounded argv), before build_runner emits serializer parts; the mobile
pipeline formats after build_runner. Never run a repository-wide formatter over
either generated tree. After regeneration, run each freshness check twice before
reviewing and re-pinning the generated-tree digest in the backend
surface-conformance baseline.

The legacy generator's `--selftest` and local gate [27] both register the
runtime surface and formatter tests. Flutter analysis/build generation and the
app suite belong to gate [40]; shared-host workers run the affected test files
at concurrency 2 and leave the full suite to the orchestrator.

Flutter localization output is separately generated with `flutter gen-l10n` from
`apps/flutter/l10n.yaml` into `lib/l10n/app_localizations_generated/l10n`. This
dedicated folder also remains inside the existing Flutter workflow and edit-hook
generated path prefix and terminal `/l10n/app_localizations*.dart` coverage
shape, without changing those out-of-scope controls. The configured header-file
is emitted by gen-l10n; the cap classifier requires its exact generated marker,
the generator's lint header, the dedicated directory and localization filename
shape. Authored files, including l10n helpers or unmarked files inside that
directory, retain the 200-line cap and the 200-file scan floor.

The external pre-accept battery is not repository-owned. In its cap loop,
replace only the Flutter arm with this exact arm (keep all other arms
unchanged):

    apps/flutter/lib/*) ;;

Immediately after the loop, before `ok "god-file caps checked"`, run this exact
line:

    python3 scripts/code-quality-subgates.py flutter-god-files || no "Flutter god-file caps"

That delegates to the same header-aware classifier, retains authored limits and
scan floors, and does not add a broad generated-folder/path-only exemption.
