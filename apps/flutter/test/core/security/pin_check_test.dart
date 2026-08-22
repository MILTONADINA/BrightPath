/// Tests for the build-time certificate pin guard.
///
/// These assert the SUBJECT, not a copy of it: every expectation below calls
/// `package:brightpath/core/security/pin_check_rules.dart` (which
/// `lib/core/security/pin_check.dart` delegates to) and
/// `certificate_pinner_hash.dart`. Deleting or weakening either turns this
/// file red.
///
/// The last group is the gate itself: it runs the guard over the real
/// `lib/core/security/certificate_pinner.dart` on disk, so `flutter test`
/// aborts on a placeholder pin even though no CI job invokes
/// `dart run lib/core/security/pin_check.dart`.
library;

import 'dart:io';

import 'package:brightpath/core/security/certificate_pinner_hash.dart';
import 'package:brightpath/core/security/pin_check_rules.dart';
import 'package:flutter_test/flutter_test.dart';

const String _realPin = 'YLh1dUR9y6Kja30RrAn7JKnbQG/uEtLMkBgFF2Fuihg=';
const String _otherRealPin = 'abc123XYZdefGHIjklMNOpqrSTUvwxABCDEFGHIJKL4=';

String _pinnerSource({required String primary, required String backup}) => '''
class CertificatePinner {
  static const String _primaryPin =
      '$primary';
  static const String _backupPin =
      '$backup';
}
''';

void main() {
  // ---------------------------------------------------------------------------
  // isPlaceholderPin — the shared heuristic used by BOTH the build-time guard
  // and CertificatePinner._assertPinsConfigured at runtime.
  // ---------------------------------------------------------------------------
  group('isPlaceholderPin — real pins', () {
    test('44-char mixed base64 string is not a placeholder', () {
      expect(isPlaceholderPin(_realPin), isFalse);
    });

    test('another realistic 44-char pin is not a placeholder', () {
      expect(isPlaceholderPin(_otherRealPin), isFalse);
    });
  });

  group('isPlaceholderPin — placeholder patterns', () {
    test('short string under 44 chars is a placeholder', () {
      expect(isPlaceholderPin('AAAA'), isTrue);
      expect(isPlaceholderPin(''), isTrue);
      expect(isPlaceholderPin('A' * 43), isTrue);
    });

    test('44 all-same chars (ignoring =) is a placeholder', () {
      final allSame = '${'A' * 43}=';
      expect(allSame.length, 44);
      expect(isPlaceholderPin(allSame), isTrue);
    });

    test('all-zero base64 is a placeholder', () {
      const zeros = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';
      expect(isPlaceholderPin(zeros), isTrue);
    });

    test('exactly 44 chars with two distinct non-= chars is not placeholder',
        () {
      final mixed = '${'A' * 42}B=';
      expect(mixed.length, 44);
      expect(isPlaceholderPin(mixed), isFalse);
    });
  });

  // ---------------------------------------------------------------------------
  // parsePinDeclarations — the RegExp that reads certificate_pinner.dart.
  // ---------------------------------------------------------------------------
  group('parsePinDeclarations', () {
    test('matches primary pin declaration', () {
      final found = parsePinDeclarations(
        "static const String _primaryPin = '$_realPin';",
      );
      expect(found.length, 1);
      expect(found[0].name, '_primaryPin');
      expect(found[0].value, _realPin);
    });

    test('matches backup pin declaration', () {
      final found = parsePinDeclarations(
        "static const String _backupPin = '$_otherRealPin';",
      );
      expect(found.length, 1);
      expect(found[0].name, '_backupPin');
    });

    test('matches both pins in multi-line source', () {
      final found = parsePinDeclarations(
        _pinnerSource(primary: _realPin, backup: _otherRealPin),
      );
      expect(found.length, 2);
    });

    test('does not match unrelated const declarations', () {
      expect(
        parsePinDeclarations("static const String _someOtherConst = 'x';"),
        isEmpty,
      );
    });

    test('captures pin value without surrounding quotes', () {
      final found = parsePinDeclarations(
        "static const String _primaryPin = 'PIN_VALUE_HERE';",
      );
      expect(found[0].value, 'PIN_VALUE_HERE');
    });
  });

  // ---------------------------------------------------------------------------
  // analysePinnerSource — what the script actually decides.
  // ---------------------------------------------------------------------------
  group('analysePinnerSource', () {
    test('two distinct real pins produce no issues', () {
      expect(
        analysePinnerSource(
          _pinnerSource(primary: _realPin, backup: _otherRealPin),
        ),
        isEmpty,
      );
    });

    test('a placeholder primary pin is a build-aborting failure', () {
      final issues = analysePinnerSource(
        _pinnerSource(primary: '${'A' * 43}=', backup: _otherRealPin),
      );
      expect(issues.single.isFailure, isTrue);
      expect(issues.single.message, contains('_primaryPin'));
      expect(issues.single.message, contains('CERTIFICATE PIN CHECK FAILED'));
    });

    test('a too-short backup pin is a build-aborting failure', () {
      final issues = analysePinnerSource(
        _pinnerSource(primary: _realPin, backup: 'REPLACE_ME'),
      );
      expect(issues.single.isFailure, isTrue);
      expect(issues.single.message, contains('_backupPin'));
    });

    test('unparseable source is a failure, never a silent pass', () {
      final issues = analysePinnerSource('class CertificatePinner {}');
      expect(issues.single.isFailure, isTrue);
      expect(issues.single.message, contains('Could not parse'));
    });

    test('identical real pins warn but do not block the build', () {
      final issues = analysePinnerSource(
        _pinnerSource(primary: _realPin, backup: _realPin),
      );
      expect(issues.single.severity, PinCheckSeverity.warning);
      expect(issues.single.isFailure, isFalse);
      expect(issues.single.message, contains('identical'));
    });
  });

  // ---------------------------------------------------------------------------
  // THE GATE — run the guard over the shipped certificate_pinner.dart.
  // No CI job invokes `dart run lib/core/security/pin_check.dart`, so this is
  // what actually stops a release with placeholder pins.
  // ---------------------------------------------------------------------------
  group('shipped certificate_pinner.dart', () {
    final pinnerFile = File('lib/core/security/certificate_pinner.dart');

    test('is where this test expects it (guard must never silently skip)', () {
      expect(
        pinnerFile.existsSync(),
        isTrue,
        reason: 'Expected ${pinnerFile.absolute.path} — the pin guard cannot '
            'run, so it must fail rather than pass vacuously.',
      );
    });

    test('declares both pin constants in the parseable form', () {
      final found = parsePinDeclarations(pinnerFile.readAsStringSync());
      expect(
        found.map((d) => d.name),
        containsAll(<String>['_primaryPin', '_backupPin']),
      );
    });

    test('CLI entrypoint delegates here instead of re-implementing the rules',
        () {
      final script = File('lib/core/security/pin_check.dart');
      expect(
        script.existsSync(),
        isTrue,
        reason: 'The documented `dart run lib/core/security/pin_check.dart` '
            'entrypoint is gone.',
      );
      final source = script.readAsStringSync();
      expect(source, contains("import 'pin_check_rules.dart'"));
      expect(source, contains('analysePinnerSource('));
      expect(
        source,
        isNot(contains('pin.length < 44')),
        reason: 'pin_check.dart must not carry its own copy of the '
            'placeholder heuristic — it can silently diverge from the one '
            'the runtime guard uses.',
      );
    });

    test('carries no placeholder pins', () {
      final failures = analysePinnerSource(pinnerFile.readAsStringSync())
          .where((i) => i.isFailure)
          .map((i) => i.message)
          .toList();
      expect(failures, isEmpty, reason: failures.join('\n\n'));
    });
  });
}
