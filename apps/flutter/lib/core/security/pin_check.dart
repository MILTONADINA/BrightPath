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
library;

import 'dart:io';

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

  // ---------------------------------------------------------------------------
  // Extract pin constant values from the source file.
  // We look for lines like:
  //   static const String _primaryPin = 'SOME_VALUE'; // ...
  // ---------------------------------------------------------------------------
  final pinPattern = RegExp(
    r"static const String (_primaryPin|_backupPin)\s*=\s*'([^']+)'",
    multiLine: true,
  );

  final matches = pinPattern.allMatches(source).toList();

  if (matches.isEmpty) {
    _fail(
      'Could not parse pin constant declarations from certificate_pinner.dart.\n'
      'Expected lines matching:\n'
      "  static const String _primaryPin = '<value>';",
    );
  }

  final issues = <String>[];

  for (final m in matches) {
    final name = m.group(1)!;
    final value = m.group(2)!;

    if (_isPlaceholder(value)) {
      issues.add(
        '  $name = \'$value\'\n'
        '    ^ This is a placeholder. Replace with the real SHA-256 SPKI '
        'Base64 pin.\n'
        '    Generate with:\n'
        '      openssl s_client -connect brightpath-backend-delta.vercel.app:443 </dev/null \\\n'
        '        | openssl x509 -pubkey -noout \\\n'
        '        | openssl pkey -pubin -outform DER \\\n'
        '        | openssl dgst -sha256 -binary \\\n'
        '        | base64',
      );
    }
  }

  if (issues.isNotEmpty) {
    _fail(
      'CERTIFICATE PIN CHECK FAILED\n\n'
      'The following pins are still set to placeholder values:\n\n'
      '${issues.join('\n\n')}\n\n'
      'Update certificate_pinner.dart and re-run this check before '
      'building a release.',
    );
  }

  // ---------------------------------------------------------------------------
  // Extra sanity: warn if both pins are identical (backup should differ).
  // ---------------------------------------------------------------------------
  if (matches.length == 2) {
    final v1 = matches[0].group(2)!;
    final v2 = matches[1].group(2)!;
    if (v1 == v2) {
      _warn(
        'WARNING: _primaryPin and _backupPin are identical.\n'
        'The backup pin must be the hash of the *next* rotation certificate, '
        'not the same certificate.\n'
        'This is not a blocking error, but you should fix it before the '
        'next certificate rotation.',
      );
    }
  }

  _pass(
    'Certificate pin check passed.\n'
    'All ${matches.length} pin(s) appear to be real SHA-256 SPKI Base64 values.',
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/// Mirrors the heuristic in [CertificatePinner._isPlaceholder]:
/// a real pin is exactly 44 chars; a placeholder is composed of a single
/// repeated character (ignoring trailing '=').
bool _isPlaceholder(String pin) {
  if (pin.length < 44) return true;
  final body = pin.replaceAll('=', '');
  return body.split('').toSet().length == 1;
}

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
