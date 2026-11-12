import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/offline/envelope_admission.dart';
import 'package:brightpath/offline/local_pending_notice.dart';
import 'package:brightpath/offline/offline_copy.dart';
import 'package:brightpath/offline/offline_envelope_contract.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

const _op = 'att.mark.record';

OfflineEnvelope _envelope({String? logoutRecovery = 'purge', String? rpo}) =>
    OfflineEnvelope(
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
      deviceLossRpoStatement: rpo,
      offlineOperations: const [_op],
    );

NativeOfflineBoundary _boundary(List<OfflineEnvelope> envelopes) =>
    NativeOfflineBoundary(
      profileId: 'TEST_NATIVE_PROFILE',
      operations: const [
        NativeAdmittedOperation(
          catalogueOperationId: _op,
          offline: true,
          effectfulProvider: false,
        ),
      ],
      envelopes: envelopes,
    );

Widget _gate(NativeOfflineBoundary b) => ProviderScope(
      overrides: [
        nativeOfflineBoundaryProvider.overrideWithValue(b),
        isOnlineProvider.overrideWithValue(false),
      ],
      child: const MaterialApp(
        home: NativeOperationGate(
          operationId: _op,
          child: Text('attendance-screen'),
        ),
      ),
    );

void main() {
  group('US-39.1 envelope-gated native offline boundary', () {
    test('US-39.1 an envelope omitting logout recovery is rejected by name',
        () {
      final env = _envelope(logoutRecovery: null, rpo: 'lost with device');
      expect(envelopeAdmitted(env), isFalse);
      expect(envelopeRejections([env])['attendance.mark'],
          contains('logoutRecovery'));
      expect(_boundary([env]).mayQueue(_op), isFalse);
    });

    test('US-39.1 an envelope without its device-loss RPO is not admitted', () {
      final env = _envelope();
      expect(envelopeRejections([env])['attendance.mark'],
          contains('deviceLossRpoStatement'));
      expect(_boundary([env]).offlineOperationIds(), isEmpty);
    });

    test('US-39.1 FIRST_SCHOOL_PORTAL_V1 admits no offline operation', () {
      expect(NativeOfflineBoundary.firstSchoolPortalV1.offlineOperationIds(),
          isEmpty);
    });

    test('US-39.1 two admitted envelopes naming one operation deny it', () {
      final e = _envelope(rpo: 'lost with device');
      expect(_boundary([e, e]).mayQueue(_op), isFalse);
    });

    testWidgets('US-39.1 no envelope shows the explicit offline state',
        (tester) async {
      await tester.pumpWidget(_gate(_boundary(const [])));
      expect(find.text('attendance-screen'), findsNothing);
      expect(find.byKey(const Key('native-operation-gate-explicit-offline')),
          findsOneWidget);
      expect(find.text(kExplicitOfflineMessage), findsOneWidget);
    });

    testWidgets('US-39.1 an admitted envelope keeps the journey usable offline',
        (tester) async {
      await tester.pumpWidget(
          _gate(_boundary([_envelope(rpo: 'Unsynced marks are lost.')])));
      expect(find.text('attendance-screen'), findsOneWidget);
    });

    testWidgets('US-39.1 pending work is local/pending with the RPO statement',
        (tester) async {
      await tester.pumpWidget(const MaterialApp(
        home: Scaffold(body: LocalPendingNotice(pendingCount: 2, noun: 'attendance mark')),
      ));
      expect(
        find.text('2 attendance marks saved on this device only, waiting to '
            'upload'),
        findsOneWidget,
      );
      expect(find.text(kDeviceLossRpoStatement), findsOneWidget);
      expect(find.textContaining('saved on the server'), findsNothing);
    });
  });
}
