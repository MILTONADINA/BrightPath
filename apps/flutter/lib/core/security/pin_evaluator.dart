import 'dart:io';
import 'certificate_pinner_hash.dart';

/// The pinning policy in force: whether pinning is enforced at all, which host
/// it applies to, and the accepted SPKI hashes.
///
/// Bundled into one value so tests can substitute a complete policy (see
/// `CertificatePinner.debugConfigOverride`) instead of depending on
/// `kReleaseMode`, which is always `false` under the test runner and therefore
/// made the real pin path unreachable from tests.
class PinConfig {
  const PinConfig({
    required this.enabled,
    required this.host,
    required this.pins,
  });

  final bool enabled;
  final String host;
  final Set<String> pins;
}

/// Pure pin evaluation.
///
/// Returns `null` when the connection may proceed, otherwise a human-readable
/// rejection reason. Fails CLOSED for the pinned host: a missing or
/// unparseable certificate is a rejection, never a pass.
String? pinRejectionReason(
  X509Certificate? certificate,
  String host,
  PinConfig config,
) {
  if (!config.enabled) return null;
  // Not our API host — don't interfere with other TLS connections
  // (e.g. Supabase auth, Firebase, CDN assets).
  if (host != config.host) return null;

  if (certificate == null) {
    return 'no peer certificate presented for $host — pin cannot be verified';
  }

  final String fingerprint;
  try {
    fingerprint = computeSpkiHash(certificate);
  } on FormatException catch (e) {
    return 'unparseable certificate for $host — pin cannot be verified ($e)';
  }

  if (config.pins.contains(fingerprint)) return null;

  return 'certificate pinning failure for $host — '
      'received $fingerprint, expected ${config.pins.join(' | ')}';
}
