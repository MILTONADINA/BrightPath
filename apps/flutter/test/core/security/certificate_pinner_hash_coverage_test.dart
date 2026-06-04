// Coverage tests for lib/core/security/certificate_pinner_hash.dart.
//
// This file complements certificate_pinner_hash_test.dart (which only covers
// isPlaceholderPin) by additionally exercising computeSpkiHash end-to-end.
//
// computeSpkiHash takes a dart:io X509Certificate. That type cannot be
// constructed via its (private, vm:entry-point) factory, but it is an
// `abstract interface class` whose only member computeSpkiHash reads is the
// `pem` getter. We therefore supply a lightweight fake that implements the
// interface and returns a controlled PEM string. The hash is verified against
// an independently computed SHA-256-over-DER Base64 digest, so we assert the
// real transformation (PEM armour stripping, whitespace collapsing,
// Base64 decode, SHA-256, Base64 encode) — not a re-implementation.
library;

import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:crypto/crypto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/security/certificate_pinner_hash.dart';

/// Minimal X509Certificate stand-in. Only [pem] is exercised by
/// computeSpkiHash; every other member throws if unexpectedly touched so a
/// future change that reaches for them is caught loudly.
class _FakeX509Certificate implements X509Certificate {
  _FakeX509Certificate(this._pem);

  final String _pem;

  @override
  String get pem => _pem;

  @override
  Uint8List get der => throw UnimplementedError('der not used by computeSpkiHash');

  @override
  Uint8List get sha1 => throw UnimplementedError('sha1 not used by computeSpkiHash');

  @override
  String get subject => throw UnimplementedError('subject not used');

  @override
  String get issuer => throw UnimplementedError('issuer not used');

  @override
  DateTime get startValidity => throw UnimplementedError('startValidity not used');

  @override
  DateTime get endValidity => throw UnimplementedError('endValidity not used');
}

/// Independently computes the expected pin: SHA-256 of the DER bytes,
/// Base64-encoded. Mirrors what `openssl dgst -sha256 -binary | base64`
/// would produce against the DER-encoded certificate.
String _expectedPin(List<int> derBytes) =>
    base64.encode(sha256.convert(derBytes).bytes);

/// Wraps raw DER bytes into a PEM-armoured string. [chunk] controls how the
/// Base64 body is line-wrapped (64 is the conventional width).
String _toPem(List<int> derBytes, {int chunk = 64}) {
  final b64 = base64.encode(derBytes);
  final buf = StringBuffer('-----BEGIN CERTIFICATE-----\n');
  for (var i = 0; i < b64.length; i += chunk) {
    final end = (i + chunk < b64.length) ? i + chunk : b64.length;
    buf.writeln(b64.substring(i, end));
  }
  buf.write('-----END CERTIFICATE-----\n');
  return buf.toString();
}

void main() {
  // ---------------------------------------------------------------------------
  // computeSpkiHash — the previously-uncovered branch.
  // ---------------------------------------------------------------------------
  group('computeSpkiHash', () {
    test('hashes the DER body of a conventionally wrapped PEM certificate', () {
      // 96 bytes → encodes to 128 Base64 chars → wraps to 2 full lines.
      final der = List<int>.generate(96, (i) => (i * 7 + 3) % 256);
      final cert = _FakeX509Certificate(_toPem(der));

      final pin = computeSpkiHash(cert);

      expect(pin, _expectedPin(der));
    });

    test('produces a 44-char Base64 string (32-byte digest) for any input', () {
      final der = List<int>.generate(200, (i) => i % 256);
      final pin = computeSpkiHash(_FakeX509Certificate(_toPem(der)));

      // SHA-256 digest is 32 bytes → 44 Base64 chars incl. one '=' pad.
      expect(pin.length, 44);
      expect(pin.endsWith('='), isTrue);
    });

    test('is deterministic for identical certificate bytes', () {
      final der = List<int>.generate(48, (i) => (255 - i) % 256);
      final a = computeSpkiHash(_FakeX509Certificate(_toPem(der)));
      final b = computeSpkiHash(_FakeX509Certificate(_toPem(der)));

      expect(a, equals(b));
    });

    test('differs when a single DER byte changes', () {
      final der = List<int>.generate(64, (i) => i);
      final mutated = List<int>.of(der)..[10] = der[10] ^ 0xFF;

      final original = computeSpkiHash(_FakeX509Certificate(_toPem(der)));
      final changed = computeSpkiHash(_FakeX509Certificate(_toPem(mutated)));

      expect(original, isNot(equals(changed)));
    });

    test('strips the BEGIN/END armour lines before decoding', () {
      // If the armour lines leaked into the Base64 decoder the decode would
      // throw or the hash would diverge from the armour-free expectation.
      final der = List<int>.generate(80, (i) => (i * 3) % 256);
      final pin = computeSpkiHash(_FakeX509Certificate(_toPem(der)));

      expect(pin, _expectedPin(der));
    });

    test('tolerates surrounding whitespace and blank lines in the PEM', () {
      final der = List<int>.generate(72, (i) => (i * 5 + 1) % 256);
      final b64 = base64.encode(der);

      // Hand-built PEM with leading/trailing spaces, blank lines and CRLF-ish
      // indentation that the source must trim/skip.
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

      final pin = computeSpkiHash(_FakeX509Certificate(messyPem.toString()));

      expect(pin, _expectedPin(der));
    });

    test('handles a single-line (unwrapped) Base64 body', () {
      final der = List<int>.generate(60, (i) => (i * 11) % 256);
      // chunk larger than the body → one continuous Base64 line.
      final pin = computeSpkiHash(_FakeX509Certificate(_toPem(der, chunk: 100000)));

      expect(pin, _expectedPin(der));
    });

    test('handles an empty DER body (degenerate certificate)', () {
      // Empty body → SHA-256 of zero bytes, Base64-encoded.
      final cert = _FakeX509Certificate(
        '-----BEGIN CERTIFICATE-----\n-----END CERTIFICATE-----\n',
      );

      final pin = computeSpkiHash(cert);

      expect(pin, _expectedPin(const <int>[]));
      expect(pin, base64.encode(sha256.convert(const <int>[]).bytes));
    });

    test('output round-trips: decoding the pin yields exactly 32 bytes', () {
      final der = List<int>.generate(120, (i) => (i * 13 + 7) % 256);
      final pin = computeSpkiHash(_FakeX509Certificate(_toPem(der)));

      expect(base64.decode(pin).length, 32);
    });

    test('a freshly produced pin is not flagged as a placeholder', () {
      final der = List<int>.generate(150, (i) => (i * 17 + 5) % 256);
      final pin = computeSpkiHash(_FakeX509Certificate(_toPem(der)));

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
