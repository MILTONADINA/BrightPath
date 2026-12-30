// Feature 27 rows FR-003, FR-004, FR-005 (BP-NATIVE-OFFLINE-BOUNDARY-001):
// each title carries the requirement id and its row id.

import 'package:drift/native.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/native_offline_admission.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/offline_operation_record.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';

import '../../helpers/fake_secure_storage.dart';

const _attendance = 'attendance.capture.commit';

const _noSettlement = NativeOfflineBoundary(
  profileId: 'TEST_ATTENDANCE_ONLY',
  operations: [
    NativeAdmittedOperation(
      catalogueOperationId: _attendance,
      offline: true,
      effectfulProvider: false,
    ),
  ],
);

const _withSettlement = NativeOfflineBoundary(
  profileId: 'TEST_SETTLEMENT_ADMITTED',
  operations: [
    NativeAdmittedOperation(
      catalogueOperationId: paymentSettlementOperationId,
      offline: false,
      effectfulProvider: true,
    ),
  ],
);

Widget _gate(NativeOfflineBoundary boundary, {required bool online}) =>
    ProviderScope(
      overrides: [
        nativeOfflineBoundaryProvider.overrideWithValue(boundary),
        isOnlineProvider.overrideWithValue(online),
      ],
      child: const MaterialApp(
        home: NativeOperationGate(
          operationId: paymentSettlementOperationId,
          child: Text('pay', key: Key('pay-screen')),
        ),
      ),
    );

SyncOperation _attendanceOp() => SyncPayloads.attendanceOp(
      classId: 'class-1',
      date: '2026-11-12',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: 'tenant-a',
      userId: 'teacher-a',
    ).copyWith(id: 'intent-1', organizationId: 'org-a');

SyncOperation _arbitrary() => SyncOperation(
      id: 'intent-arbitrary',
      type: SyncOperationType.create,
      table: 'api/v1/anything',
      entityId: 'x',
      data: const {
        'headers': {'Authorization': 'Bearer t'},
      },
      tenantId: 'tenant-a',
      userId: 'teacher-a',
      organizationId: 'org-a',
    );

void main() {
  test(
      'BP-NATIVE-OFFLINE-BOUNDARY-001 FR-003: installing enables no offline '
      'route and the queue gate refuses every catalogue operation', () {
    const v1 = NativeOfflineBoundary.firstSchoolPortalV1;
    expect(v1.offlineOperationIds(), isEmpty);
    final gate = OfflineQueueGate(v1, organizationId: () => 'org-a');
    final ids = nativeCatalogueOperationIds();
    expect(ids, isNotEmpty);
    for (final id in ids) {
      expect(v1.mayQueue(id), isFalse, reason: id);
      expect(
        () => gate.requireAdmitted(id),
        throwsA(isA<OfflineQueueRefused>().having(
          (e) => e.reason,
          'reason',
          OfflineQueueRefusalReason.notAdmitted,
        ),),
        reason: id,
      );
    }
    // Admission of attendance alone does not admit any other operation.
    for (final id in ids.where((i) => i != _attendance)) {
      expect(_noSettlement.mayQueue(id), isFalse, reason: id);
    }
  });

  testWidgets(
      'BP-NATIVE-OFFLINE-BOUNDARY-001 FR-004: unadmitted settlement is '
      'absent online and offline; admitted needs a connection offline',
      (tester) async {
    for (final online in [true, false]) {
      await tester.pumpWidget(_gate(_noSettlement, online: online));
      expect(find.byKey(const Key('pay-screen')), findsNothing);
      expect(find.byKey(const Key('native-operation-gate-absent')),
          findsOneWidget,);
    }
    await tester.pumpWidget(_gate(_withSettlement, online: false));
    expect(find.byKey(const Key('pay-screen')), findsNothing);
    expect(find.text('Needs a connection to finish.'), findsOneWidget);
    expect(_withSettlement.mayQueue(paymentSettlementOperationId), isFalse);
    await tester.pumpWidget(_gate(_withSettlement, online: true));
    expect(find.byKey(const Key('pay-screen')), findsOneWidget);
  });

  test(
      'BP-NATIVE-OFFLINE-BOUNDARY-001 FR-005: Drift persists only allowlisted '
      'records and refuses an arbitrary HTTP mutation', () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final drift = SyncQueueDriftStore(
      database: db,
      legacyStorage: FakeSecureStorage(),
      mayReplay: (_) => true,
      clock: () => DateTime.utc(2026, 11, 12, 9),
    );
    await drift.persist([_attendanceOp()]);
    await expectLater(
      drift.persist([_attendanceOp(), _arbitrary()]),
      throwsA(isA<OfflineRecordNotAllowlisted>()),
    );
    final load = await drift.load();
    expect(load.operations.map((op) => op.id), ['intent-1']);
    final rows = await db.offlineOperationRecordsDao.allRecords();
    expect(rows.map((r) => r.catalogueOperationId), [_attendance]);
  });
}
