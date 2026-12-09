import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/sync_enqueue.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/typed_operation_record.dart';
import 'package:brightpath/features/offline_outbox/offline_outbox_screen.dart';
import 'package:brightpath/features/offline_outbox/outbox_copy.dart';
import 'package:brightpath/features/offline_outbox/outbox_providers.dart';
import 'package:brightpath/offline/envelope_bootstrap.dart';
import 'package:brightpath/offline/offline_envelope_contract.dart';
import 'package:brightpath/offline/typed_outbox_author.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

/// Feature 39 FR-002 / FR-003 / US-39.1 (native): bootstrap admission, the
/// typed-only enqueue path and the typed outbox screen.

OutboxOperationRecord _rec(
  String id,
  OutboxState state, {
  String op = 'attendance.mark.record',
}) => OutboxOperationRecord(
  intentId: id,
  catalogueOperationId: op,
  idempotencyKey: boundIdempotencyKey(op, id),
  principalId: 'p1',
  tenantId: 't1',
  schoolId: 's1',
  schemaProfileVersion: 'v1',
  authoredAt: DateTime.utc(2026, 11, 12, 8),
  payload: const {'status': 'present'},
  state: state,
);

OfflineEnvelope _envelope({String? logoutRecovery = 'purge'}) =>
    OfflineEnvelope(
      journeyId: 'attendance.mark',
      preloadAuthorityOperationId: 'attendance.roster.preload',
      partition: const OfflinePartition(
        principalId: 'p1',
        tenantId: 't1',
        schoolId: 's1',
        schemaProfileVersion: 'v1',
      ),
      datasetVersion: 'd1',
      maxItems: 100,
      maxBytes: 100000,
      maxAgeSeconds: 3600,
      custodyKeyRef: 'platform-keystore',
      logoutRecovery: logoutRecovery,
      deviceLossRpoStatement: 'Lost if the device is lost before upload.',
      offlineOperations: const ['attendance.mark.record'],
    );

Widget _app(
  List<OutboxOperationRecord> rows, {
  OutboxLock lock = OutboxLock.none,
  double scale = 1,
}) => ProviderScope(
  overrides: [
    outboxRecordsProvider.overrideWith((ref) async => rows),
    outboxLockProvider.overrideWithValue(lock),
  ],
  child: MaterialApp(
    theme: ThemeData(useMaterial3: true),
    home: MediaQuery(
      data: MediaQueryData(textScaler: TextScaler.linear(scale)),
      child: const OfflineOutboxScreen(),
    ),
  ),
);

void main() {
  group('FR-001/US-39.1 bootstrap admission', () {
    test('only admitted envelopes reach the boundary', () {
      final profile = NativeOfflineBoundary(
        profileId: 'TEST',
        operations: const [],
        envelopes: [_envelope(), _envelope(logoutRecovery: null)],
      );
      // Duplicate journey ids are ambiguous and both are dropped.
      expect(admitBoundaryEnvelopes(profile).envelopes, isEmpty);
      final single = NativeOfflineBoundary(
        profileId: 'TEST',
        operations: const [],
        envelopes: [_envelope(logoutRecovery: null)],
      );
      bootstrapOfflineEnvelopes(single);
      expect(admittedOfflineBoundary().envelopes, isEmpty);
      expect(
        lastEnvelopeRejections()['attendance.mark'],
        contains('logoutRecovery'),
      );
      bootstrapOfflineEnvelopes();
      expect(admittedOfflineBoundary().profileId, 'FIRST_SCHOOL_PORTAL_V1');
    });
  });

  group('FR-003 typed-only enqueue', () {
    test('a generic table write is refused before it is queued', () {
      final op = SyncOperation(
        id: 'o1',
        type: SyncOperationType.update,
        table: 'attendance_records',
        entityId: 'e1',
        data: const {'id': 'e1'},
        tenantId: 't1',
      );
      expect(
        () => refuseGenericTableWrite(op),
        throwsA(isA<TypedEnqueueRefused>()),
      );
    });

    test('no admitted envelope leaves the user online-only', () async {
      final container = ProviderContainer();
      addTearDown(container.dispose);
      final enqueue = container.read(typedEnqueueProvider);
      await expectLater(
        enqueue(
          const TypedEnqueueRequest(
            intentId: '11111111-1111-4111-8111-111111111111',
            catalogueOperationId: 'attendance.mark.record',
            payload: {'status': 'present'},
          ),
        ),
        throwsA(isA<TypedEnqueueRefused>()),
      );
    });
  });

  group('FR-002 outbox screen', () {
    testWidgets('per-journey banner says waiting to upload, never saved', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app([
          _rec('a1', OutboxState.pending),
          _rec('a2', OutboxState.pending),
        ]),
      );
      await tester.pumpAndSettle();
      expect(find.text('2 attendance marks waiting to upload'), findsOneWidget);
      expect(find.byKey(const Key('outbox-rpo')), findsOneWidget);
      expect(find.textContaining('saved'), findsNothing);
    });

    testWidgets('one recovery action per state, with a text state label', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app([
          _rec('p1', OutboxState.pending),
          _rec('c1', OutboxState.conflict),
          _rec('i1', OutboxState.indeterminate),
        ]),
      );
      await tester.pumpAndSettle();
      expect(find.text('Try upload now'), findsOneWidget);
      expect(find.text('Review conflict'), findsOneWidget);
      expect(find.text('Check upload result'), findsOneWidget);
      expect(find.text(stateLabel(OutboxState.conflict)), findsOneWidget);
      final size = tester.getSize(find.byKey(const Key('outbox-action-c1')));
      expect(size.height, greaterThanOrEqualTo(48));
      expect(size.width, greaterThanOrEqualTo(48));
    });

    testWidgets('locked after revocation offers only export', (tester) async {
      await tester.pumpWidget(
        _app([_rec('l1', OutboxState.pending)], lock: OutboxLock.revoked),
      );
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('outbox-locked')), findsOneWidget);
      expect(find.text(kOutboxRevokedLock), findsOneWidget);
      expect(find.textContaining('waiting to upload'), findsNothing);
    });

    testWidgets('empty state states the RPO and lays out at 200 percent text', (
      tester,
    ) async {
      await tester.pumpWidget(_app(const [], scale: 2));
      await tester.pumpAndSettle();
      expect(find.text(kOutboxEmpty), findsOneWidget);
      expect(find.text(kDeviceLossRpoStatement), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('status banners are live regions', (tester) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(_app([_rec('a1', OutboxState.pending)]));
      await tester.pumpAndSettle();
      expect(
        tester.getSemantics(find.text('1 attendance mark waiting to upload')),
        matchesSemantics(
          isLiveRegion: true,
          label: '1 attendance mark waiting to upload',
        ),
      );
      handle.dispose();
    });
  });
}
