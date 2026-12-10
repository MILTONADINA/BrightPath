// integration_test/native_offline_boundary_test.dart
//
// Feature 27 D5 DEVICE-CASE (US-27.4, FR-003, FR-004, FR-005;
// BP-NATIVE-OFFLINE-BOUNDARY-001, BP-NATIVE-OFFLINE-BOUNDARY-AC-001).
//
// Runs on a device (low-end Android per the Test Coverage Map). Connectivity
// is injected through isOnlineProvider so "airplane mode" is deterministic;
// the boundary is injected through nativeOfflineBoundaryProvider, standing in
// for a signed release profile. Nothing here reaches the network: the queue
// writes allowlisted operation records to an in-memory Drift database and the
// settlement flow notifier is a fake that never polls.

import 'package:drift/native.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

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
import 'package:brightpath/offline/offline_envelope_contract.dart';

import 'helpers/fake_secure_storage.dart';

const _attendance = NativeCatalogueOperation.attendanceCommit;

/// Feature 39 FR-002: an operation is offline-admitted only inside an admitted
/// offline envelope, so the device profiles below declare the attendance one.
const _attendanceEnvelope = OfflineEnvelope(
  journeyId: 'attendance.capture',
  preloadAuthorityOperationId: 'attendance.roster.preload',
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
  deviceLossRpoStatement:
      'Unsynced attendance on a lost device is not recoverable.',
  offlineOperations: [_attendance],
);

/// A profile whose exact evidence proves attendance capture and commit
/// offline and admits no payment settlement.
const _attendanceOnly = NativeOfflineBoundary(
  profileId: 'DEVICE_NATIVE_ATTENDANCE_ONLY',
  operations: [
    NativeAdmittedOperation(
      catalogueOperationId: _attendance,
      offline: true,
      effectfulProvider: false,
    ),
  ],
  envelopes: [_attendanceEnvelope],
);

/// The same profile with a separately admitted settlement operation.
const _attendanceAndSettlement = NativeOfflineBoundary(
  profileId: 'DEVICE_NATIVE_ATTENDANCE_SETTLEMENT',
  operations: [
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
  envelopes: [_attendanceEnvelope],
);

/// The Offline section and the settlement gate side by side, as a device
/// session sees them under [boundary] and [online].
Widget _device(
  NativeOfflineBoundary boundary, {
  required bool online,
  Map<String, OfflineOperationCounts> counts = const {},
}) {
  // A fresh container per render: Riverpod keeps a rebuilt scope's container,
  // so a function override would otherwise keep serving the earlier counts.
  return ProviderScope(
    key: UniqueKey(),
    overrides: [
      nativeOfflineBoundaryProvider.overrideWithValue(boundary),
      isOnlineProvider.overrideWithValue(online),
      offlineOperationCountsProvider.overrideWith((_) => Stream.value(counts)),
    ],
    child: const MaterialApp(
      home: Column(
        children: [
          Expanded(child: OfflineSectionScreen()),
          Expanded(
            child: NativeOperationGate(
              operationId: paymentSettlementOperationId,
              child: Text('settlement', key: Key('settlement-screen')),
            ),
          ),
        ],
      ),
    ),
  );
}

Future<void> _show(
  WidgetTester tester,
  NativeOfflineBoundary boundary, {
  required bool online,
  Map<String, OfflineOperationCounts> counts = const {},
}) async {
  await tester.pumpWidget(_device(boundary, online: online, counts: counts));
  await tester.pumpAndSettle();
}

SyncOperation _attendanceRecord() => SyncPayloads.attendanceOp(
      classId: 'class-1',
      date: '2026-11-12',
      studentStatuses: const {'stu-1': 'present', 'stu-2': 'absent'},
      tenantId: 'tenant-a',
      userId: 'teacher-a',
    ).copyWith(id: 'intent-device-1', organizationId: 'org-a');

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets(
      'acceptance: BP-NATIVE-OFFLINE-BOUNDARY-AC-001: Flutter installation '
      'cannot enable every offline route', (tester) async {
    // 1. Installing the app on the V1 boundary enables no offline route: the
    //    Offline section lists no operation and settlement is absent online
    //    and offline.
    for (final online in [false, true]) {
      await _show(
        tester,
        NativeOfflineBoundary.firstSchoolPortalV1,
        online: online,
      );
      expect(find.byKey(const Key('offline-section-empty')), findsOneWidget);
      expect(find.byKey(const Key('offline-section-list')), findsNothing);
      for (final id in nativeCatalogueOperationIds()) {
        expect(find.byKey(Key('offline-entry-$id')), findsNothing);
      }
      expect(
        find.byKey(const Key('offline-entry-$paymentSettlementOperationId')),
        findsNothing,
      );
      expect(find.byKey(const Key('settlement-screen')), findsNothing);
      expect(
        find.byKey(const Key('native-operation-gate-absent')),
        findsOneWidget,
      );
    }
    expect(NativeOfflineBoundary.firstSchoolPortalV1.offlineOperationIds(),
        isEmpty,);
    expect(
      () => OfflineQueueGate(NativeOfflineBoundary.firstSchoolPortalV1)
          .admit(_attendanceRecord()),
      throwsA(isA<OfflineQueueRefused>()),
    );

    // 2. Attendance-only profile in airplane mode: attendance is the only
    //    offline route, and it queues an allowlisted Drift operation record.
    await _show(tester, _attendanceOnly, online: false);
    expect(find.byKey(const Key('offline-section-list')), findsOneWidget);
    expect(find.byKey(const Key('offline-entry-$_attendance')), findsOneWidget);
    for (final id in nativeCatalogueOperationIds()) {
      if (id == _attendance) continue;
      expect(find.byKey(Key('offline-entry-$id')), findsNothing);
    }
    expect(_attendanceOnly.offlineOperationIds(), [_attendance]);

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
    final gate = OfflineQueueGate(_attendanceOnly);
    await queue.enqueue(gate.admit(_attendanceRecord()));

    final rows = await db.offlineOperationRecordsDao.allRecords();
    expect(rows, hasLength(1));
    expect(rows.single.catalogueOperationId, _attendance);
    expect(rows.single.intentId, 'intent-device-1');
    expect(rows.single.tenantId, 'tenant-a');
    expect(rows.single.organizationId, 'org-a');
    expect(rows.single.ownerPrincipal, 'teacher-a');

    // The queued record shows in the Offline section as waiting to sync.
    final counts = OfflineOperationRecordsDao.countByOperation(rows);
    await _show(tester, _attendanceOnly, online: false, counts: counts);
    expect(counts[_attendance]?.queued, 1);
    final status = tester.widget<Text>(
      find.byKey(const Key('offline-status-$_attendance')),
    );
    expect(status.data, contains('1 waiting to sync'));

    // 3. The unadmitted settlement is unavailable online and offline and can
    //    never be staged or queued.
    for (final online in [false, true]) {
      await _show(tester, _attendanceOnly, online: online);
      expect(find.byKey(const Key('settlement-screen')), findsNothing);
      expect(
        find.byKey(const Key('native-operation-gate-absent')),
        findsOneWidget,
      );
      expect(
        find.byKey(const Key('offline-entry-$paymentSettlementOperationId')),
        findsNothing,
      );
    }
    expect(
      () => gate.requireAdmitted(paymentSettlementOperationId),
      throwsA(isA<OfflineQueueRefused>()),
    );

    // 4. A separately admitted settlement needs a connection offline, is
    //    pending reconciliation, never queues and is never shown as saved.
    await _show(tester, _attendanceAndSettlement, online: false);
    expect(find.byKey(const Key('settlement-screen')), findsNothing);
    expect(
      find.byKey(const Key('native-operation-gate-needsConnection')),
      findsOneWidget,
    );
    expect(
      find.byKey(const Key('offline-entry-$paymentSettlementOperationId')),
      findsOneWidget,
    );
    expect(
      _attendanceAndSettlement.entryStatus(
        paymentSettlementOperationId,
        online: false,
      ),
      OfflineEntryStatus.needsConnection,
    );
    expect(_attendanceAndSettlement.mayQueue(paymentSettlementOperationId),
        isFalse,);
    expect(
      _attendanceAndSettlement.offlineOperationIds(),
      [_attendance],
      reason: 'admitting settlement adds no offline route',
    );
    expect(
      () => OfflineQueueGate(_attendanceAndSettlement)
          .requireAdmitted(paymentSettlementOperationId),
      throwsA(isA<OfflineQueueRefused>()),
    );
    expect(find.textContaining('Saved'), findsNothing);

    // Online, the admitted settlement opens; the queue still holds only the
    // attendance record.
    await _show(tester, _attendanceAndSettlement, online: true);
    expect(find.byKey(const Key('settlement-screen')), findsOneWidget);
    final after = await db.offlineOperationRecordsDao.allRecords();
    expect(after.map((r) => r.catalogueOperationId), [_attendance]);
  });
}
