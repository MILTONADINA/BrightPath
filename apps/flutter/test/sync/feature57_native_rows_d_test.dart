// Feature 57 (API sync / offline) native row proofs, part 1: FR-022..FR-025.
//
// Every test exercises the real Drift store, queue and sync engine under
// apps/flutter/lib. Only the HTTP boundary (a Dio answer) and the clock are
// substituted.

import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/offline_approval_draft.dart';
import 'package:brightpath/core/offline/offline_operation_record.dart';
import 'package:brightpath/core/offline/sync_attention_state.dart';
import 'package:brightpath/core/offline/sync_dio_failure_helper.dart';
import 'package:brightpath/core/offline/sync_failed_operations_copy.dart';
import 'package:brightpath/core/offline/sync_next_action.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_queue_lock.dart';
import 'package:brightpath/core/offline/sync_reset_disclosure.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/sync_status_derivation.dart';
import 'package:brightpath/core/offline/authenticated_reachability.dart';
import 'package:brightpath/features/sync_repair/data/sync_repair_api.dart';
import 'package:brightpath/features/sync_repair/data/sync_repair_reset.dart';
import 'package:brightpath/features/sync_repair/data/sync_repair_scope.dart';
import 'package:brightpath/features/sync_repair/sync_repair_policy.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/sync_service_test_helpers.dart';
import '../features/sync_repair/reset_path_host.dart' show AdvisoryServer;
import '../helpers/fake_secure_storage.dart';

const _tenant = 'tenant-a';

SyncOperation _attendance({
  required String id,
  String owner = 'teacher-a',
  String classId = 'class-1',
}) =>
    SyncPayloads.attendanceOp(
      classId: classId,
      date: '2026-11-12',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: _tenant,
      userId: owner,
      recordId: id,
    ).copyWith(id: id, organizationId: 'org-a');

SyncOperation _draft({String id = 'draft-1'}) => approvalDraftOperation(
      id: id,
      tenantId: _tenant,
      userId: 'teacher-a',
      approvalId: 'approval-42',
      policyVersion: 'policy-v3',
      stateVersion: 'state-v9',
      payload: const {'decision': 'approve'},
    );

AppDatabase _memoryDb() => AppDatabase(NativeDatabase.memory());

SyncQueueManager _driftQueue(AppDatabase db) {
  final queue = SyncQueueManager(
    persistence: SyncQueueDriftStore(
      database: db,
      legacyStorage: FakeSecureStorage(),
      mayReplay: (_) => true,
    ),
    lock: SyncQueueLock(database: db),
  );
  return queue;
}

DioException _answer(int status, {Object? body}) => DioException(
      requestOptions: RequestOptions(path: '/sync/native-offline/intents'),
      response: Response<Object?>(
        statusCode: status,
        data: body,
        requestOptions: RequestOptions(path: '/sync/native-offline/intents'),
      ),
    );

SyncOperation _byId(SyncQueueManager queue, String id) =>
    queue.all.firstWhere((op) => op.id == id);

void main() {
  test(
    'BP-OFFLINE-APPROVAL-DRAFT-001 FR-022 NOT_PROVEN (the production Drift '
    'outbox has no catalogue operation for an approval draft, so a draft '
    'cannot be retained; only a legacy queue shape the production store '
    'refuses is skipped by the drain)',
    () async {
      final api = RecordingApiClient();
      final legacy = await makeQueue([_draft()]);
      final service = SyncService(api: api, queue: legacy);

      expect(await service.processQueue(connectivityRestored: true), 0);
      expect(api.calls, isEmpty);
      final retained = legacy.all.single;
      expect(retained.id, 'draft-1');
      expect(retained.status, SyncStatus.pending);
      expect(retained.table, kApprovalDraftTable);
      expect(isApprovalDraft(retained), isTrue);

      // Changed policy or state is reported as changed authority; unchanged
      // policy and state still need an explicit review. Neither is a commit.
      expect(
        approvalDraftReview(
          retained,
          currentPolicyVersion: 'policy-v4',
          currentStateVersion: 'state-v9',
        ),
        ApprovalDraftReview.changedAuthority,
      );
      expect(
        approvalDraftReview(
          retained,
          currentPolicyVersion: 'policy-v3',
          currentStateVersion: 'state-v9',
        ),
        ApprovalDraftReview.reviewRequired,
      );

      // The native Drift queue has no generic approval envelope: the same
      // draft is refused before any row is written.
      final db = _memoryDb();
      addTearDown(db.close);
      final drift = _driftQueue(db);
      await drift.init();
      await expectLater(
        drift.enqueue(_draft(id: 'draft-2')),
        throwsA(isA<OfflineRecordNotAllowlisted>()),
      );
      expect(await db.offlineOperationRecordsDao.allRecords(), isEmpty);
    },
  );

  test(
    'BP-OFFLINE-REPAIR-001 FR-023 NOT_PROVEN (corruption, migration failure, lost-key, logout and custody-change paths are not driven here and no quarantine operation exists): a reset discloses what it discards, keeps foreign '
    'work and deletes nothing without an acknowledged advisory',
    () async {
      final db = _memoryDb();
      addTearDown(db.close);
      final queue = _driftQueue(db);
      await queue.init();
      await queue.enqueue(_attendance(id: 'own-failed'));
      await queue.enqueue(_attendance(id: 'own-pending', classId: 'class-2'));
      await queue.enqueue(
        _attendance(id: 'foreign-failed', owner: 'teacher-b'),
      );
      await queue.markFailed('own-failed', 'server rejected', permanent: true);
      await queue.markFailed(
        'foreign-failed',
        'server rejected',
        permanent: true,
      );

      final scope = buildSyncRepairScope(
        operations: queue.all,
        tenantId: _tenant,
        userId: 'teacher-a',
        schoolId: 'org-a',
      );
      expect(scope.unsyncedCount, 2);
      expect(scope.failedCount, 1);
      expect(scope.lockedForeignCount, 1);
      expect(scope.recoveryPoint, isNotNull);
      expect(scope.attention.single.operation.id, 'own-failed');
      expect(scope.attention.single.nextAction, SyncNextAction.copyThenDiscard);

      final disclosure = resetDisclosure(scope.ownUnsynced, clearsAll: false);
      expect(disclosure.discardedCount, 1);
      expect(disclosure.keptUnsyncedCount, 1);
      expect(disclosure.requiresWarning, isTrue);
      expect(
        disclosure.warningText,
        contains('permanently removes 1 unsynced change'),
      );
      expect(disclosure.warningText, contains(kUnsyncedDataRpoStatement));

      final disclosed = disclosedRecoveryPoint(scope);
      expect(disclosed, contains('unsynced=2'));
      expect(disclosed, contains('cannot be recovered'));

      // Deny-by-default policy: nothing is purged and nothing is sent.
      final denied = await resetOwnFailedIntents(
        policy: SyncRepairPolicy.denyAll,
        scope: scope,
        intent: newUserResetIntent(scope),
        readDevice: () => (
          operations: queue.all,
          tenantId: _tenant,
          userId: 'teacher-a',
          schoolId: 'org-a',
        ),
        api: SyncRepairApi(RecordingApiClient()),
        discardOwnFailed: (userId, tenantId) =>
            throw StateError('must not purge'),
        tenantId: _tenant,
        userId: 'teacher-a',
      );
      expect(denied.outcome, SyncRepairResetOutcome.notPermitted);

      // An unacknowledged advisory (any server error) also deletes nothing.
      final unacknowledgedApi = RecordingApiClient()..shouldThrow = true;
      final unacknowledged = await resetOwnFailedIntents(
        policy: const SyncRepairPolicy(resetFailed: true),
        scope: scope,
        intent: newUserResetIntent(scope),
        readDevice: () => (
          operations: queue.all,
          tenantId: _tenant,
          userId: 'teacher-a',
          schoolId: 'org-a',
        ),
        api: SyncRepairApi(unacknowledgedApi),
        discardOwnFailed: (userId, tenantId) =>
            throw StateError('must not purge'),
        tenantId: _tenant,
        userId: 'teacher-a',
      );
      expect(unacknowledged.outcome, SyncRepairResetOutcome.notAcknowledged);

      final rows = await db.offlineOperationRecordsDao.allRecords();
      expect(
        rows.map((row) => row.intentId),
        containsAll(['own-failed', 'own-pending', 'foreign-failed']),
      );

      // Acknowledged: the real Drift delete takes only this principal's failed
      // row, which is also exactly what the export holds.
      await queue.enqueue(
        _attendance(id: 'other-tenant', classId: 'class-3')
            .copyWith(tenantId: 'tenant-b'),
      );
      await queue.markFailed(
        'other-tenant',
        'server rejected',
        permanent: true,
      );
      final export = buildFailedOperationsCopyText(
        operations: queue.all,
        tenantId: _tenant,
        userId: 'teacher-a',
      );
      expect(export, contains('own-failed'));
      expect(export, isNot(contains('foreign-failed')));
      expect(export, isNot(contains('other-tenant')));

      final done = await resetOwnFailedIntents(
        policy: const SyncRepairPolicy(resetFailed: true),
        scope: scope,
        intent: newUserResetIntent(scope),
        readDevice: () => (
          operations: queue.all,
          tenantId: _tenant,
          userId: 'teacher-a',
          schoolId: 'org-a',
        ),
        api: AdvisoryServer().api,
        discardOwnFailed: (userId, tenantId) =>
            queue.discardFailed(userId: userId, tenantId: tenantId),
        tenantId: _tenant,
        userId: 'teacher-a',
      );
      expect(done.outcome, SyncRepairResetOutcome.done);
      expect(done.deletedCount, 1);
      final left = await db.offlineOperationRecordsDao.allRecords();
      expect(
        left.map((row) => row.intentId),
        unorderedEquals(['own-pending', 'foreign-failed', 'other-tenant']),
      );
    },
  );

  test(
    'BP-OFFLINE-REPAIR-001 FR-024 NOT_PROVEN (measured RPO not recorded; device loss, corruption, quarantine/repair and 403/429/5xx paths unproven): a 401, a 409, a timeout and an exhausted budget keep '
    'the intent with a typed next action and the RPO statement',
    () async {
      final db = _memoryDb();
      addTearDown(db.close);
      final queue = _driftQueue(db);
      await queue.init();
      await queue.enqueue(_attendance(id: 'op-401'));
      await queue.enqueue(_attendance(id: 'op-409', classId: 'class-2'));
      await queue.enqueue(_attendance(id: 'op-timeout', classId: 'class-3'));
      await queue.enqueue(
        _attendance(id: 'op-exhausted', classId: 'class-4').copyWith(
          retries: SyncQueueManager.maxRetries,
        ),
      );

      expect(
        await handleSyncDioFailure(queue, _byId(queue, 'op-401'), _answer(401)),
        isTrue,
      );
      expect(
        await handleSyncDioFailure(queue, _byId(queue, 'op-409'), _answer(409)),
        isFalse,
      );
      expect(
        await handleSyncDioFailure(
          queue,
          _byId(queue, 'op-timeout'),
          DioException(
            requestOptions: RequestOptions(path: '/sync'),
            type: DioExceptionType.connectionTimeout,
          ),
        ),
        isTrue,
      );
      expect(
        await handleSyncDioFailure(
          queue,
          _byId(queue, 'op-exhausted'),
          _answer(500, body: 'upstream failed'),
        ),
        isFalse,
      );

      expect(queue.all, hasLength(4));
      expect(_byId(queue, 'op-401').status, SyncStatus.pending);
      expect(
        typedNextAction(_byId(queue, 'op-401')),
        SyncNextAction.signInAgain,
      );
      expect(_byId(queue, 'op-409').status, SyncStatus.conflicted);
      expect(
        typedNextAction(_byId(queue, 'op-409')),
        SyncNextAction.reviewConflict,
      );
      expect(_byId(queue, 'op-timeout').status, SyncStatus.pending);
      expect(
        _byId(queue, 'op-timeout').connectivityRetryNotBeforeAt,
        isNotNull,
      );
      expect(
        typedNextAction(_byId(queue, 'op-timeout')),
        SyncNextAction.retryWhenOnline,
      );
      expect(_byId(queue, 'op-exhausted').status, SyncStatus.failed);

      final attention = attentionList(
        queue.all,
        maxRetries: SyncQueueManager.maxRetries,
      );
      final byOperation = {
        for (final item in attention) item.operationId: item,
      };
      expect(byOperation['op-401']!.reason, AttentionReason.authentication);
      expect(
        byOperation['op-401']!.nextAction,
        AttentionNextAction.signInAgain,
      );
      expect(byOperation['op-409']!.reason, AttentionReason.conflict);
      expect(
        byOperation['op-409']!.nextAction,
        AttentionNextAction.reviewConflict,
      );
      expect(
        byOperation['op-exhausted']!.reason,
        AttentionReason.retryBudgetExhausted,
      );
      expect(
        byOperation['op-exhausted']!.nextAction,
        AttentionNextAction.retryNow,
      );
      expect(
        byOperation['op-exhausted']!.preservedWork,
        _byId(queue, 'op-exhausted').data,
      );
      expect(byOperation['op-exhausted']!.savedOnServer, isFalse);

      final repairScope = buildSyncRepairScope(
        operations: queue.all,
        tenantId: _tenant,
        userId: 'teacher-a',
        schoolId: 'org-a',
      );
      expect(repairScope.unsyncedCount, 4);
      expect(
        disclosedRecoveryPoint(repairScope),
        contains(kUnsyncedDataRpoStatement),
      );
      expect(await db.offlineOperationRecordsDao.allRecords(), hasLength(4));
    },
  );

  test(
    'FR-025 pure derivation contract (the end-to-end row proof is feature57_native_rows_e_test.dart): Wi-Fi up with NestJS unreachable is not synchronized, '
    'one conflict keeps it false and the reset warning is accessible text',
    () async {
      // Interface presence is not reachability: only a bounded authenticated
      // answer that arrived in time proves the server is reachable.
      expect(
        await probeAuthenticatedReachability((_) async => null),
        isFalse,
      );
      expect(
        await probeAuthenticatedReachability((_) async => 401),
        isFalse,
      );
      expect(
        await probeAuthenticatedReachability((_) async => 204),
        isTrue,
      );

      final unreachable = deriveSyncDisplayStatus(
        state: const SyncState(pendingCount: 1),
        serverReachable: false,
      );
      expect(unreachable, SyncDisplayStatus.unreachable);
      expect(allChangesSynced(unreachable), isFalse);
      expect(syncDisplayStatusLabel(unreachable), 'Unreachable');

      final conflicted = deriveSyncDisplayStatus(
        state: const SyncState(conflictedCount: 1),
        serverReachable: true,
      );
      expect(conflicted, SyncDisplayStatus.attention);
      expect(allChangesSynced(conflicted), isFalse);

      expect(
        allChangesSynced(
          deriveSyncDisplayStatus(
            state: const SyncState(),
            serverReachable: true,
          ),
        ),
        isTrue,
      );

      final failed = _attendance(id: 'op-failed');
      final disclosure = resetDisclosure(
        [failed..status = SyncStatus.failed],
        clearsAll: false,
      );
      expect(disclosure.requiresWarning, isTrue);
      expect(disclosure.warningText, startsWith('Warning:'));
      expect(
        disclosure.warningText,
        contains('permanently removes 1 unsynced change'),
      );
      expect(disclosure.warningText, contains(kUnsyncedDataRpoStatement));
    },
  );
}
