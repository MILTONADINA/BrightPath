/// Build-time certificate pin validation script.
///
/// Run this as a pre-build safety check before every release build to ensure
/// that placeholder certificate pins have been replaced with real values:
///
/// ```sh
/// dart run lib/core/security/pin_check.dart
/// ```
///
/// Exit codes:
///   0 — both pins look like real SHA-256 SPKI Base64 values.
///   1 — one or more placeholder pins detected; build should be aborted.
///
/// Integrate into CI with:
///   dart run lib/core/security/pin_check.dart || exit 1
///
/// Or add to your release Makefile / fastlane lane before `flutter build`.
///
/// The same rules also run inside `flutter test` — see
/// `test/core/security/pin_check_test.dart`, which applies
/// [analysePinnerSource] to the real `certificate_pinner.dart` on disk. This
/// script is the standalone entrypoint; the test suite is the gate.
library;

import 'dart:io';

import 'pin_check_rules.dart';

void main() {
  // ---------------------------------------------------------------------------
  // Locate certificate_pinner.dart relative to this script.
  // ---------------------------------------------------------------------------
  final scriptPath = Platform.script.toFilePath();
  final scriptDir = File(scriptPath).parent.path;
  final pinnerPath = '$scriptDir/certificate_pinner.dart';
  final pinnerFile = File(pinnerPath);

  if (!pinnerFile.existsSync()) {
    _fail(
      'Cannot find certificate_pinner.dart at: $pinnerPath\n'
      'Run this script from the repository root with:\n'
      '  dart run lib/core/security/pin_check.dart',
    );
  }

  final source = pinnerFile.readAsStringSync();
  final issues = analysePinnerSource(source);

  final failures = issues.where((i) => i.isFailure).toList();
  if (failures.isNotEmpty) {
    _fail(failures.map((i) => i.message).join('\n\n'));
  }

  for (final issue in issues) {
    _warn(issue.message);
  }

  final count = parsePinDeclarations(source).length;
  _pass(
    'Certificate pin check passed.\n'
    'All $count pin(s) appear to be real SHA-256 SPKI Base64 values.',
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/// Print a green success message and exit 0.
void _pass(String message) {
  stdout.writeln('\x1B[32m[pin_check] $message\x1B[0m');
  exit(0);
}

/// Print an amber warning to stderr (non-fatal).
void _warn(String message) {
  stderr.writeln('\x1B[33m[pin_check] $message\x1B[0m');
}

/// Print a red error message to stderr and exit 1.
Never _fail(String message) {
  stderr.writeln('\x1B[31m[pin_check] $message\x1B[0m');
  exit(1);
}
