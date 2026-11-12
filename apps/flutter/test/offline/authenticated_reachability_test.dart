import 'package:brightpath/core/offline/authenticated_reachability.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/offline/offline_envelope_contract.dart';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_test/flutter_test.dart';

/// Elapsed clock that reports a fixed duration.
class _FixedWatch extends Stopwatch {
  _FixedWatch(this._elapsed);
  final Duration _elapsed;
  @override
  Duration get elapsed => _elapsed;
}

ElapsedClock _clock(Duration d) =>
    () => _FixedWatch(d);

const _att = 'att.mark.record';
const _report = 'report.export';

OfflineEnvelope _attendanceEnvelope() => const OfflineEnvelope(
  journeyId: 'attendance.mark',
  preloadAuthorityOperationId: 'att.roster.preload',
  partition: OfflinePartition(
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
  logoutRecovery: 'purge',
  deviceLossRpoStatement: 'Unsynced marks are lost with the device.',
  offlineOperations: [_att],
);

NativeOfflineBoundary _boundary() => NativeOfflineBoundary(
  profileId: 'TEST_NATIVE_PROFILE',
  operations: const [
    NativeAdmittedOperation(
      catalogueOperationId: _att,
      offline: true,
      effectfulProvider: false,
    ),
    NativeAdmittedOperation(
      catalogueOperationId: _report,
      offline: false,
      effectfulProvider: false,
    ),
  ],
  envelopes: [_attendanceEnvelope()],
);

void main() {
  group('FR-002 authenticated reachability', () {
    test(
      'FR-002 a 2xx authenticated answer in time proves reachability',
      () async {
        final ok = await probeAuthenticatedReachability(
          (_) async => 200,
          clock: _clock(const Duration(milliseconds: 300)),
        );
        expect(ok, isTrue);
      },
    );

    test(
      'FR-002 401/403 is an answer but NOT authenticated reachability',
      () async {
        for (final status in [401, 403, 503]) {
          final ok = await probeAuthenticatedReachability((_) async => status);
          expect(ok, isFalse, reason: 'status $status');
        }
      },
    );

    test(
      'FR-002 no answer, a thrown error or a late answer is unreachable',
      () async {
        expect(
          await probeAuthenticatedReachability((_) async => null),
          isFalse,
        );
        expect(
          await probeAuthenticatedReachability(
            (_) async => throw StateError('x'),
          ),
          isFalse,
        );
        expect(
          await probeAuthenticatedReachability(
            (_) async => 200,
            timeout: const Duration(seconds: 2),
            clock: _clock(const Duration(seconds: 3)),
          ),
          isFalse,
        );
      },
    );

    test(
      'FR-002 the probe is bounded: a hung request resolves unreachable',
      () async {
        final ok = await probeAuthenticatedReachability(
          (_) => Future<int?>.delayed(const Duration(seconds: 5), () => 200),
          timeout: const Duration(milliseconds: 50),
        );
        expect(ok, isFalse);
      },
    );

    test(
      'FR-002 interface present is only a hint: online needs the probe',
      () async {
        final stream = connectivityStatusStream(
          checkInterfaces: () async => [ConnectivityResult.wifi],
          interfaceChanges: const Stream.empty(),
          ping: authenticatedPing(
            (_) async => 401,
          ), // captive portal / no session
          wait: (_) async {},
        );
        expect(await stream.first, isFalse);
      },
    );

    test('FR-002 an authenticated 2xx drives the online verdict', () async {
      final stream = connectivityStatusStream(
        checkInterfaces: () async => [ConnectivityResult.mobile],
        interfaceChanges: const Stream.empty(),
        ping: authenticatedPing((_) async => 204),
        wait: (_) async {},
      );
      expect(await stream.first, isTrue);
    });
  });

  group('BP-BLUEPRINT-0017-AC-001 named portion works after disconnect', () {
    final now = DateTime.utc(2026, 11, 10, 10);
    final preloaded = DateTime.utc(2026, 11, 10, 9, 30);

    test(
      'BP-BLUEPRINT-0017-AC-001 after disconnect only the envelope portion '
      'is local/pending; everything else is the explicit offline state',
      () async {
        // Disconnect: the authenticated probe gets no answer.
        final online = await probeAuthenticatedReachability((_) async => null);
        expect(online, isFalse);
        final b = _boundary();
        expect(b.stateOf(_att, online: online), NativeOperationState.ready);
        expect(
          b.availabilityOffline(
            _att,
            now: now,
            preloadedAt: preloaded,
            revoked: false,
          ),
          OfflineAvailability.localPending,
        );
        expect(
          b.stateOf(_report, online: online),
          NativeOperationState.needsConnection,
        );
        expect(
          b.availabilityOffline(
            _report,
            now: now,
            preloadedAt: preloaded,
            revoked: false,
          ),
          OfflineAvailability.explicitOffline,
        );
        expect(b.mayQueue(_att), isTrue);
        expect(b.mayQueue(_report), isFalse);
        expect(b.deviceLossRpoFor(_att), isNotEmpty);
      },
    );

    test('BP-BLUEPRINT-0017-AC-001 an incomplete envelope promises nothing '
        'after disconnect', () {
      final b = NativeOfflineBoundary(
        profileId: 'TEST_NATIVE_PROFILE',
        operations: const [
          NativeAdmittedOperation(
            catalogueOperationId: _att,
            offline: true,
            effectfulProvider: false,
          ),
        ],
        envelopes: const [
          OfflineEnvelope(
            journeyId: 'attendance.mark',
            offlineOperations: [_att],
          ),
        ],
      );
      expect(
        b.stateOf(_att, online: false),
        NativeOperationState.needsConnection,
      );
      expect(b.mayQueue(_att), isFalse);
      expect(b.offlineOperationIds(), isEmpty);
    });
  });
}
