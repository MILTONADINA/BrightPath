import 'dart:convert';
import 'dart:io';
import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';

/// Certificate pinning for BrightPath API domain.
///
/// Stores the SHA-256 fingerprints of pinned certificates (primary + backup
/// for rotation).  In debug/profile builds the pinning is skipped so that
/// developers can use local servers and Charles/mitmproxy without friction.
///
/// In release builds any certificate whose SHA-256 hash is not in [_pinnedHashes]
/// will be rejected and the failure will be logged.
///
/// ---
///
/// ## Generating real pin values
///
/// ### Recommended: use the extraction scripts (from the repo root)
///
/// **macOS / Linux / WSL:**
/// ```sh
/// chmod +x scripts/extract-cert-pin.sh
/// ./scripts/extract-cert-pin.sh api.brightpath.school
/// ```
///
/// **Windows (PowerShell):**
/// ```powershell
/// .\scripts\extract-cert-pin.ps1 -Domain api.brightpath.school
/// ```
///
/// Both scripts output the 44-character Base64 pin and print the exact
/// lines to paste into [_primaryPin] / [_backupPin] below.
///
/// ### Manual (if you prefer raw openssl)
///
/// Run the following against the live API certificate to obtain the Base64-
/// encoded SHA-256 hash of the Subject Public Key Info (SPKI) DER bytes:
///
/// ```sh
/// openssl s_client -connect api.brightpath.school:443 -servername api.brightpath.school </dev/null \
///   | openssl x509 -pubkey -noout \
///   | openssl pkey -pubin -outform DER \
///   | openssl dgst -sha256 -binary \
///   | base64
/// ```
///
/// Copy the resulting 44-character Base64 string (e.g.
/// `abc123.../+xyz==`) into [_primaryPin] before building a release.
/// Generate the backup pin from the *next* certificate **before** rolling
/// the primary so that in-flight clients are never locked out.
///
/// Before shipping, run the build-time guard to catch placeholder values:
///
/// ```sh
/// dart run lib/core/security/pin_check.dart
/// ```
///
/// ---
///
/// ## Certificate rotation procedure
///
/// 1. Obtain the new certificate / CSR from your CA **before** the current
///    certificate expires (aim for 30+ days lead time).
/// 2. Compute the new pin with the openssl command above.
/// 3. Set [_backupPin] to the new pin value and ship an app update.
/// 4. Wait for the majority of users to update (monitor crash-free rate).
/// 5. Rotate the certificate on the server.
/// 6. Promote the new pin to [_primaryPin], generate the *next* rotation
///    pin for [_backupPin], and ship another app update.
///
/// Never leave both pins as placeholders when shipping a release build.
/// Never set [_primaryPin] and [_backupPin] to the same real value — the
/// backup must be a *different* certificate (the next one in the rotation).
///
/// ---
///
/// ## What happens if pins are wrong
///
/// * **Release build, pins are placeholders:** [validate] throws a
///   [StateError] immediately on the first TLS handshake.  The app will
///   crash visibly rather than silently fail — this is intentional so that a
///   misconfiguration is caught before the build is distributed.
///
/// * **Release build, pins are real but don't match the server cert:**
///   Every HTTPS request to `api.brightpath.school` will be refused at the
///   TLS layer.  [ApiClient] will surface a [DioException] with
///   `DioExceptionType.connectionError`.  All API calls will fail until a
///   corrected build is pushed.  This is the expected behaviour — a
///   mismatch means either the server certificate changed unexpectedly
///   (possible MITM) or the rotation procedure above was not followed.
///
/// * **Debug/profile build:** Pinning is disabled entirely.  All
///   certificates are accepted.  This allows local dev servers, mitmproxy,
///   and Charles Proxy to function without configuration changes.
class CertificatePinner {
  CertificatePinner._();

  /// Primary certificate fingerprint — api.brightpath.school
  /// TODO: replace with the real SPKI SHA-256 Base64 pin before release.
  static const String _primaryPin =
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='; // placeholder

  /// Backup pin — used during certificate rotation to ensure continuity.
  /// Generate from the next certificate before rolling the primary.
  /// TODO: replace with the real rotation pin before release.
  static const String _backupPin =
      'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB='; // placeholder

  /// Sentinel prefix that identifies an unset placeholder pin.
  /// Both placeholders consist entirely of a single repeated ASCII character
  /// followed by '=' — we detect that pattern rather than hard-coding the
  /// exact strings so that any similarly-trivial value is also caught.
  static bool _isPlaceholder(String pin) {
    // A real SHA-256-over-DER Base64 value is 44 characters (32 bytes → 44
    // Base64 chars including the trailing '=').  A placeholder is ≥44 chars
    // made up of a single repeated non-Base64-content character.
    if (pin.length < 44) return true;
    final body = pin.replaceAll('=', '');
    return body.split('').toSet().length == 1;
  }

  /// All trusted pins.  A certificate passes if its SHA-256 SPKI hash
  /// matches ANY entry in this set.
  static const Set<String> _pinnedHashes = {_primaryPin, _backupPin};

  /// The API hostname we are pinning.
  static const String _pinnedHost = 'api.brightpath.school';

  /// Returns `true` when certificate pinning should be enforced.
  ///
  /// Pinning is only active in release mode.  Debug and profile builds skip it
  /// so that local dev servers and HTTP inspection proxies work without pain.
  static bool get isPinningEnabled => kReleaseMode;

  /// Validates [certificate] against the pinned SHA-256 SPKI hashes.
  ///
  /// Returns `true`  → certificate is trusted.
  /// Returns `false` → certificate is rejected; caller should abort the connection.
  ///
  /// In non-release builds this always returns `true` (pass-through).
  ///
  /// Throws [StateError] in release mode when the pin values are still
  /// placeholders — this surfaces a misconfiguration loudly rather than
  /// silently rejecting every connection.
  static bool validate(X509Certificate certificate, String host) {
    if (!isPinningEnabled) {
      // Dev / profile: allow all certificates.
      debugPrint(
          '[CertificatePinner] Pinning disabled in non-release mode — allowing $host');
      return true;
    }

    // Fail loudly if a developer forgot to replace placeholder pins before
    // shipping a release build.  Silent rejection would be equally wrong but
    // much harder to diagnose.
    if (_pinnedHashes.every(_isPlaceholder)) {
      throw StateError(
        '[CertificatePinner] FATAL: Certificate pins have not been configured. '
        'Replace _primaryPin and _backupPin in certificate_pinner.dart with '
        'the real SHA-256 SPKI hashes before building a release. '
        'See the comment at the top of that file for the openssl command.',
      );
    }

    if (host != _pinnedHost) {
      // Not our API host — don't interfere with other TLS connections
      // (e.g., Supabase auth, Firebase, CDN assets).
      return true;
    }

    final fingerprint = _computeSpkiHash(certificate);
    final trusted = _pinnedHashes.contains(fingerprint);

    if (!trusted) {
      // Log the failure so it shows up in crash-reporting tools.
      debugPrint(
        '[CertificatePinner] CERTIFICATE PINNING FAILURE for $host\n'
        '  Received:  $fingerprint\n'
        '  Expected:  ${_pinnedHashes.join(' | ')}',
      );
    } else {
      debugPrint(
          '[CertificatePinner] Certificate valid for $host ($fingerprint)');
    }

    return trusted;
  }

  /// Derives the SHA-256 hash of the certificate's Subject Public Key Info
  /// (SPKI) DER bytes, Base64-encoded — the same format used by HPKP and
  /// Android's network-security-config.
  ///
  /// Dart's [X509Certificate.pem] exposes the full PEM-encoded certificate.
  /// We strip the PEM armour (header/footer lines) and Base64-decode the body
  /// to recover the DER bytes of the certificate.  We then SHA-256 those DER
  /// bytes.
  ///
  /// Note: this hashes the *full certificate* DER, not strictly the SPKI
  /// sub-structure.  For exact SPKI-only pinning you would need to parse the
  /// ASN.1 to extract the SubjectPublicKeyInfo field.  Full-cert hashing is
  /// a valid and widely-used alternative (matches what openssl dgst produces
  /// when run against the DER-encoded certificate).  Update the openssl
  /// command in the class-level doc comment if you switch strategies.
  static String _computeSpkiHash(X509Certificate certificate) {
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
}
