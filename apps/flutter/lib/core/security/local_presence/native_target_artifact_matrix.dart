/// Feature 82 FR-014 (`BP-NATIVE-SECURITY-AC-001`): the target-artifact
/// matrix every native release must cover on real Android and iOS artifacts.
///
/// Dart twin of `NATIVE_TARGET_ARTIFACT_MATRIX` in
/// `backend/src/common/graph-security-principal-threat-policy-helper.ts`.
/// Every branch is [TargetArtifactEvidence.notEvidenced]: real target-artifact
/// runs need physical devices and signed store builds that do not exist yet,
/// so the native release profile stays disabled.
library;

import 'local_presence_policy.dart';
import 'local_presence_result.dart';
import 'native_signal_authority.dart';

/// Evidence state of a branch on a real target artifact.
enum TargetArtifactEvidence {
  /// No Android/iOS target-artifact run has produced evidence.
  notEvidenced,
}

/// Every FR-014 branch, in the backend matrix order.
enum NativeTargetArtifactBranch {
  hostnameAndChainValid,
  hostnameOrChainInvalid,
  trustMaterialExpiredRotatedOrCompromised,
  firstInstallOffline,
  storeOutage,
  biometricSuccess,
  biometricUnavailable,
  biometricUnenrolled,
  biometricLockedOut,
  biometricCancelled,
  biometricFailed,
  biometricFactorChanged,
  rootFalsePositive,
  rootFalseNegative,
  wrongSigningChannelOrStoreLink,
  updateRollback,
  oldClientReturn,
  localUnsyncedData,
  emergencyRecovery,
}

/// Backend wire ids, so the Dart and TypeScript matrices can be compared.
const Map<NativeTargetArtifactBranch, String>
nativeTargetArtifactWireIds = <NativeTargetArtifactBranch, String>{
  NativeTargetArtifactBranch.hostnameAndChainValid: 'HOSTNAME_AND_CHAIN_VALID',
  NativeTargetArtifactBranch.hostnameOrChainInvalid:
      'HOSTNAME_OR_CHAIN_INVALID',
  NativeTargetArtifactBranch.trustMaterialExpiredRotatedOrCompromised:
      'TRUST_MATERIAL_EXPIRED_ROTATED_OR_COMPROMISED',
  NativeTargetArtifactBranch.firstInstallOffline: 'FIRST_INSTALL_OFFLINE',
  NativeTargetArtifactBranch.storeOutage: 'STORE_OUTAGE',
  NativeTargetArtifactBranch.biometricSuccess: 'BIOMETRIC_SUCCESS',
  NativeTargetArtifactBranch.biometricUnavailable: 'BIOMETRIC_UNAVAILABLE',
  NativeTargetArtifactBranch.biometricUnenrolled: 'BIOMETRIC_UNENROLLED',
  NativeTargetArtifactBranch.biometricLockedOut: 'BIOMETRIC_LOCKED_OUT',
  NativeTargetArtifactBranch.biometricCancelled: 'BIOMETRIC_CANCELLED',
  NativeTargetArtifactBranch.biometricFailed: 'BIOMETRIC_FAILED',
  NativeTargetArtifactBranch.biometricFactorChanged: 'BIOMETRIC_FACTOR_CHANGED',
  NativeTargetArtifactBranch.rootFalsePositive: 'ROOT_FALSE_POSITIVE',
  NativeTargetArtifactBranch.rootFalseNegative: 'ROOT_FALSE_NEGATIVE',
  NativeTargetArtifactBranch.wrongSigningChannelOrStoreLink:
      'WRONG_SIGNING_CHANNEL_OR_STORE_LINK',
  NativeTargetArtifactBranch.updateRollback: 'UPDATE_ROLLBACK',
  NativeTargetArtifactBranch.oldClientReturn: 'OLD_CLIENT_RETURN',
  NativeTargetArtifactBranch.localUnsyncedData: 'LOCAL_UNSYNCED_DATA',
  NativeTargetArtifactBranch.emergencyRecovery: 'EMERGENCY_RECOVERY',
};

/// The evidence matrix. Every branch is NOT_EVIDENCED.
final Map<NativeTargetArtifactBranch, TargetArtifactEvidence>
nativeTargetArtifactMatrix =
    Map<NativeTargetArtifactBranch, TargetArtifactEvidence>.unmodifiable({
      for (final branch in NativeTargetArtifactBranch.values)
        branch: TargetArtifactEvidence.notEvidenced,
    });

const String _matrixPurpose = 'FR-014-target-artifact-branch';

LocalPresenceOutcome? _biometricOutcome(NativeTargetArtifactBranch b) =>
    switch (b) {
      NativeTargetArtifactBranch.biometricSuccess =>
        LocalPresenceOutcome.success,
      NativeTargetArtifactBranch.biometricUnavailable =>
        LocalPresenceOutcome.unavailable,
      NativeTargetArtifactBranch.biometricUnenrolled =>
        LocalPresenceOutcome.unenrolled,
      NativeTargetArtifactBranch.biometricLockedOut =>
        LocalPresenceOutcome.lockedOut,
      NativeTargetArtifactBranch.biometricCancelled =>
        LocalPresenceOutcome.cancelled,
      NativeTargetArtifactBranch.biometricFailed => LocalPresenceOutcome.failed,
      NativeTargetArtifactBranch.biometricFactorChanged =>
        LocalPresenceOutcome.factorChanged,
      _ => null,
    };

/// The pure signal set that stands in for [branch] when evaluating the policy.
NativeSignals nativeSignalsForBranch(NativeTargetArtifactBranch branch) =>
    switch (branch) {
      NativeTargetArtifactBranch.hostnameAndChainValid => const NativeSignals(
        certificateChainValid: true,
      ),
      NativeTargetArtifactBranch.hostnameOrChainInvalid ||
      NativeTargetArtifactBranch.trustMaterialExpiredRotatedOrCompromised =>
        const NativeSignals(certificateChainValid: false),
      NativeTargetArtifactBranch.firstInstallOffline => const NativeSignals(
        firstInstallOffline: true,
      ),
      NativeTargetArtifactBranch.storeOutage => const NativeSignals(
        storeOutage: true,
      ),
      NativeTargetArtifactBranch.rootFalsePositive => const NativeSignals(
        rooted: true,
        certificateChainValid: true,
      ),
      NativeTargetArtifactBranch.rootFalseNegative => const NativeSignals(
        rooted: false,
        certificateChainValid: true,
      ),
      NativeTargetArtifactBranch.wrongSigningChannelOrStoreLink =>
        const NativeSignals(wrongSigningOrChannel: true, wrongStoreLink: true),
      NativeTargetArtifactBranch.updateRollback => const NativeSignals(
        updateRolledBack: true,
      ),
      NativeTargetArtifactBranch.oldClientReturn => const NativeSignals(
        oldClientReturn: true,
      ),
      NativeTargetArtifactBranch.localUnsyncedData => const NativeSignals(
        localUnsyncedData: true,
      ),
      _ => const NativeSignals(),
    };

/// True when [branch] evaluates to no server authority, MFA, elevation,
/// provider auth, live authorization, telemetry permission or availability.
bool branchGrantsNothing(NativeTargetArtifactBranch branch) {
  final s = nativeSignalAuthority(nativeSignalsForBranch(branch));
  final signalsGrantNothing =
      !s.serverAuthority &&
      !s.telemetryPermission &&
      !s.availability &&
      !s.automaticDenial &&
      !s.analyticsEvent &&
      !s.replayLocalDataAsAuthority;
  final outcome = _biometricOutcome(branch);
  if (outcome == null) return signalsGrantNothing;
  final p = localPresenceGrantsNothing(
    LocalPresenceResult(outcome: outcome, purpose: _matrixPurpose),
  );
  return signalsGrantNothing &&
      !p.serverAuthority &&
      !p.serverMfa &&
      !p.elevation &&
      !p.providerAuth &&
      !p.liveAuthorization &&
      !p.telemetryPermission;
}
