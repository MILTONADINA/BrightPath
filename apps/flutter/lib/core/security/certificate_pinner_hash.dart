import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'package:crypto/crypto.dart';
import 'spki_der.dart';

/// Sentinel check for placeholder pins.
///
/// A real SHA-256-over-DER Base64 value is 44 characters (32 bytes → 44
/// Base64 chars including the trailing '='). A placeholder is ≥44 chars
/// made up of a single repeated non-Base64-content character.
bool isPlaceholderPin(String pin) {
  if (pin.length < 44) return true;
  final body = pin.replaceAll('=', '');
  return body.split('').toSet().length == 1;
}

/// Recovers the DER bytes of a PEM-armoured certificate.
///
/// Strips the `-----BEGIN/END-----` armour and any line wrapping, then
/// Base64-decodes the body. Throws [FormatException] when [pem] carries no
/// decodable body.
Uint8List derFromPem(String pem) {
  final lines = pem
      .split('\n')
      .map((l) => l.trim())
      .where((l) => l.isNotEmpty && !l.startsWith('-----'))
      .toList();
  if (lines.isEmpty) {
    throw const FormatException('PEM: no certificate body');
  }
  return base64.decode(lines.join());
}

/// Computes the pin for an already-decoded certificate: the Base64-encoded
/// SHA-256 of the certificate's `SubjectPublicKeyInfo` DER bytes.
///
/// Throws [FormatException] when [certificateDer] cannot be parsed.
String computeSpkiHashFromDer(Uint8List certificateDer) {
  final spki = extractSubjectPublicKeyInfo(certificateDer);
  return base64.encode(sha256.convert(spki).bytes);
}

/// Derives the Base64-encoded SHA-256 hash of the certificate's
/// SubjectPublicKeyInfo — the HPKP / Android network-security-config pin
/// format, and exactly what `scripts/extract-cert-pin.sh` produces:
///
/// ```sh
/// openssl x509 -pubkey -noout | openssl pkey -pubin -outform DER \
///   | openssl dgst -sha256 -binary | base64
/// ```
///
/// This hashes the SPKI sub-structure, NOT the full certificate DER. Hashing
/// the whole certificate yields a different digest from the generated pin
/// (and changes on every renewal even when the key is unchanged), which would
/// reject every connection if a future accepted ADR used that invalid form.
///
/// Throws [FormatException] when the certificate cannot be parsed; callers
/// must treat that as a pin failure rather than as a pass. This utility does
/// not activate pinning in the application transport.
String computeSpkiHash(X509Certificate certificate) =>
    computeSpkiHashFromDer(derFromPem(certificate.pem));
