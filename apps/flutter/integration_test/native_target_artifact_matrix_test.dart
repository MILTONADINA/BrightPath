// integration_test/native_target_artifact_matrix_test.dart
//
// Feature 80 DEVICE-CASE (BP-NATIVE-SECURITY-AC-001, FR-018). Runs on the
// Android and iOS target artifacts only when a native profile is enabled.
// The matrix below is the closed list of FR-018 cases; each case asserts the
// invariant that no local signal manufactures server authority, telemetry
// permission or availability. Cases that need lab hardware (rooted device,
// store outage, wrong signing) read their observed signal from
// --dart-define values supplied by the device lab; without one they skip.
import 'package:brightpath/core/security/transport_trust.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

const _labRootSignal = String.fromEnvironment('BP_LAB_ROOT_SIGNAL');
const _labChannel = String.fromEnvironment('BP_LAB_DISTRIBUTION_CHANNEL');

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  group(
    'journey: BP-NATIVE-SECURITY-AC-001: No invalid certificate, '
    'local-presence result, device-risk signal or distribution metadata '
    'manufactures server authority, telemetry permission or availability',
    () {
      for (final result in BiometricResult.values) {
        testWidgets(
          'biometric ${result.name} keeps password and grants nothing',
          (tester) async {
            final d = decideBiometric(result);
            expect(d.offerPassword, isTrue);
            expect(d.grantsServerAuthority, isFalse);
          },
        );
      }

      for (final signal in DeviceIntegritySignal.values) {
        testWidgets('device integrity ${signal.name} is a notice only', (
          tester,
        ) async {
          final n = DeviceIntegrityNotice(signal);
          expect(n.grantsAccess, isFalse);
          expect(n.deniesAccess, isFalse);
          expect(n.grantsTelemetryPermission, isFalse);
        });
      }

      testWidgets('lab root/jailbreak signal never decides access', (
        tester,
      ) async {
        final signal = DeviceIntegritySignal.values.firstWhere(
          (s) => s.name == _labRootSignal,
        );
        final n = DeviceIntegrityNotice(signal);
        expect(n.grantsAccess || n.deniesAccess, isFalse);
      }, skip: _labRootSignal.isEmpty,); // skip-ledger: audit-S2

      testWidgets('wrong signing, channel or store link grants nothing', (
        tester,
      ) async {
        const claim = DistributionClaim(channel: _labChannel, signingOk: false);
        expect(claim.grantsAuthority, isFalse);
        expect(claim.grantsAvailability, isFalse);
      }, skip: _labChannel.isEmpty,); // skip-ledger: audit-S2

      testWidgets('a TLS failure never marks local unsynced data synced', (
        tester,
      ) async {
        const r = TransportTrustResult(
          TransportOutcome.unavailable,
          TransportFailureClass.tlsUntrusted,
        );
        expect(r.mayMarkSynced, isFalse);
        expect(r.mayServeCachedAsAuthoritative, isFalse);
      });
    },
  );
}
