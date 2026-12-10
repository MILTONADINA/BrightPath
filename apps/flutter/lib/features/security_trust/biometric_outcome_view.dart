// Feature 80 FR-018 / US-80.5: biometric outcome branches.
//
// Every branch (unavailable, failed, cancelled, locked out, factor changed)
// explains what happened in plain language and offers password sign-in.
// Biometric unlock is disabled by default ([activeBiometricUnlockPolicy]),
// so with the shipped policy every raw result is presented as
// "unavailable" and nothing is ever unlocked by a biometric signal.
import 'package:material_ui/material_ui.dart';

import '../../core/security/transport_trust.dart';
import 'biometric_unlock_policy.dart';
import 'security_trust_copy.dart';

class BiometricOutcomeView extends StatelessWidget {
  const BiometricOutcomeView({
    super.key,
    required this.result,
    required this.onPasswordSignIn,
    this.policy = activeBiometricUnlockPolicy,
  });

  /// The raw platform result; the policy decides what is presented.
  final BiometricResult result;

  /// Always available: password sign-in is the recovery for every branch.
  final VoidCallback onPasswordSignIn;

  final BiometricUnlockPolicy policy;

  @override
  Widget build(BuildContext context) => BiometricBranchPanel(
    branch: presentableBiometricResult(result, policy: policy),
    onPasswordSignIn: onPasswordSignIn,
  );
}

/// Renders exactly one already-decided branch. Callers obtain [branch] from
/// [presentableBiometricResult]; this panel itself unlocks nothing.
class BiometricBranchPanel extends StatelessWidget {
  const BiometricBranchPanel({
    super.key,
    required this.branch,
    required this.onPasswordSignIn,
  });

  final BiometricResult branch;
  final VoidCallback onPasswordSignIn;

  @override
  Widget build(BuildContext context) {
    final presented = branch;
    final message = SecurityTrustCopy.biometric(presented);
    final theme = Theme.of(context);
    return Semantics(
      container: true,
      liveRegion: true,
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              _iconFor(presented),
              size: 48,
              semanticLabel: SecurityTrustCopy.biometricIconLabel,
            ),
            if (message != null) ...[
              const SizedBox(height: 16),
              Text(
                message,
                key: Key('biometric-outcome-${presented.name}'),
                textAlign: TextAlign.center,
                style: theme.textTheme.bodyLarge,
              ),
            ],
            const SizedBox(height: 20),
            FilledButton(
              key: const Key('biometric-password-sign-in'),
              style: FilledButton.styleFrom(minimumSize: const Size(48, 48)),
              onPressed: onPasswordSignIn,
              child: const Text(SecurityTrustCopy.signInWithPassword),
            ),
          ],
        ),
      ),
    );
  }

  static IconData _iconFor(BiometricResult r) => switch (r) {
    BiometricResult.success => Icons.lock_open_outlined,
    BiometricResult.unavailable => Icons.fingerprint,
    BiometricResult.failed => Icons.error_outline,
    BiometricResult.cancelled => Icons.cancel_outlined,
    BiometricResult.lockedOut => Icons.lock_clock_outlined,
    BiometricResult.factorChanged => Icons.sync_problem_outlined,
  };
}
