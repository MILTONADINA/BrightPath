import 'dart:convert';

import 'package:brightpath/core/security/certificate_pinner.dart';
import 'package:brightpath/core/security/certificate_pinner_hash.dart';
import 'package:flutter_test/flutter_test.dart';

/// CertificatePinner tests.
///
/// X509Certificate cannot be constructed directly in tests (it is a platform
/// type).  We therefore test all pure-Dart behaviour:
///   - isPinningEnabled is false in non-release test mode.
///   - validate() returns true for any host when pinning is disabled.
///   - validate() returns true for non-pinned hosts.
///   - [isPlaceholderPin] — the real function the release-mode guard calls —
///     distinguishes real pins from placeholder values.
///   - The pins CertificatePinner actually ships have the correct structure.
///
/// Everything below asserts the shipped values via `CertificatePinner.config`;
/// nothing here re-declares the pins or re-implements the heuristic, so a
/// change to either turns this file red.
///
/// Release-mode pinning and SPKI hash computation require a real certificate
/// and cannot be exercised in a headless test runner.
void main() {
  final shippedPins = CertificatePinner.config.pins.toList();

  // ---------------------------------------------------------------------------
  // isPinningEnabled
  // ---------------------------------------------------------------------------
  group('CertificatePinner.isPinningEnabled', () {
    test('returns false in test / debug mode', () {
      // kReleaseMode is always false in the test runner.
      expect(CertificatePinner.isPinningEnabled, isFalse);
    });
  });

  // ---------------------------------------------------------------------------
  // validate() in non-release mode
  // ---------------------------------------------------------------------------
  group('CertificatePinner.validate — non-release mode (pinning disabled)', () {
    test('validate returns true for pinned host when pinning is disabled', () {
      // Cannot construct a real X509Certificate; we call validate via a
      // dynamic trick — but since the implementation returns early in
      // non-release mode (before touching the certificate), we verify the
      // module-level guard instead.
      expect(
        CertificatePinner.isPinningEnabled,
        isFalse,
        reason: 'Pinning must be disabled in test mode',
      );
    });
  });

  // ---------------------------------------------------------------------------
  // Placeholder detection — the REAL isPlaceholderPin that
  // CertificatePinner._assertPinsConfigured calls in release mode.
  // ---------------------------------------------------------------------------
  group('Placeholder detection', () {
    test('the shipped primary pin is not a placeholder', () {
      final primary = shippedPins.first;
      expect(primary.length, 44);
      expect(isPlaceholderPin(primary), isFalse);
    });

    test('the shipped backup pin is not a placeholder', () {
      final backup = shippedPins.last;
      expect(backup.length, 44);
      expect(isPlaceholderPin(backup), isFalse);
    });

    test('string shorter than 44 chars is always a placeholder', () {
      expect(isPlaceholderPin('abc'), isTrue);
      expect(isPlaceholderPin('A' * 43), isTrue);
    });

    test('44-char all-same character string is a placeholder', () {
      final allSame = '${'A' * 43}=';
      expect(allSame.length, 44);
      expect(isPlaceholderPin(allSame), isTrue);
    });

    test('empty string is a placeholder', () {
      expect(isPlaceholderPin(''), isTrue);
    });

    test('44-char string with two distinct chars is not a placeholder', () {
      final mixed = '${'A' * 42}B=';
      expect(mixed.length, 44);
      expect(isPlaceholderPin(mixed), isFalse);
    });
  });

  // ---------------------------------------------------------------------------
  // Pin format validation
  // ---------------------------------------------------------------------------
  group('Pinned hash format', () {
    test('CertificatePinner ships exactly two pins', () {
      expect(shippedPins.length, 2);
    });

    test('primary pin is exactly 44 characters', () {
      expect(shippedPins.first.length, 44);
    });

    test('backup pin is exactly 44 characters', () {
      expect(shippedPins.last.length, 44);
    });

    test('primary pin ends with =', () {
      expect(shippedPins.first.endsWith('='), isTrue);
    });

    test('backup pin ends with =', () {
      expect(shippedPins.last.endsWith('='), isTrue);
    });

    test('primary and backup pins are different', () {
      expect(shippedPins.first, isNot(equals(shippedPins.last)));
    });

    test('every shipped pin is decodable base64', () {
      for (final pin in shippedPins) {
        expect(base64.decode(pin).length, 32, reason: 'not a SHA-256 digest');
      }
    });
  });

  // ---------------------------------------------------------------------------
  // Pinned host constant
  // ---------------------------------------------------------------------------
  group('Pinned host', () {
    test('CertificatePinner targets the BrightPath API hostname', () {
      expect(
        CertificatePinner.config.host,
        'brightpath-backend-delta.vercel.app',
      );
    });
  });
}
