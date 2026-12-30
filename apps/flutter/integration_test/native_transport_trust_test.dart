// integration_test/native_transport_trust_test.dart
//
// Feature 80 DEVICE-CASE (BP-BLUEPRINT-0426-AC-001). Runs on an Android or
// iOS target artifact only when a native profile is enabled. The invalid
// endpoints are supplied by the device lab, never hard-coded:
//
//   flutter test integration_test/native_transport_trust_test.dart \
//     --dart-define=BP_TLS_INVALID_CHAIN_URL=https://... \
//     --dart-define=BP_TLS_WRONG_HOST_URL=https://... \
//     --dart-define=BP_TLS_EXPIRED_URL=https://...
//
// A case whose endpoint is not supplied is skipped (and reported as such),
// never passed.
import 'package:brightpath/core/security/transport_trust.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

const _cases = <String, String>{
  'invalid chain': String.fromEnvironment('BP_TLS_INVALID_CHAIN_URL'),
  'wrong hostname': String.fromEnvironment('BP_TLS_WRONG_HOST_URL'),
  'expired certificate': String.fromEnvironment('BP_TLS_EXPIRED_URL'),
};

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  group(
    'journey: BP-BLUEPRINT-0426-AC-001: A normally invalid certificate fails '
    'with a typed unavailable outcome and pinning stays disabled',
    () {
      for (final entry in _cases.entries) {
        testWidgets(entry.key, (tester) async {
          // The default Dio adapter: platform trust, no application override.
          final dio = Dio(
            BaseOptions(
              connectTimeout: const Duration(seconds: 10),
              receiveTimeout: const Duration(seconds: 10),
            ),
          );
          try {
            await dio.get<String>(entry.value);
            fail('${entry.key} was accepted by the platform');
          } on DioException catch (e) {
            final r = classifyTransportError(e);
            expect(r.outcome, TransportOutcome.unavailable);
            expect(r.failureClass, TransportFailureClass.tlsUntrusted);
            expect(r.mayMarkSynced, isFalse);
          }
        }, skip: entry.value.isEmpty,); // skip-ledger: audit-S2
      }

      testWidgets('pinning is disabled in this build', (tester) async {
        expect(activePinPolicy, PinPolicy.disabled);
      });
    },
  );
}
