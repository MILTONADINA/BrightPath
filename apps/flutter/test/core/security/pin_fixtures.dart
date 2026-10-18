// Shared certificate fixtures for the certificate-pinning tests.
//
// The three certificates below are REAL X.509 certificates generated with
// openssl, and every expected pin was computed with the exact pipeline
// `scripts/extract-cert-pin.sh` uses:
//
//   openssl x509 -in cert.pem -pubkey -noout \
//     | openssl pkey -pubin -outform DER \
//     | openssl dgst -sha256 -binary | base64
//
// openssl is therefore an INDEPENDENT oracle for the Dart implementation —
// the expected values are not re-derived by the code under test.
//
//   certA  RSA-2048, v3, serial 4242
//   certB  the SAME key as certA, re-issued with a different serial, subject
//          and validity window (a certificate renewal)
//   certC  a DIFFERENT key (EC P-256) — the "attacker / other CA" certificate
library;

import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:crypto/crypto.dart';

/// RSA-2048 certificate, CN=brightpath-pin-fixture-A.
const String certAPem = '''
-----BEGIN CERTIFICATE-----
MIIDRzCCAi+gAwIBAgICEJIwDQYJKoZIhvcNAQELBQAwPDEhMB8GA1UEAwwYYnJp
Z2h0cGF0aC1waW4tZml4dHVyZS1BMRcwFQYDVQQKDA5CcmlnaHRQYXRoVGVzdDAe
Fw0yNjA4MTgyMjUxMjFaFw0zNjA4MTUyMjUxMjFaMDwxITAfBgNVBAMMGGJyaWdo
dHBhdGgtcGluLWZpeHR1cmUtQTEXMBUGA1UECgwOQnJpZ2h0UGF0aFRlc3QwggEi
MA0GCSqGSIb3DQEBAQUAA4IBDwAwggEKAoIBAQC9SsB7SBvSlPlRmfuWohT0j5VX
n75FXOKs4WB77XhdHWl1QgSUaFH0fZIfTdtSanWx8hYEzbJaHdMNDI4c3y+wx6lI
LJbTaeg88PTFrpNdtCwFM1gmAYO+KBEi79zg2+0DmdhXQLXg/4wz/fu6tlsTm/gb
XlvUTu3Ma31Eh7x5pqqGzxf+CG822Z0M3yMkW7PtDA96SP2JQ/yIOoBPBs2XWcBb
SpCVOCQOIZ0R63UreGgiwTDFlRvC1u5qxYrpIZNmQ+4BSLUg88UA/rvM1JEsH51T
CH2mNUuMnk5nTKjFKqxH22o8qEgzYGOS+tyhgWgT7KLQGnkq4pAflr6sozlxAgMB
AAGjUzBRMB0GA1UdDgQWBBQXPwaGe9cr9GFBY6J+k1OGZoVdUDAfBgNVHSMEGDAW
gBQXPwaGe9cr9GFBY6J+k1OGZoVdUDAPBgNVHRMBAf8EBTADAQH/MA0GCSqGSIb3
DQEBCwUAA4IBAQCHZkhCBAjDu0nHyHW9E3dC7BWyCoTawfvO3cKouL6FqcGlBvge
9jYDWIYotOvSDYc8mm7WRFilts5Ch13feBeOUO6L6e337XIPkzU2KJfrEDP8jYkX
N+MTgK5rA8NFFNAQX0k2oBeWXD2u4xEAnPBD0QDMXpIb+1zjp3xiVIpq6Jn/naVs
vNESvwJlYXOxq0Azg3lvH7zHRPgfiNAgI6TZnvbUa4u2XjQlu8Fa4P2sypPgo/+7
APOa3EZI7j0uID9IjhWXNza5pdr/oUP0wkM5RGEm8rSorNRP9n2YatwpJfQk5rFS
KsQKpg/Nhqu5LLcKZa0NpHDl+rKtPm3NFbIv
-----END CERTIFICATE-----
''';

/// Renewal of [certAPem]: same RSA key, different serial / subject / validity.
const String certBPem = '''
-----BEGIN CERTIFICATE-----
MIIDWTCCAkGgAwIBAgIEOt5osTANBgkqhkiG9w0BAQsFADBEMSkwJwYDVQQDDCBi
cmlnaHRwYXRoLXBpbi1maXh0dXJlLUItcmVuZXdlZDEXMBUGA1UECgwOQnJpZ2h0
UGF0aFRlc3QwHhcNMjYwODE4MjI1MTIxWhcNMjkxMTMwMjI1MTIxWjBEMSkwJwYD
VQQDDCBicmlnaHRwYXRoLXBpbi1maXh0dXJlLUItcmVuZXdlZDEXMBUGA1UECgwO
QnJpZ2h0UGF0aFRlc3QwggEiMA0GCSqGSIb3DQEBAQUAA4IBDwAwggEKAoIBAQC9
SsB7SBvSlPlRmfuWohT0j5VXn75FXOKs4WB77XhdHWl1QgSUaFH0fZIfTdtSanWx
8hYEzbJaHdMNDI4c3y+wx6lILJbTaeg88PTFrpNdtCwFM1gmAYO+KBEi79zg2+0D
mdhXQLXg/4wz/fu6tlsTm/gbXlvUTu3Ma31Eh7x5pqqGzxf+CG822Z0M3yMkW7Pt
DA96SP2JQ/yIOoBPBs2XWcBbSpCVOCQOIZ0R63UreGgiwTDFlRvC1u5qxYrpIZNm
Q+4BSLUg88UA/rvM1JEsH51TCH2mNUuMnk5nTKjFKqxH22o8qEgzYGOS+tyhgWgT
7KLQGnkq4pAflr6sozlxAgMBAAGjUzBRMB0GA1UdDgQWBBQXPwaGe9cr9GFBY6J+
k1OGZoVdUDAfBgNVHSMEGDAWgBQXPwaGe9cr9GFBY6J+k1OGZoVdUDAPBgNVHRMB
Af8EBTADAQH/MA0GCSqGSIb3DQEBCwUAA4IBAQCfTYSRmHQ9vD5qZbMed8sri1jf
umQePkBy61l00zpipZNGe1sg4+MPGoRKDDzU+OXVOZzUafcq30iW6tFr/L408G1P
EqZW7LJFg+x0DdgR46GRCYEJ9NvJc+ZXVap9VH7U+kymJbMzVmvRWYK8OcvlX6UL
qMaOIZqT58yJr6IRwug5Ba3zS2AwhNglCBoC7zzVQmBUT0/xarue7EXRhgGxBYYe
vEqpO/uMA/kmEreaoImdFHTlsqgy/iLODbbq+7/C3DDGzg1nwMhsgpxOAA8Xpi1A
qcrS4Qy9N2pAGSFnM8f1bHib4Pz34lsGup4o0SliaR8XXeIChbD4rSnTB8vm
-----END CERTIFICATE-----
''';

/// EC P-256 certificate with a DIFFERENT key pair — the impostor.
const String certCPem = '''
-----BEGIN CERTIFICATE-----
MIIBwTCCAWegAwIBAgICAwkwCgYIKoZIzj0EAwIwPzEkMCIGA1UEAwwbYnJpZ2h0
cGF0aC1waW4tZml4dHVyZS1DLWVjMRcwFQYDVQQKDA5CcmlnaHRQYXRoVGVzdDAe
Fw0yNjA4MTgyMjUxMjFaFw0zNjA4MTUyMjUxMjFaMD8xJDAiBgNVBAMMG2JyaWdo
dHBhdGgtcGluLWZpeHR1cmUtQy1lYzEXMBUGA1UECgwOQnJpZ2h0UGF0aFRlc3Qw
WTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAAT2R4+vfKUbwR7qIVfCBf1x0yYFsZ3B
3aZggXUD+TPIylHXJxelbvJfT4UiMFv8/vawkB9RYwMjiWXwxLzQAwzho1MwUTAd
BgNVHQ4EFgQU9Q4lZakR7gq0y0IBwELas7tTaxowHwYDVR0jBBgwFoAU9Q4lZakR
7gq0y0IBwELas7tTaxowDwYDVR0TAQH/BAUwAwEB/zAKBggqhkjOPQQDAgNIADBF
AiBJnAZ07oIo41dPeyuIAREHVeEXWkXifMdFSOsJboIAngIhAIfPQWka6qsvUbfV
mmvOcyCuKS1aS19k4j18Em4cy93O
-----END CERTIFICATE-----
''';

/// `openssl x509 -pubkey -noout | openssl pkey -pubin -outform DER |
/// openssl dgst -sha256 -binary | base64` for certA (and, key being shared,
/// certB).
const String certASpkiPin = 'dA9ZgJ5pniGHeGxx2JCFdu7MIXf/6OA49DObuqFjmQc=';

/// Same pipeline for certC — a different key, therefore a different pin.
const String certCSpkiPin = 'oHRgvM+Vkk6IbRPn40v3tMOK398uma2cKjbZ4ZQmbuc=';

/// `openssl x509 -outform DER | openssl dgst -sha256 -binary | base64` for
/// certA — the hash of the WHOLE certificate. This is what the pre-fix
/// implementation produced, and it is not the pin the generation script emits.
const String certAFullDerHash = 'vy050tGfjlhPyjHioBiqIV/Q8d5gWqk1qSejZCroJog=';

/// Full-certificate hash for certB. Differs from [certAFullDerHash] even
/// though the key (and therefore the pin) is identical.
const String certBFullDerHash = 'dHDfKGTZb08iCc8sDTYWqd4epoSG9++oelqQasEimT4=';

/// Minimal [X509Certificate] stand-in. Only [pem] is used by the pin code;
/// every other member throws so a change that starts reading them is caught.
class FakeX509Certificate implements X509Certificate {
  FakeX509Certificate(this.pem);

  @override
  final String pem;

  @override
  Uint8List get der => throw UnimplementedError('der is not the pin source');

  @override
  Uint8List get sha1 => throw UnimplementedError('sha1 is not the pin source');

  @override
  String get subject => throw UnimplementedError('subject is not used');

  @override
  String get issuer => throw UnimplementedError('issuer is not used');

  @override
  DateTime get startValidity => throw UnimplementedError('not used');

  @override
  DateTime get endValidity => throw UnimplementedError('not used');
}

/// Base64 SHA-256 of arbitrary bytes — used to build independent expectations.
String sha256Base64(List<int> bytes) =>
    base64.encode(sha256.convert(bytes).bytes);

/// Encodes one DER tag-length-value element (definite length, up to 2 length
/// octets) — enough to hand-build the synthetic certificates below.
Uint8List derTlv(int tag, List<int> content) {
  final out = <int>[tag];
  if (content.length < 0x80) {
    out.add(content.length);
  } else if (content.length < 0x100) {
    out.addAll(<int>[0x81, content.length]);
  } else {
    out.addAll(<int>[0x82, content.length >> 8, content.length & 0xFF]);
  }
  out.addAll(content);
  return Uint8List.fromList(out);
}

/// A distinctive SPKI body so a hash taken from any other part of the
/// certificate cannot coincidentally match.
final Uint8List syntheticSpki = derTlv(0x30, List<int>.filled(40, 0xF1));

/// Builds a certificate around [syntheticSpki].
///
/// [withVersion] controls the optional `[0] EXPLICIT version` field, which is
/// present on v3 certificates and absent on v1 — both must parse.
/// [filler] varies the bytes of every field OUTSIDE the SPKI, so a hash over
/// the whole certificate changes while the pin must not.
Uint8List syntheticCertificateDer(
    {required bool withVersion, int filler = 0x0A,}) {
  final tbs = <int>[
    if (withVersion) ...derTlv(0xA0, derTlv(0x02, <int>[0x02])),
    ...derTlv(0x02, <int>[filler, filler]), // serialNumber
    ...derTlv(0x30, <int>[0x06, 0x03, 0x2A, 0x03, 0x04]), // signature algid
    ...derTlv(0x30, <int>[filler, filler, filler]), // issuer
    ...derTlv(0x30, <int>[filler, filler]), // validity
    ...derTlv(0x30, <int>[filler]), // subject
    ...syntheticSpki,
  ];
  return derTlv(0x30, <int>[
    ...derTlv(0x30, tbs),
    ...derTlv(0x30, <int>[0x06, 0x03, 0x2A, 0x03, 0x04]), // signatureAlgorithm
    ...derTlv(0x03, <int>[0x00, filler, filler]), // signatureValue
  ]);
}

/// PEM-armours raw DER bytes with the conventional 64-character wrapping.
String toPem(List<int> derBytes) {
  final b64 = base64.encode(derBytes);
  final buffer = StringBuffer('-----BEGIN CERTIFICATE-----\n');
  for (var i = 0; i < b64.length; i += 64) {
    buffer.writeln(b64.substring(i, i + 64 > b64.length ? b64.length : i + 64));
  }
  buffer.write('-----END CERTIFICATE-----\n');
  return buffer.toString();
}
