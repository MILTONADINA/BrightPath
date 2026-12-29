// Fixtures for the session-end custody tests of typed work (ADR-012 7.1/7.2,
// feature 57 FR-023). Not a test file itself. The database, the typed intent
// store, the typed outbox store, the legacy queue and the sign-out composition
// are the production code; the at-rest sealer and the transport are the shared
// intent fakes.
import 'dart:io';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/auth_sign_out.dart';
import 'package:brightpath/core/auth/native_logout.dart';
import 'package:brightpath/core/auth/native_logout_port.dart';
import 'package:brightpath/core/auth/revocation_tombstone.dart';
import 'package:brightpath/core/auth/unsynced_intent_count.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/intent/intent_partition.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/typed_operation_record.dart';
import 'package:brightpath/features/offline_outbox/outbox_store_setup.dart';
import 'package:brightpath/offline/typed_outbox_store.dart';
import 'package:drift/drift.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../offline/intent/intent_test_support.dart';
import 'adr012_native_session_support.dart' show RecordingAdapter;

const owner = 'teacher-a';
const tenant = 'tenant-1';

final otherTenantPartition = IntentPartition.require(
  principalId: owner,
  tenantId: 'tenant-2',
  schoolId: 'school-1',
);

/// Every column of every row, so "unchanged" means byte for byte.
Future<List<Map<String, Object?>>> rawRows(AppDatabase db, String table) async {
  final rows =
      await db.customSelect('SELECT * FROM $table ORDER BY intent_id').get();
  return [for (final row in rows) Map<String, Object?>.of(row.data)];
}

var _record = 0;

/// One authored intent of [partition], optionally forced into [state].
/// Returns its intent id.
Future<String> seedIntent(
  Harness h, {
  IntentPartition? partition,
  String? state,
}) async {
  final suffix = (++_record).toString().padLeft(12, '0');
  final intent = await h.attendance(
    partition: partition ?? partitionA,
    recordId: '44444444-4444-4444-8444-$suffix',
  );
  if (state != null) {
    await setIntentState(h.db, intent.intentId, state);
  }
  return intent.intentId;
}

Future<void> setIntentState(AppDatabase db, String intentId, String state) =>
    (db.update(db.offlineIntents)..where((t) => t.intentId.equals(intentId)))
        .write(OfflineIntentsCompanion(state: Value(state)));

Future<void> seedOutbox(
  AppDatabase db,
  String intentId, {
  String principalId = owner,
  String tenantId = tenant,
  OutboxState state = OutboxState.pending,
  bool effectInitiated = false,
}) async {
  await ensureOperationOutboxTable(db);
  await DriftTypedOutboxStore(db).insert(
    OutboxOperationRecord(
      intentId: intentId,
      catalogueOperationId: 'attendance.mark',
      idempotencyKey: boundIdempotencyKey('attendance.mark', intentId),
      principalId: principalId,
      tenantId: tenantId,
      schoolId: 'school-1',
      schemaProfileVersion: 'v1',
      authoredAt: DateTime.utc(2026, 12, 1),
      payload: const {'status': 'present'},
      state: state,
      effectInitiated: effectInitiated,
    ),
  );
}

SyncOperation legacyOp(String id, {String user = owner}) =>
    SyncPayloads.attendanceOp(
      classId: 'class-$id',
      date: '2026-12-01',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: tenant,
      userId: user,
    ).copyWith(id: id, organizationId: 'school-1');

final _refProvider = Provider<Ref>((ref) => ref);

/// The real explicit sign-out composition (`runNativeSignOut`).
class SignOutRig {
  SignOutRig._(this.db, this.queue, this.container);

  final AppDatabase db;
  final SyncQueueManager queue;
  final ProviderContainer container;

  static Future<SignOutRig> create({NativeLogoutPort? port}) async {
    SharedPreferences.setMockInitialValues({});
    FlutterSecureStorage.setMockInitialValues({});
    final dir = await Directory.systemTemp.createTemp('intent-custody-');
    final db = AppDatabase(NativeDatabase.memory());
    final queue = driftSyncQueue(db, legacyStorage: appSecureStorage);
    await queue.init();
    final client = ApiClient(storage: appSecureStorage);
    client.dio.httpClientAdapter = RecordingAdapter();
    final container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(client),
        appDatabaseProvider.overrideWithValue(db),
        syncQueueProvider.overrideWithValue(queue),
        revocationTombstoneStoreProvider.overrideWithValue(
          RevocationTombstoneStore(() async => dir),
        ),
        if (port != null) nativeLogoutPortProvider.overrideWithValue(port),
      ],
    );
    addTearDown(() async {
      container.dispose();
      await db.close();
      await dir.delete(recursive: true);
    });
    return SignOutRig._(db, queue, container);
  }

  Future<LogoutResult> signOut({DiscardConfirmer? confirm}) => runNativeSignOut(
        container.read(_refProvider),
        appSecureStorage,
        userId: owner,
        tenantId: tenant,
        accessToken: null,
        providerSignOut: () async {},
        confirmDiscard: confirm,
      );
}
