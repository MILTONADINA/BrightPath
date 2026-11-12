// Feature 80 FR-018 / FR-019: biometric unlock is DISABLED by default.
//
// No biometric capability, adapter or recovery design is approved, so the
// only policy value is `disabled` (deny by default, mirroring PinPolicy).
// This file models the outcome branches for the UI only. Even if a future
// accepted design enables a prompt, a biometric success may only unlock an
// existing local session; it never grants server authority, and every branch
// keeps password sign-in available.
import '../../core/security/transport_trust.dart';

/// The only value until an accepted design names a biometric capability.
enum BiometricUnlockPolicy { disabled }

const BiometricUnlockPolicy activeBiometricUnlockPolicy =
    BiometricUnlockPolicy.disabled;

extension BiometricUnlockPolicyRules on BiometricUnlockPolicy {
  /// Whether the app may show a biometric prompt at all.
  bool get allowsBiometricPrompt => switch (this) {
    BiometricUnlockPolicy.disabled => false,
  };
}

/// The branch the UI presents. While the policy disallows prompts, every
/// raw platform result collapses to [BiometricResult.unavailable], so a
/// stale or spoofed "success" can never unlock anything.
BiometricResult presentableBiometricResult(
  BiometricResult raw, {
  BiometricUnlockPolicy policy = activeBiometricUnlockPolicy,
}) => policy.allowsBiometricPrompt ? raw : BiometricResult.unavailable;

/// [decideBiometric] constrained by the unlock policy.
BiometricDecision decideBiometricUnderPolicy(
  BiometricResult raw, {
  BiometricUnlockPolicy policy = activeBiometricUnlockPolicy,
}) => decideBiometric(presentableBiometricResult(raw, policy: policy));
