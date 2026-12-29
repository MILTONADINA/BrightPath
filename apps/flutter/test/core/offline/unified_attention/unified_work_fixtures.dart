// Fixtures for the unified offline-work projection tests: one seeding helper
// per durable store. Not a test file itself.

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/daos/offline_operation_records_dao.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/intent/intent_partition.dart';
import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/offline_operation_record.dart';
import 'package:brightpath/core/offline/offline_operation_record_rows.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/typed_operation_record.dart';
import 'package:brightpath/features/offline/presentation/screens/offline_section_entries.dart';
import 'package:brightpath/features/offline_outbox/outbox_store_setup.dart';
import 'package:brightpath/offline/typed_outbox_store.dart';
import 'package:drift/drift.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../helpers/fake_auth_notifier.dart';
import '../intent/intent_test_support.dart';

/// The signed-in scope every test reads with.
class Scope {
  const Scope({
    this.principal = 'teacher-a',
    this.tenant = 'tenant-1',
    this.school = 'school-1',
  });

  final String principal;
  final String tenant;
  final String school;
}

const mine = Scope();

/// Scopes that differ from [mine] in exactly one dimension.
const foreignScopes = <String, Scope>{
  'principal': Scope(principal: 'teacher-b'),
  'tenant': Scope(tenant: 'tenant-2'),
  'school': Scope(school: 'school-2'),
};

/// A release that admits every operation offline, so a queued record is one the
/// queue will replay.
bool replaysAll(String catalogueOperationId) => true;

class WorkStores {
  /// [replayRule] null keeps the app's own default rule.
  WorkStores({this.replayRule = replaysAll}) : db = memoryDb();

  final bool Function(String)? replayRule;

  final AppDatabase db;
  final FakeSealer sealer = FakeSealer();
  int _sequence = 0;

  /// A row of `offline_operation_records` (attendance capture).
  Future<void> record(
    String intentId, {
    String state = 'queued',
    bool acknowledged = false,
    String? lastError,
    Scope scope = mine,
  }) async {
    final operation = SyncPayloads.attendanceOp(
      classId: 'class-1',
      date: '2026-11-12',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: scope.tenant,
      userId: scope.principal,
    ).copyWith(id: intentId, organizationId: scope.school);
    final record = OfflineOperationRecordBuilder.fromSyncOperation(
      operation,
      updatedAt: DateTime.utc(2026, 11, 12),
    );
    await db.into(db.offlineOperationRecords).insert(
          offlineRecordCompanion(record).copyWith(
            state: Value(state),
            acknowledged: Value(acknowledged),
            lastError: Value(lastError),
          ),
        );
  }

  /// A row of `offline_intents`.
  Future<void> intent(
    String intentId, {
    String state = 'queued',
    String operation = 'grades.upsert',
    String? sealed,
    String? lastCode,
    Scope scope = mine,
  }) async {
    final partition = partitionOf(scope);
    _sequence += 1;
    await db.into(db.offlineIntents).insert(
          OfflineIntentsCompanion.insert(
            intentId: intentId,
            principalId: scope.principal,
            tenantId: scope.tenant,
            schoolId: scope.school,
            operationId: operation,
            recordId: recordA,
            sealedRequest: sealed ?? await sealer.seal(partition, '{}'),
            dependencies: '[]',
            idempotencyKey: 'intent:$intentId:$_sequence',
            semanticDigest: 'digest',
            sequence: _sequence,
            state: state,
            lastCode: Value(lastCode),
            createdAt: 1,
            updatedAt: 1,
          ),
        );
  }

  /// A row of the lazily created `operation_outbox`.
  Future<void> outbox(
    String intentId, {
    OutboxState state = OutboxState.pending,
    String operation = 'attendance.capture.commit',
    String? lastError,
    Scope scope = mine,
  }) async {
    await ensureOperationOutboxTable(db);
    await DriftTypedOutboxStore(db).insert(
      OutboxOperationRecord(
        intentId: intentId,
        catalogueOperationId: operation,
        idempotencyKey: boundIdempotencyKey(operation, intentId),
        principalId: scope.principal,
        tenantId: scope.tenant,
        schoolId: scope.school,
        schemaProfileVersion: 'v1',
        authoredAt: DateTime.utc(2026, 11, 12),
        payload: const {'class_id': 'class-1'},
        state: state,
        lastError: lastError,
      ),
    );
  }

  ProviderContainer container({Scope scope = mine}) => ProviderContainer(
        overrides: [
          authProvider.overrideWith(() => authFor(scope)),
          appDatabaseProvider.overrideWithValue(db),
          intentPayloadSealerProvider.overrideWithValue(sealer),
          if (replayRule case final rule?)
            offlineRecordReplayRuleProvider.overrideWithValue(rule),
        ],
      );

  /// One read of the section's counts for [scope].
  Future<Map<String, OfflineOperationCounts>> counts({
    Scope scope = mine,
  }) async {
    final scoped = container(scope: scope);
    final subscription =
        scoped.listen(offlineOperationCountsProvider, (_, __) {});
    try {
      return await scoped.read(offlineOperationCountsProvider.future);
    } finally {
      subscription.close();
      scoped.dispose();
    }
  }
}

/// Waits for [condition] instead of a fixed time, so a loaded machine only
/// makes the test slower. Fails after ten seconds.
Future<void> until(bool Function() condition) async {
  final waited = Stopwatch()..start();
  while (!condition()) {
    if (waited.elapsed > const Duration(seconds: 10)) {
      throw StateError('the condition never became true');
    }
    await Future<void>.delayed(const Duration(milliseconds: 5));
  }
}

IntentPartition partitionOf(Scope scope) => IntentPartition.require(
      principalId: scope.principal,
      tenantId: scope.tenant,
      schoolId: scope.school,
    );

FakeAuthNotifier authFor(Scope scope) => FakeAuthNotifier(
      fakeTenantId: scope.tenant,
      fakeUserId: scope.principal,
      fakeOrganizationId: scope.school,
    );
