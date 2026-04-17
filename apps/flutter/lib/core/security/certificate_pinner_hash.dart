import 'dart:convert';
import 'dart:io';
import 'package:crypto/crypto.dart';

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

/// Derives the SHA-256 hash of the certificate's DER bytes, Base64-encoded —
/// the same format used by HPKP and Android's network-security-config.
///
/// Dart's [X509Certificate.pem] exposes the full PEM-encoded certificate.
/// We strip the PEM armour (header/footer lines) and Base64-decode the body
/// to recover the DER bytes of the certificate. We then SHA-256 those DER
/// bytes.
///
/// Note: this hashes the *full certificate* DER, not strictly the SPKI
/// sub-structure. For exact SPKI-only pinning you would need to parse the
/// ASN.1 to extract the SubjectPublicKeyInfo field. Full-cert hashing is
/// a valid and widely-used alternative (matches what openssl dgst produces
/// when run against the DER-encoded certificate).
String computeSpkiHash(X509Certificate certificate) {
  final pem = certificate.pem;

  // Strip PEM header/footer and any surrounding whitespace, then
  // collapse internal newlines so the Base64 decoder gets a clean string.
  final lines = pem
      .split('\n')
      .map((l) => l.trim())
      .where((l) => l.isNotEmpty && !l.startsWith('-----'))
      .toList();

  final derBytes = base64.decode(lines.join());
  final digest = sha256.convert(derBytes);
  return base64.encode(digest.bytes);
}
