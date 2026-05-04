import 'dart:io';
import 'package:flutter/foundation.dart';
import 'certificate_pinner_hash.dart';

/// Certificate pinning for BrightPath API domain.
///
/// Stores the SHA-256 fingerprints of pinned certificates (primary + backup
/// for rotation). In debug/profile builds the pinning is skipped so that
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
/// ./scripts/extract-cert-pin.sh brightpath-1-8lx7.onrender.com
/// ```
///
/// **Windows (PowerShell):**
/// ```powershell
/// .\scripts\extract-cert-pin.ps1 -Domain brightpath-1-8lx7.onrender.com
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
/// openssl s_client -connect brightpath-1-8lx7.onrender.com:443 -servername brightpath-1-8lx7.onrender.com </dev/null \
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
class CertificatePinner {
  CertificatePinner._();

  /// Primary certificate fingerprint — brightpath-1-8lx7.onrender.com
  static const String _primaryPin =
      'T4eoRdbfIYF3G9IOGamqR3Vgye2bNLHQTSCOY8u3y5w='; // Render leaf cert — generated 2026-04-05

  /// Backup pin — used during certificate rotation to ensure continuity.
  /// Generate from the next certificate before rolling the primary.
  static const String _backupPin =
      'kIdp6NNEd8wsugYyyIYFsi1ylMCED3hZbSR8ZFsa/A4='; // Render intermediate CA — generated 2026-04-05

  /// All trusted pins. A certificate passes if its SHA-256 SPKI hash
  /// matches ANY entry in this set.
  static const Set<String> _pinnedHashes = {_primaryPin, _backupPin};

  /// The API hostname we are pinning.
  static const String _pinnedHost = 'brightpath-1-8lx7.onrender.com';

  /// Returns `true` when certificate pinning should be enforced.
  ///
  /// Pinning is only active in release mode. Debug and profile builds skip it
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
          '[CertificatePinner] Pinning disabled in non-release mode — allowing $host',);
      return true;
    }

    // Fail loudly if a developer forgot to replace placeholder pins before
    // shipping a release build. Silent rejection would be equally wrong but
    // much harder to diagnose.
    if (_pinnedHashes.every(isPlaceholderPin)) {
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

    final fingerprint = computeSpkiHash(certificate);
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
          '[CertificatePinner] Certificate valid for $host ($fingerprint)',);
    }

    return trusted;
  }
}
