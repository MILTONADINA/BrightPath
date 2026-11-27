import 'package:brightpath/offline/offline_envelope_contract.dart';
import 'package:flutter_test/flutter_test.dart';

OfflineEnvelope complete({String? logoutRecovery = 'purge'}) => OfflineEnvelope(
      journeyId: 'attendance.mark',
      preloadAuthorityOperationId: 'att.roster.preload',
      partition: const OfflinePartition(
        principalId: 'p1',
        tenantId: 't1',
        schoolId: 's1',
        schemaProfileVersion: 'v1',
      ),
      datasetVersion: 'd1',
      maxItems: 500,
      maxBytes: 1000000,
      maxAgeSeconds: 3600,
      custodyKeyRef: 'platform-keystore',
      logoutRecovery: logoutRecovery,
      deviceLossRpoStatement: 'Unsynced marks are lost with the device.',
      offlineOperations: const ['att.mark.record'],
    );

void main() {
  final now = DateTime.utc(2026, 11, 10, 10);
  final fresh = DateTime.utc(2026, 11, 10, 9, 30);

  group('US-39.1 offline envelope contract', () {
    test('US-39.1 an envelope omitting logout recovery is rejected', () {
      final verdict = validateEnvelope(complete(logoutRecovery: null));
      expect(verdict.admitted, isFalse);
      expect(verdict.missing, [EnvelopePart.logoutRecovery]);
    });

    test('FR-001 a complete envelope is admitted', () {
      expect(validateEnvelope(complete()).admitted, isTrue);
    });

    test('FR-002 only the named portion works after disconnect', () {
      expect(
        availabilityAfterDisconnect(complete(), 'att.mark.record',
            now: now, preloadedAt: fresh, revoked: false,),
        OfflineAvailability.localPending,
      );
      expect(
        availabilityAfterDisconnect(complete(), 'grades.publish',
            now: now, preloadedAt: fresh, revoked: false,),
        OfflineAvailability.explicitOffline,
      );
      expect(
        availabilityAfterDisconnect(null, 'att.mark.record',
            now: now, preloadedAt: fresh, revoked: false,),
        OfflineAvailability.explicitOffline,
      );
    });

    test('FR-002 revocation locks; interface up is only a hint', () {
      expect(
        availabilityAfterDisconnect(complete(), 'att.mark.record',
            now: now, preloadedAt: fresh, revoked: true,),
        OfflineAvailability.locked,
      );
      expect(
        isReachable(
            authenticatedStatus: null,
            elapsed: Duration.zero,
            timeout: const Duration(seconds: 5),),
        isFalse,
      );
      expect(
        isReachable(
            authenticatedStatus: 204,
            elapsed: const Duration(milliseconds: 50),
            timeout: const Duration(seconds: 5),),
        isTrue,
      );
    });
  });

  group('BPA-TYPED-OFFLINE D3', () {
    test(
        'BP-BLUEPRINT-0017-AC-001: incomplete offline envelope is rejected; named portion works after disconnect',
        () {
      expect(validateEnvelope(complete(logoutRecovery: null)).missing,
          contains(EnvelopePart.logoutRecovery),);
      expect(validateEnvelope(complete()).admitted, isTrue);
      expect(
        availabilityAfterDisconnect(complete(), 'att.mark.record',
            now: now, preloadedAt: fresh, revoked: false,),
        OfflineAvailability.localPending,
      );
      expect(
        availabilityAfterDisconnect(complete(), 'fees.pay',
            now: now, preloadedAt: fresh, revoked: false,),
        OfflineAvailability.explicitOffline,
      );
    });
  });
}
