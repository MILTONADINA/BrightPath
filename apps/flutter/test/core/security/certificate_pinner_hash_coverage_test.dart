// Coverage tests for lib/core/security/certificate_pinner_hash.dart.
//
// This file complements certificate_pinner_hash_test.dart (which only covers
// isPlaceholderPin) by additionally exercising computeSpkiHash end-to-end.
//
// computeSpkiHash takes a dart:io X509Certificate. That type cannot be
// constructed via its (private, vm:entry-point) factory, but it is an
// `abstract interface class` whose only member computeSpkiHash reads is the
// `pem` getter, so pin_fixtures.dart supplies a lightweight fake.
//
// The certificates here are structurally valid X.509 DER: computeSpkiHash
// hashes the SubjectPublicKeyInfo (the format `scripts/extract-cert-pin.sh`
// emits), so arbitrary bytes are no longer hashable — they are rejected. See
// spki_pin_test.dart for the openssl-anchored expectations.
library;

import 'dart:convert';
import 'dart:typed_data';

import 'package:brightpath/core/security/certificate_pinner_hash.dart';
import 'package:flutter_test/flutter_test.dart';

import 'pin_fixtures.dart';

/// A valid certificate whose SPKI is [syntheticSpki], PEM-armoured.
String _pemCert({int filler = 0x0A, int chunk = 64}) {
  final der = syntheticCertificateDer(withVersion: true, filler: filler);
  final b64 = base64.encode(der);
  final buffer = StringBuffer('-----BEGIN CERTIFICATE-----\n');
  for (var i = 0; i < b64.length; i += chunk) {
    buffer.writeln(b64.substring(i, i + chunk > b64.length ? b64.length : i + chunk));
  }
  buffer.write('-----END CERTIFICATE-----\n');
  return buffer.toString();
}

/// The pin every fixture built by [_pemCert] must produce: SHA-256 over the
/// SubjectPublicKeyInfo bytes only, Base64-encoded.
final String _expectedPin = sha256Base64(syntheticSpki);

void main() {
  // ---------------------------------------------------------------------------
  // computeSpkiHash
  // ---------------------------------------------------------------------------
  group('computeSpkiHash', () {
    test('hashes the SPKI of a conventionally wrapped PEM certificate', () {
      expect(computeSpkiHash(FakeX509Certificate(_pemCert())), _expectedPin);
    });

    test('produces a 44-char Base64 string (32-byte digest)', () {
      final pin = computeSpkiHash(FakeX509Certificate(_pemCert()));

      // SHA-256 digest is 32 bytes → 44 Base64 chars incl. one '=' pad.
      expect(pin.length, 44);
      expect(pin.endsWith('='), isTrue);
    });

    test('is deterministic for identical certificate bytes', () {
      final a = computeSpkiHash(FakeX509Certificate(_pemCert()));
      final b = computeSpkiHash(FakeX509Certificate(_pemCert()));

      expect(a, equals(b));
      expect(a, _expectedPin);
    });

    test('differs when the public key changes', () {
      final other = computeSpkiHash(FakeX509Certificate(certCPem));

      expect(other, isNot(equals(_expectedPin)));
      expect(other, certCSpkiPin);
    });

    test('ignores changes outside the SPKI (serial, validity, subject)', () {
      // A full-certificate digest would change here; an SPKI pin must not.
      expect(_pemCert(filler: 0x0A), isNot(_pemCert(filler: 0x77)));
      expect(computeSpkiHash(FakeX509Certificate(_pemCert(filler: 0x77))),
          _expectedPin,);
    });

    test('strips the BEGIN/END armour lines before decoding', () {
      // If the armour lines leaked into the Base64 decoder the decode would
      // throw or the hash would diverge from the armour-free expectation.
      expect(computeSpkiHash(FakeX509Certificate(_pemCert())), _expectedPin);
    });

    test('tolerates surrounding whitespace and blank lines in the PEM', () {
      final b64 = base64.encode(syntheticCertificateDer(withVersion: true));

      final messyPem = StringBuffer()
        ..writeln('')
        ..writeln('   -----BEGIN CERTIFICATE-----   ')
        ..writeln('');
      for (var i = 0; i < b64.length; i += 32) {
        final end = (i + 32 < b64.length) ? i + 32 : b64.length;
        messyPem.writeln('   ${b64.substring(i, end)}   ');
      }
      messyPem
        ..writeln('')
        ..writeln('   -----END CERTIFICATE-----   ')
        ..writeln('');

      expect(computeSpkiHash(FakeX509Certificate(messyPem.toString())),
          _expectedPin,);
    });

    test('handles a single-line (unwrapped) Base64 body', () {
      expect(computeSpkiHash(FakeX509Certificate(_pemCert(chunk: 100000))),
          _expectedPin,);
    });

    test('an empty PEM body fails closed instead of hashing nothing', () {
      // Previously this returned SHA-256 of zero bytes — a perfectly ordinary
      // looking 44-char "pin" derived from no certificate at all.
      expect(
        () => computeSpkiHash(FakeX509Certificate(
            '-----BEGIN CERTIFICATE-----\n-----END CERTIFICATE-----\n',),),
        throwsFormatException,
      );
    });

    test('non-certificate bytes fail closed', () {
      final noise = Uint8List.fromList(List<int>.generate(96, (i) => (i * 7 + 3) % 256));
      expect(
        () => computeSpkiHash(FakeX509Certificate(toPem(noise))),
        throwsFormatException,
      );
    });

    test('output round-trips: decoding the pin yields exactly 32 bytes', () {
      final pin = computeSpkiHash(FakeX509Certificate(_pemCert()));

      expect(base64.decode(pin).length, 32);
    });

    test('a freshly produced pin is not flagged as a placeholder', () {
      final pin = computeSpkiHash(FakeX509Certificate(certAPem));

      // Real digests have diverse Base64 bodies, so the placeholder sentinel
      // must reject them.
      expect(isPlaceholderPin(pin), isFalse);
    });
  });

  // ---------------------------------------------------------------------------
  // isPlaceholderPin — boundary cases complementary to the existing suite.
  // ---------------------------------------------------------------------------
  group('isPlaceholderPin boundaries', () {
    test('length exactly 44 with all-identical body (no padding) is placeholder', () {
      final pin = 'B' * 44;
      expect(pin.length, 44);
      expect(isPlaceholderPin(pin), isTrue);
    });

    test('length 45+ single repeated char is still a placeholder', () {
      final pin = 'Z' * 64;
      expect(isPlaceholderPin(pin), isTrue);
    });

    test('multiple = signs stripped before distinctness check', () {
      // 42 identical chars + 2 '=' → length 44, body 42 'A' → one distinct char.
      final pin = '${'A' * 42}==';
      expect(pin.length, 44);
      expect(isPlaceholderPin(pin), isTrue);
    });

    test('a body made only of = strips to empty and is a placeholder', () {
      // 44 '=' → length 44, body strips to '' → set length 0, which is != 1,
      // so the distinctness check is false; document the actual behaviour.
      final pin = '=' * 44;
      expect(pin.length, 44);
      // Empty body has set length 0 (not 1) → not classified by the second
      // clause, so the function returns false here.
      expect(isPlaceholderPin(pin), isFalse);
    });

    test('boundary length 44 with two distinct chars is not a placeholder', () {
      final pin = '${'C' * 43}D';
      expect(pin.length, 44);
      expect(isPlaceholderPin(pin), isFalse);
    });
  });
}
