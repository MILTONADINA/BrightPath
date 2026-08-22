/// Pure, importable rules behind the build-time certificate pin guard.
///
/// `pin_check.dart` is a `dart:io` CLI entrypoint — it calls `exit()`, so it
/// can never be imported by the test runner. Everything that can actually be
/// wrong lives here instead, so `flutter test` asserts the *subject* rather
/// than a hand-copied duplicate of it.
library;

import 'certificate_pinner_hash.dart';

/// Matches the pin constant declarations inside `certificate_pinner.dart`:
///
/// ```dart
/// static const String _primaryPin = '<value>';
/// ```
final RegExp pinDeclarationPattern = RegExp(
  r"static const String (_primaryPin|_backupPin)\s*=\s*'([^']+)'",
  multiLine: true,
);

/// Severity of a single finding produced by [analysePinnerSource].
enum PinCheckSeverity {
  /// The release build must be aborted.
  failure,

  /// Worth fixing, but not blocking.
  warning,
}

/// One pin constant recovered from `certificate_pinner.dart`.
class PinDeclaration {
  const PinDeclaration(this.name, this.value);

  /// The Dart identifier, e.g. `_primaryPin`.
  final String name;

  /// The Base64 pin literal it is assigned.
  final String value;
}

/// One problem found in the pinner source.
class PinCheckIssue {
  const PinCheckIssue(this.severity, this.message);

  final PinCheckSeverity severity;
  final String message;

  bool get isFailure => severity == PinCheckSeverity.failure;
}

/// Extracts every `_primaryPin` / `_backupPin` declaration from [source].
List<PinDeclaration> parsePinDeclarations(String source) =>
    pinDeclarationPattern
        .allMatches(source)
        .map((m) => PinDeclaration(m.group(1)!, m.group(2)!))
        .toList();

const String _openSslRecipe =
    '      openssl s_client -connect brightpath-backend-delta.vercel.app:443 </dev/null \\\n'
    '        | openssl x509 -pubkey -noout \\\n'
    '        | openssl pkey -pubin -outform DER \\\n'
    '        | openssl dgst -sha256 -binary \\\n'
    '        | base64';

/// Applies the guard to the text of `certificate_pinner.dart`.
///
/// Returns every finding, in report order. An empty list means the pins look
/// like real SHA-256 SPKI Base64 values. Callers must abort a release build
/// when any returned issue [PinCheckIssue.isFailure].
///
/// The placeholder heuristic is [isPlaceholderPin] — the same function the
/// runtime guard `CertificatePinner._assertPinsConfigured` uses, so the
/// build-time check and the runtime check can never disagree.
List<PinCheckIssue> analysePinnerSource(String source) {
  final declarations = parsePinDeclarations(source);

  if (declarations.isEmpty) {
    return const [
      PinCheckIssue(
        PinCheckSeverity.failure,
        'Could not parse pin constant declarations from '
        'certificate_pinner.dart.\n'
        'Expected lines matching:\n'
        "  static const String _primaryPin = '<value>';",
      ),
    ];
  }

  final placeholders = declarations
      .where((d) => isPlaceholderPin(d.value))
      .map(
        (d) => "  ${d.name} = '${d.value}'\n"
            '    ^ This is a placeholder. Replace with the real SHA-256 SPKI '
            'Base64 pin.\n'
            '    Generate with:\n$_openSslRecipe',
      )
      .toList();

  if (placeholders.isNotEmpty) {
    return [
      PinCheckIssue(
        PinCheckSeverity.failure,
        'CERTIFICATE PIN CHECK FAILED\n\n'
        'The following pins are still set to placeholder values:\n\n'
        '${placeholders.join('\n\n')}\n\n'
        'Update certificate_pinner.dart and re-run this check before '
        'building a release.',
      ),
    ];
  }

  // Extra sanity: the backup must be the *next* certificate, not this one.
  if (declarations.length == 2 &&
      declarations[0].value == declarations[1].value) {
    return const [
      PinCheckIssue(
        PinCheckSeverity.warning,
        'WARNING: _primaryPin and _backupPin are identical.\n'
        'The backup pin must be the hash of the *next* rotation '
        'certificate, not the same certificate.\n'
        'This is not a blocking error, but you should fix it before the '
        'next certificate rotation.',
      ),
    ];
  }

  return const [];
}
