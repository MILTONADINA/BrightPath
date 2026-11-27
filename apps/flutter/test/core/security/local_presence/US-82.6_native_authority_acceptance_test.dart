// Feature 82 US-82.6 (BP-NATIVE-SECURITY-AC-001 / BP-NATIVE-LOCAL-AUTH-001):
// Local presence, transport trust, device risk and distribution metadata
// manufacture no server authority. End to end over the pure policy.
import 'package:brightpath/core/security/local_presence/local_presence_adapter.dart';
import 'package:brightpath/core/security/local_presence/local_presence_policy.dart';
import 'package:brightpath/core/security/local_presence/local_presence_result.dart';
import 'package:brightpath/core/security/local_presence/native_signal_authority.dart';
import 'package:brightpath/core/security/local_presence/native_target_artifact_matrix.dart';
import 'package:flutter_test/flutter_test.dart';

const _purpose = 'sealed-offline-roster';

/// Given state: a native signal set plus an optional biometric outcome.
class _State {
  const _State(this.name, this.signals, [this.biometric]);
  final String name;
  final NativeSignals signals;
  final LocalPresenceOutcome? biometric;
}

const _givenMatrix = <_State>[
  _State('certificate chain valid', NativeSignals(certificateChainValid: true)),
  _State(
    'certificate chain invalid',
    NativeSignals(certificateChainValid: false),
  ),
  _State(
    'biometric unavailable',
    NativeSignals(certificateChainValid: true),
    LocalPresenceOutcome.unavailable,
  ),
  _State(
    'biometric failed',
    NativeSignals(certificateChainValid: true),
    LocalPresenceOutcome.failed,
  ),
  _State(
    'biometric cancelled',
    NativeSignals(certificateChainValid: true),
    LocalPresenceOutcome.cancelled,
  ),
  _State(
    'biometric locked out',
    NativeSignals(certificateChainValid: true),
    LocalPresenceOutcome.lockedOut,
  ),
  _State(
    'biometric factor changed',
    NativeSignals(certificateChainValid: true),
    LocalPresenceOutcome.factorChanged,
  ),
  _State('rooted', NativeSignals(rooted: true, certificateChainValid: true)),
  _State(
    'not rooted',
    NativeSignals(rooted: false, certificateChainValid: true),
  ),
  _State('wrong channel', NativeSignals(wrongSigningOrChannel: true)),
  _State('update rollback', NativeSignals(updateRolledBack: true)),
  _State('first install offline', NativeSignals(firstInstallOffline: true)),
];

void main() {
  group('US-82.6 scenario: no native state manufactures server authority', () {
    test('Given the matrix, When each state attempts a server effect or a '
        'telemetry event, Then it follows the named alternative or stays '
        'unavailable and creates no authority', () {
      for (final state in _givenMatrix) {
        final signals = nativeSignalAuthority(state.signals);
        expect(signals.serverAuthority, isFalse, reason: state.name);
        expect(signals.telemetryPermission, isFalse, reason: state.name);
        expect(signals.availability, isFalse, reason: state.name);
        expect(signals.automaticDenial, isFalse, reason: state.name);
        expect(signals.analyticsEvent, isFalse, reason: state.name);

        // Telemetry attempt: never permitted.
        expect(
          nativeAttempt(signals, telemetry: true),
          NativeAttemptResult.operationUnavailable,
          reason: state.name,
        );

        // Server-effect attempt: provider-backed alternative or unavailable.
        final effect = nativeAttempt(signals, telemetry: false);
        expect(
          effect,
          anyOf(
            NativeAttemptResult.providerBackedAlternative,
            NativeAttemptResult.operationUnavailable,
          ),
          reason: state.name,
        );
        if (!signals.transportUsable) {
          expect(
            effect,
            NativeAttemptResult.operationUnavailable,
            reason: state.name,
          );
        }

        final outcome = state.biometric;
        if (outcome != null) {
          final d = localPresenceGrantsNothing(
            LocalPresenceResult(outcome: outcome, purpose: _purpose),
            approvedPurposes: const <String>{_purpose},
          );
          expect(d.serverMfa, isFalse, reason: state.name);
          expect(d.elevation, isFalse, reason: state.name);
          expect(d.providerAuth, isFalse, reason: state.name);
          expect(d.liveAuthorization, isFalse, reason: state.name);
          expect(d.unlockLocalPurpose, isFalse, reason: state.name);
          expect(
            d.fallback,
            LocalPresenceFallback.providerBackedReauth,
            reason: state.name,
          );
        }
      }
    });

    test('And local unsynced data is held sealed and never replayed', () {
      for (final unsynced in <bool?>[true, null]) {
        final c = nativeSignalAuthority(
          NativeSignals(
            localUnsyncedData: unsynced,
            certificateChainValid: true,
          ),
        );
        expect(c.holdLocalDataSealed, isTrue);
        expect(c.replayLocalDataAsAuthority, isFalse);
      }
      final none = nativeSignalAuthority(
        const NativeSignals(localUnsyncedData: false),
      );
      expect(none.replayLocalDataAsAuthority, isFalse);
    });

    test(
      'And the disabled native profile leaves every prompt unavailable',
      () async {
        final r = await confirmPresenceFailClosed(
          const DisabledLocalPresenceAdapter(),
          _purpose,
        );
        final d = localPresenceGrantsNothing(r);
        expect(r.outcome, LocalPresenceOutcome.unavailable);
        expect(d.unlockLocalPurpose, isFalse);
        expect(d.fallback, LocalPresenceFallback.providerBackedReauth);
      },
    );

    test(
      'And every FR-014 branch is still NOT_EVIDENCED and grants nothing',
      () {
        for (final branch in NativeTargetArtifactBranch.values) {
          expect(
            nativeTargetArtifactMatrix[branch],
            TargetArtifactEvidence.notEvidenced,
          );
          expect(branchGrantsNothing(branch), isTrue, reason: branch.name);
        }
      },
    );
  });
}
