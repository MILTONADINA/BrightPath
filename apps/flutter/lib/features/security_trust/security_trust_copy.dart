// Feature 80 'Screen Requirements > Native app security screens' copy.
//
// English source strings for the native security states. The TLS /
// unavailable-network sentence is fixed by the spec and must stay verbatim.
// The ARB catalogue keys these map to are listed in the integrator wiring
// notes; until the integrator adds them to lib/l10n, these are the fallback.
import '../../core/security/transport_trust.dart';

abstract final class SecurityTrustCopy {
  /// Exact spec copy for an unavailable network or a TLS failure.
  static const String secureConnectionUnavailable =
      "We can't verify a secure connection. Try another network.";

  static const String secureConnectionIconLabel =
      'Secure connection not verified';

  static const String tryAgain = 'Try again';

  static const String signInWithPassword = 'Sign in with password';

  static const String biometricIconLabel = 'Fingerprint or face unlock';

  static const String biometricUnavailable =
      "Fingerprint or face unlock isn't available. "
      'Sign in with your password.';

  static const String biometricFailed =
      "We couldn't recognise you. Sign in with your password.";

  static const String biometricCancelled =
      'Unlock was cancelled. You can sign in with your password.';

  static const String biometricLockedOut =
      'Too many attempts, so fingerprint or face unlock is locked for now. '
      'Sign in with your password.';

  static const String biometricFactorChanged =
      'The fingerprints or faces saved on this device have changed. '
      'For your safety, sign in with your password.';

  static const String deviceIntegrityTitle =
      'This device may have been modified';

  static const String deviceIntegrityIconLabel = 'Device notice';

  /// Advisory only: it must never claim to grant or deny access.
  static const String deviceIntegrityBody =
      'This phone or tablet looks like it may be rooted or jailbroken, which '
      'can make information on it easier for others to reach. This is only '
      'advice from this app and does not change what you can do in '
      'BrightPath.';

  /// Plain-language message for a biometric branch; `null` for success.
  static String? biometric(BiometricResult result) => switch (result) {
    BiometricResult.success => null,
    BiometricResult.unavailable => biometricUnavailable,
    BiometricResult.failed => biometricFailed,
    BiometricResult.cancelled => biometricCancelled,
    BiometricResult.lockedOut => biometricLockedOut,
    BiometricResult.factorChanged => biometricFactorChanged,
  };
}
