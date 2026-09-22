// Minimal DER (ASN.1) reader — just enough to locate the
// `SubjectPublicKeyInfo` field inside an X.509 certificate.
//
// Why this exists: `scripts/extract-cert-pin.sh` generates a candidate pin as
// `SHA-256(SubjectPublicKeyInfo DER)`. Hashing the *whole* certificate DER
// produces a completely different value, so a correctly generated pin could
// never match and a future pinning design would lock every client out. We
// therefore extract the SPKI sub-structure and hash exactly those bytes; this
// parser is inert and supplies no transport activation path.
//
// ```
// Certificate  ::=  SEQUENCE  {
//   tbsCertificate       TBSCertificate,
//   signatureAlgorithm   AlgorithmIdentifier,
//   signatureValue       BIT STRING }
//
// TBSCertificate  ::=  SEQUENCE  {
//   version         [0] EXPLICIT Version DEFAULT v1,   -- absent on v1 certs
//   serialNumber        CertificateSerialNumber,
//   signature           AlgorithmIdentifier,
//   issuer              Name,
//   validity            Validity,
//   subject             Name,
//   subjectPublicKeyInfo SubjectPublicKeyInfo,          <-- what we want
//   ... }
// ```

import 'dart:typed_data';

/// DER identifier octet for a constructed SEQUENCE.
const int derSequenceTag = 0x30;

/// DER identifier octet for context-specific constructed `[0]` — the optional
/// EXPLICIT version field of a TBSCertificate.
const int derContextConstructed0 = 0xA0;

/// Number of TBSCertificate fields between the (optional) version and the
/// subjectPublicKeyInfo: serialNumber, signature, issuer, validity, subject.
const int _fieldsBeforeSpki = 5;

/// A single DER tag-length-value element located inside a byte buffer.
class DerElement {
  const DerElement({
    required this.tag,
    required this.start,
    required this.contentStart,
    required this.contentLength,
  });

  /// Offset of the identifier octet.
  final int start;

  /// The identifier octet itself.
  final int tag;

  /// Offset of the first content octet.
  final int contentStart;

  /// Number of content octets.
  final int contentLength;

  /// Offset one past the last content octet.
  int get end => contentStart + contentLength;
}

/// Reads the DER element that starts at [offset] in [bytes].
///
/// Throws [FormatException] on anything malformed or unsupported — callers
/// must treat that as "cannot verify this certificate" and fail closed.
DerElement readDerElement(Uint8List bytes, int offset) {
  if (offset < 0 || offset + 2 > bytes.length) {
    throw const FormatException('DER: truncated element header');
  }
  final tag = bytes[offset];
  if (tag & 0x1F == 0x1F) {
    throw const FormatException('DER: multi-byte tags are not supported');
  }
  var cursor = offset + 1;
  final firstLengthByte = bytes[cursor++];
  int length;
  if (firstLengthByte < 0x80) {
    length = firstLengthByte;
  } else {
    final lengthBytes = firstLengthByte & 0x7F;
    if (lengthBytes == 0 || lengthBytes > 4) {
      throw const FormatException('DER: unsupported length encoding');
    }
    if (cursor + lengthBytes > bytes.length) {
      throw const FormatException('DER: truncated length');
    }
    length = 0;
    for (var i = 0; i < lengthBytes; i++) {
      length = (length << 8) | bytes[cursor++];
    }
  }
  if (length < 0 || cursor + length > bytes.length) {
    throw const FormatException('DER: element runs past the end of the buffer');
  }
  return DerElement(
    tag: tag,
    start: offset,
    contentStart: cursor,
    contentLength: length,
  );
}

/// Returns the DER bytes of the certificate's `SubjectPublicKeyInfo`
/// (identifier octet + length + content), which is exactly what
/// `openssl x509 -pubkey -noout | openssl pkey -pubin -outform DER` emits.
///
/// Throws [FormatException] when [certificateDer] is not a parseable X.509
/// certificate.
Uint8List extractSubjectPublicKeyInfo(Uint8List certificateDer) {
  final certificate = readDerElement(certificateDer, 0);
  if (certificate.tag != derSequenceTag) {
    throw const FormatException('DER: Certificate is not a SEQUENCE');
  }
  final tbs = readDerElement(certificateDer, certificate.contentStart);
  if (tbs.tag != derSequenceTag) {
    throw const FormatException('DER: tbsCertificate is not a SEQUENCE');
  }

  var offset = tbs.contentStart;
  // `version` is `[0] EXPLICIT` and DEFAULT v1, so it is absent on v1 certs.
  final firstField = readDerElement(certificateDer, offset);
  if (firstField.tag == derContextConstructed0) {
    offset = firstField.end;
  }

  for (var i = 0; i < _fieldsBeforeSpki; i++) {
    if (offset >= tbs.end) {
      throw const FormatException('DER: tbsCertificate ended before the SPKI');
    }
    offset = readDerElement(certificateDer, offset).end;
  }

  if (offset >= tbs.end) {
    throw const FormatException('DER: tbsCertificate has no SPKI field');
  }
  final spki = readDerElement(certificateDer, offset);
  if (spki.tag != derSequenceTag) {
    throw const FormatException('DER: SPKI field is not a SEQUENCE');
  }
  if (spki.end > tbs.end) {
    throw const FormatException('DER: SPKI runs past the tbsCertificate');
  }
  return Uint8List.sublistView(certificateDer, spki.start, spki.end);
}
