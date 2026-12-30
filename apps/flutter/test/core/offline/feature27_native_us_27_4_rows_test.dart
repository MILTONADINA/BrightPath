// Feature 27 US-27.4 (BP-NATIVE-OFFLINE-BOUNDARY-001): the native Offline
// section lists ONLY the operations the release profile admits, with their
// status (ready, queued, needs attention, needs connection); an unadmitted
// operation is absent; a separately admitted settlement needs a connection
// and is pending reconciliation, never "saved".
//
// Every title names the requirement id and the row label, so the row is
// credited by title alone. The proof drives the real Drift database
// (NativeDatabase.memory()), the real allowlisted operation-record store, the
// real boundary/gate/entries code and the real Offline section screen. Only
// HTTP and the clock are faked.

import 'package:drift/native.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/daos/offline_operation_records_dao.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/native_offline_admission.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_queue_lock.dart';
import 'package:brightpath/features/offline/presentation/screens/offline_section_entries.dart';
import 'package:brightpath/features/offline/presentation/screens/offline_section_screen.dart';
import 'package:brightpath/features/payments/domain/mpesa_payment_confirmation.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';
import 'package:brightpath/features/payments/presentation/providers/payment_provider.dart';
import 'package:brightpath/features/payments/presentation/screens/payment_pending_screen.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/offline_admission_fixtures.dart';

const _attendance = NativeCatalogueOperation.attendanceCommit;

/// A profile whose exact evidence proves attendance capture and commit
/// offline and admits no payment settlement. An operation is offline-capable
/// only when an admitted, complete envelope in the same profile names it, so
/// the attendance-only profile carries that envelope.
final _attendanceOnly = NativeOfflineBoundary(
  profileId: 'ROW_US_27_4_ATTENDANCE_ONLY',
  operations: const [
    NativeAdmittedOperation(
      catalogueOperationId: _attendance,
      offline: true,
      effectfulProvider: false,
    ),
  ],
  envelopes: [testEnvelopeFor(_attendance)],
);

/// The same profile with a separately admitted settlement operation. The
/// settlement is admitted but not offline, so it needs a connection offline
/// and never queues.
final _attendanceAndSettlement = NativeOfflineBoundary(
  profileId: 'ROW_US_27_4_ATTENDANCE_SETTLEMENT',
  operations: const [
    NativeAdmittedOperation(
      catalogueOperationId: _attendance,
      offline: true,
      effectfulProvider: false,
    ),
    NativeAdmittedOperation(
      catalogueOperationId: paymentSettlementOperationId,
      offline: false,
      effectfulProvider: true,
    ),
  ],
  envelopes: [testEnvelopeFor(_attendance)],
);

Widget _screen(
  NativeOfflineBoundary boundary, {
  required bool online,
  Map<String, OfflineOperationCounts> counts = const {},
}) {
  return ProviderScope(
    overrides: [
      nativeOfflineBoundaryProvider.overrideWithValue(boundary),
      isOnlineProvider.overrideWithValue(online),
      offlineOperationCountsProvider.overrideWith((_) => Stream.value(counts)),
    ],
    child: const MaterialApp(
      home: OfflineSectionScreen(),
    ),
  );
}

SyncOperation _attendanceRecord() => SyncPayloads.attendanceOp(
      classId: 'class-1',
      date: '2026-11-12',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: 'tenant-a',
      userId: 'teacher-a',
    ).copyWith(id: 'intent-us-27-4-1', organizationId: 'org-a');

/// Flow notifier that never polls or touches the network; the test drives it.
class _FakeFlow extends MpesaFlowNotifier {
  _FakeFlow(this._initial);

  final MpesaFlowState _initial;
  int forceChecks = 0;

  @override
  MpesaFlowState build() => _initial;

  void emit(MpesaFlowState next) => state = next;

  @override
  Future<void> forceCheck() async => forceChecks++;
}

final _invoice = Invoice(
  id: 'inv-1',
  invoiceNumber: 'INV-001',
  studentId: 'stu-1',
  totalAmount: 5000,
  amountPaid: 0,
  balance: 5000,
  status: 'pending',
  dueDate: DateTime(2026, 12, 31),
);

const _checkoutId = 'ws_CO_us274';

final _attempt = MpesaPaymentAttempt(
  invoice: _invoice,
  paymentId: 'pay-us-27-4',
  checkoutRequestId: _checkoutId,
  requestedAmountMinor: 2000,
);

const _waiting = MpesaFlowState(
  status: MpesaFlowStatus.waitingForCallback,
  checkoutRequestId: _checkoutId,
  paymentId: 'pay-us-27-4',
  invoiceId: 'inv-1',
);

/// The settlement pending screen behind the boundary gate, with connectivity
/// and the flow injected.
Widget _pending(
  NativeOfflineBoundary boundary, {
  required bool online,
  required MpesaFlowNotifier flow,
}) {
  return ProviderScope(
    overrides: [
      nativeOfflineBoundaryProvider.overrideWithValue(boundary),
      isOnlineProvider.overrideWithValue(online),
      mpesaFlowProvider.overrideWith(() => flow),
    ],
    child: MaterialApp(
      home: NativeOperationGate(
        operationId: paymentSettlementOperationId,
        child: PaymentPendingScreen(attempt: _attempt),
      ),
    ),
  );
}

void main() {
  testWidgets(
    'BP-NATIVE-OFFLINE-BOUNDARY-001 US-27.4: the Offline section lists '
    'exactly the admitted operations and every other catalogue operation is '
    'absent',
    (tester) async {
      // V1 admits nothing: the section shows its empty state and names no
      // catalogue operation at all.
      await tester.pumpWidget(
        _screen(NativeOfflineBoundary.firstSchoolPortalV1, online: false),
      );
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('offline-section-empty')), findsOneWidget);
      expect(find.byKey(const Key('offline-section-list')), findsNothing);
      for (final id in nativeCatalogueOperationIds()) {
        expect(find.byKey(Key('offline-entry-$id')), findsNothing, reason: id);
      }

      // An attendance-only profile lists attendance and nothing else, online
      // and offline.
      for (final online in [true, false]) {
        await tester.pumpWidget(_screen(_attendanceOnly, online: online));
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('offline-section-list')), findsOneWidget);
        expect(
          find.byKey(const Key('offline-entry-$_attendance')),
          findsOneWidget,
        );
        for (final id in nativeCatalogueOperationIds()) {
          if (id == _attendance) continue;
          expect(
            find.byKey(Key('offline-entry-$id')),
            findsNothing,
            reason: id,
          );
        }
        expect(
          find.byKey(const Key('offline-entry-$paymentSettlementOperationId')),
          findsNothing,
        );
      }
    },
  );

  testWidgets(
    'BP-NATIVE-OFFLINE-BOUNDARY-001 US-27.4: an admitted settlement needs a '
    'connection offline, is pending reconciliation and is never shown as '
    'saved',
    (tester) async {
      await tester.pumpWidget(
        _screen(_attendanceAndSettlement, online: false),
      );
      await tester.pumpAndSettle();
      expect(
        find.byKey(const Key('offline-entry-$paymentSettlementOperationId')),
        findsOneWidget,
      );
      final status = tester.widget<Text>(
        find.byKey(const Key('offline-status-$paymentSettlementOperationId')),
      );
      expect(status.data, contains('Needs a connection to finish.'));
      expect(status.data, contains('Pending reconciliation'));
      // Nothing in the section ever claims a settlement was saved.
      expect(find.textContaining('saved', findRichText: true), findsNothing);
      expect(find.textContaining('Saved', findRichText: true), findsNothing);

      // Online the admitted settlement is available, and its status is not
      // "needs connection" any more.
      await tester.pumpWidget(
        _screen(_attendanceAndSettlement, online: true),
      );
      await tester.pumpAndSettle();
      final online = tester.widget<Text>(
        find.byKey(const Key('offline-status-$paymentSettlementOperationId')),
      );
      expect(online.data, isNot(contains('Needs a connection')));
    },
  );

  test(
    'BP-NATIVE-OFFLINE-BOUNDARY-001 US-27.4: a queued allowlisted record shows '
    'as waiting to sync and an unadmitted operation can never be queued',
    () async {
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      final queue = SyncQueueManager(
        persistence: SyncQueueDriftStore(
          database: db,
          legacyStorage: FakeSecureStorage(),
          mayReplay: _attendanceOnly.mayQueue,
        ),
        lock: SyncQueueLock(database: db),
      );
      await queue.init();

      // The unadmitted settlement is refused before anything is written.
      final gate = OfflineQueueGate(_attendanceOnly);
      expect(
        () => gate.requireAdmitted(paymentSettlementOperationId),
        throwsA(isA<OfflineQueueRefused>()),
      );
      expect(
        () =>
            gate.admit(_attendanceRecord().copyWith(table: 'api/v1/anything')),
        throwsA(isA<OfflineQueueRefused>()),
      );
      expect(
        await db.offlineOperationRecordsDao.allRecords(),
        isEmpty,
      );

      // The admitted attendance record is stored as an allowlisted Drift
      // operation record, bound to its owner, tenant and leaf school.
      await queue.enqueue(gate.admit(_attendanceRecord()));
      final rows = await db.offlineOperationRecordsDao.allRecords();
      expect(rows, hasLength(1));
      expect(rows.single.catalogueOperationId, _attendance);
      expect(rows.single.intentId, 'intent-us-27-4-1');
      expect(rows.single.ownerPrincipal, 'teacher-a');
      expect(rows.single.tenantId, 'tenant-a');
      expect(rows.single.organizationId, 'org-a');

      // The section counts that record as waiting to sync.
      final counts = OfflineOperationRecordsDao.countByOperation(rows);
      expect(counts[_attendance]?.queued, 1);
      expect(counts[_attendance]?.attention, 0);
      final entries = offlineSectionEntries(
        boundary: _attendanceOnly,
        online: false,
        counts: counts,
      );
      expect(entries.map((e) => e.catalogueOperationId), [_attendance]);
      expect(entries.single.status, OfflineEntryStatus.queued);
    },
  );

  testWidgets(
    'BP-NATIVE-OFFLINE-BOUNDARY-001 US-27.4: a settlement is read only after '
    'authoritative reconciliation; a provider acceptance never settles it',
    (tester) async {
      final flow = _FakeFlow(_waiting);
      await tester.pumpWidget(
        _pending(_attendanceAndSettlement, online: true, flow: flow),
      );
      await tester.pump();
      expect(find.byType(PaymentPendingScreen), findsOneWidget);

      // The device goes offline after initiation: the settlement needs a
      // connection and is not shown as done.
      await tester.pumpWidget(
        _pending(_attendanceAndSettlement, online: false, flow: flow),
      );
      await tester.pump();
      expect(find.byType(PaymentPendingScreen), findsNothing);
      expect(
        find.byKey(const Key('native-operation-gate-needsConnection')),
        findsOneWidget,
      );

      // Reconnect: interface-online is not a settlement. The screen asks for
      // the authoritative read and stays pending.
      await tester.pumpWidget(
        _pending(_attendanceAndSettlement, online: true, flow: flow),
      );
      await tester.pump();
      await tester.pump();
      expect(
        find.byKey(const Key('payment-pending-reconciliation')),
        findsOneWidget,
      );
      expect(flow.forceChecks, 1, reason: 'reconnect asks the read at once');

      // A provider acceptance arriving first changes nothing.
      flow.emit(_waiting.copyWith(status: MpesaFlowStatus.completed));
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));
      expect(
        find.byKey(const Key('payment-pending-reconciliation')),
        findsOneWidget,
      );
    },
  );
}
