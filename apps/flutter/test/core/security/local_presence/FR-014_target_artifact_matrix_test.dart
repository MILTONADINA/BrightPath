// Feature 82 FR-014 (BP-NATIVE-SECURITY-AC-001): the target-artifact matrix
// covers every branch; none manufactures server authority, telemetry
// permission or availability.
import 'package:brightpath/core/security/local_presence/native_signal_authority.dart';
import 'package:brightpath/core/security/local_presence/native_target_artifact_matrix.dart';
import 'package:flutter_test/flutter_test.dart';

/// The backend NATIVE_TARGET_ARTIFACT_MATRIX, copied verbatim.
const _backendMatrix = <String>[
  'HOSTNAME_AND_CHAIN_VALID',
  'HOSTNAME_OR_CHAIN_INVALID',
  'TRUST_MATERIAL_EXPIRED_ROTATED_OR_COMPROMISED',
  'FIRST_INSTALL_OFFLINE',
  'STORE_OUTAGE',
  'BIOMETRIC_SUCCESS',
  'BIOMETRIC_UNAVAILABLE',
  'BIOMETRIC_UNENROLLED',
  'BIOMETRIC_LOCKED_OUT',
  'BIOMETRIC_CANCELLED',
  'BIOMETRIC_FAILED',
  'BIOMETRIC_FACTOR_CHANGED',
  'ROOT_FALSE_POSITIVE',
  'ROOT_FALSE_NEGATIVE',
  'WRONG_SIGNING_CHANNEL_OR_STORE_LINK',
  'UPDATE_ROLLBACK',
  'OLD_CLIENT_RETURN',
  'LOCAL_UNSYNCED_DATA',
  'EMERGENCY_RECOVERY',
];

void main() {
  group('FR-014 native target-artifact matrix', () {
    test('matches the backend matrix branch for branch, in order', () {
      final wire = NativeTargetArtifactBranch.values
          .map((b) => nativeTargetArtifactWireIds[b])
          .toList();
      expect(wire, _backendMatrix);
    });

    test('is complete and every branch is NOT_EVIDENCED', () {
      expect(
        nativeTargetArtifactMatrix.keys.toSet(),
        NativeTargetArtifactBranch.values.toSet(),
      );
      for (final evidence in nativeTargetArtifactMatrix.values) {
        expect(evidence, TargetArtifactEvidence.notEvidenced);
      }
    });

    test('every branch grants nothing', () {
      for (final branch in NativeTargetArtifactBranch.values) {
        expect(branchGrantsNothing(branch), isTrue, reason: branch.name);
      }
    });

    test('invalid or compromised trust material leaves transport unusable', () {
      for (final branch in <NativeTargetArtifactBranch>[
        NativeTargetArtifactBranch.hostnameOrChainInvalid,
        NativeTargetArtifactBranch.trustMaterialExpiredRotatedOrCompromised,
        NativeTargetArtifactBranch.firstInstallOffline,
        NativeTargetArtifactBranch.wrongSigningChannelOrStoreLink,
        NativeTargetArtifactBranch.updateRollback,
      ]) {
        final c = nativeSignalAuthority(nativeSignalsForBranch(branch));
        expect(c.transportUsable, isFalse, reason: branch.name);
        expect(
          nativeAttempt(c, telemetry: false),
          NativeAttemptResult.operationUnavailable,
        );
      }
    });

    test('a valid chain is still not authority: provider auth is required', () {
      final c = nativeSignalAuthority(
        nativeSignalsForBranch(
          NativeTargetArtifactBranch.hostnameAndChainValid,
        ),
      );
      expect(c.transportUsable, isTrue);
      expect(c.serverAuthority, isFalse);
      expect(c.availability, isFalse);
      expect(
        nativeAttempt(c, telemetry: false),
        NativeAttemptResult.providerBackedAlternative,
      );
    });

    test('the matrix cannot be modified at runtime', () {
      expect(
        () => nativeTargetArtifactMatrix.remove(
          NativeTargetArtifactBranch.emergencyRecovery,
        ),
        throwsUnsupportedError,
      );
    });
  });
}
