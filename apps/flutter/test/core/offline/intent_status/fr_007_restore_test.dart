// FR-007 (BP-UX-STATUS-CORRECTION-001, AC BP-UX-STATUS-CORRECTION-AC-001):
// a promised durable intent is restored after process death with text and
// semantic status, its age and its recovery action; only a server-committed
// intent presents as "Saved"; restoring many intents yields one announcement;
// hidden pending state is never silent; a committed record has no timed undo.
import 'dart:convert';

import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/intent_status/intent_status_catalogue.dart';
import 'package:brightpath/core/offline/intent_status/intent_status_copy.dart';
import 'package:brightpath/core/offline/intent_status/intent_status_record.dart';
import 'package:brightpath/core/offline/intent_status/intent_status_restore.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../helpers/fake_secure_storage.dart';
import '../../../helpers/isolated_sync_queue.dart';

const _t0 = 1767225600000; // 2026-01-01T00:00:00Z

SyncOperation _op(
  String id, {
  SyncStatus status = SyncStatus.pending,
  String table = 'security_rounds',
  SyncOperationType type = SyncOperationType.create,
  int timestamp = _t0,
  bool reconciliation = false,
  String userId = 'user-a',
  String tenantId = 'tenant-1',
  Map<String, dynamic>? data,
}) =>
    SyncOperation(
      id: id,
      type: type,
      table: table,
      entityId: 'entity-$id',
      data: data ?? {'id': 'entity-$id', 'checkpoint': 'Gate A'},
      tenantId: tenantId,
      userId: userId,
      status: status,
      timestamp: timestamp,
      indeterminateReconciliation: reconciliation,
    );

/// Simulates process death: the next boot is a brand-new manager that only
/// sees what the previous process persisted.
Future<SyncQueueManager> _relaunch(FakeSecureStorage storage) async {
  final queue = isolatedSyncQueue(storage: storage);
  await queue.init();
  return queue;
}

void main() {
  group('FR-007 restore after process death', () {
    test(
      'every persisted intent returns with text, age and recovery action',
      () async {
        final storage = FakeSecureStorage()
          ..seed(
            SyncQueuePersistence.storageKey,
            jsonEncode([
              _op('i-pending').toJson(),
              _op('i-sending', status: SyncStatus.syncing).toJson(),
              _op('i-failed', status: SyncStatus.failed).toJson(),
              _op('i-conflict', status: SyncStatus.conflicted).toJson(),
              _op('i-unknown', status: SyncStatus.indeterminate).toJson(),
              _op('i-saved', status: SyncStatus.committed).toJson(),
            ]),
          );
        final queue = await _relaunch(storage);
        final plan = planIntentStatusRestore(queue.all);
        final byId = {for (final r in plan.records) r.intentId: r};

        expect(plan.records, hasLength(6));
        expect(plan.hiddenPendingCount, 0);
        expect(byId['i-pending']!.statusKey, IntentStatusKey.pending);
        // An unleased claim at death is not known to be sent.
        expect(byId['i-sending']!.statusKey, IntentStatusKey.pending);
        expect(byId['i-failed']!.statusKey, IntentStatusKey.failed);
        expect(byId['i-conflict']!.statusKey, IntentStatusKey.conflicted);
        expect(byId['i-unknown']!.statusKey, IntentStatusKey.indeterminate);
        expect(byId['i-saved']!.statusKey, IntentStatusKey.committed);

        expect(
          statusText(byId['i-pending']!.statusKey),
          'Waiting to sync, on this device only',
        );
        expect(
          byId['i-failed']!.recoveryActionKey,
          IntentRecoveryActionKey.retrySameIntent,
        );
        expect(
          byId['i-unknown']!.recoveryActionKey,
          IntentRecoveryActionKey.reconcileOutcome,
        );
        expect(byId['i-pending']!.firstSeenAtMs, _t0);
        expect(byId['i-pending']!.ageSeconds(_t0 + 125000), 125);
        expect(ageText(125), 'Queued 2 minutes ago');
      },
    );

    test('only a server-committed intent presents as Saved', () {
      for (final status in SyncStatus.values) {
        final record = intentStatusRecordFor(
          _op('x', status: status),
          coldStart: true,
        );
        final saved = status == SyncStatus.committed;
        expect(record.presentsAsSaved, saved, reason: status.name);
        expect(statusText(record.statusKey) == 'Saved', saved);
      }
    });

    test('a burst of restored intents yields one summary announcement', () {
      final plan = planIntentStatusRestore([
        for (var i = 0; i < 40; i++) _op('i-$i'),
        _op('done', status: SyncStatus.committed),
      ]);
      expect(plan.announcement, '40 items not yet saved');
      expect(
        planIntentStatusRestore([_op('done', status: SyncStatus.committed)])
            .announcement,
        isNull,
      );
    });

    test('a live in-flight claim reads as sending, never as saved', () {
      final op = _op('s', status: SyncStatus.syncing);
      expect(restoredStatusKey(op, coldStart: false), IntentStatusKey.syncing);
      expect(restoredStatusKey(op, coldStart: true), IntentStatusKey.pending);
    });

    test('a reconciliation copy is indeterminate, not a fresh send', () {
      final record = intentStatusRecordFor(
        _op('r', reconciliation: true),
        coldStart: true,
      );
      expect(record.statusKey, IntentStatusKey.indeterminate);
      expect(
        recoveryText(record.recoveryActionKey),
        contains('Do not enter it again'),
      );
    });

    test('a revoked principal quarantines unsaved work but not committed', () {
      final plan = planIntentStatusRestore(
        [
          _op('p'),
          _op('c', status: SyncStatus.committed),
        ],
        principalRevoked: true,
      );
      final byId = {for (final r in plan.records) r.intentId: r};
      expect(byId['p']!.statusKey, IntentStatusKey.quarantined);
      expect(
        byId['p']!.recoveryActionKey,
        IntentRecoveryActionKey.contactSchoolQuarantined,
      );
      expect(byId['c']!.statusKey, IntentStatusKey.committed);
    });

    test('the record carries no payload, entity id or error text', () {
      final op = _op('i-1', data: {'id': 'e', 'notes': 'canary-secret'})
        ..lastError = 'canary-error';
      final record = intentStatusRecordFor(op, coldStart: true);
      final fields = [
        record.intentId,
        record.catalogueOperationId,
        record.statusKey.name,
        '${record.firstSeenAtMs}',
        record.recoveryActionKey.name,
      ].join('|');
      expect(fields, isNot(contains('canary')));
      expect(fields, isNot(contains('entity-i-1')));
      expect(recordSemanticsLabel(record, _t0), isNot(contains('canary')));
    });

    test('operation ids come from the committed route inventory', () {
      expect(
        catalogueOperationIdFor(_op('a')),
        'backend:POST /api/v1/sync/record/:table',
      );
      expect(
        catalogueOperationIdFor(
          _op('m', table: 'messages', data: {'content': 'x'}),
        ),
        'backend:POST /api/v1/messages',
      );
      expect(
        catalogueOperationIdFor(
          _op(
            'i',
            table: 'messages',
            data: {'offlineAction': 'createSecurityIncident'},
          ),
        ),
        'backend:POST /api/v1/security-ops/incidents',
      );
      expect(
        catalogueOperationIdFor(
          _op('k', table: 'messages', data: {'offlineAction': 'unknown'}),
        ),
        isNull,
      );
      expect(
        catalogueOperationIdFor(
          _op('c', table: 'clinic_visits', data: {'id': 'v'}),
        ),
        isNull, // feature 07 FR-009: no clinic visit is ever replayed
      );
    });

    test('an unmapped operation is still restored and shown', () {
      final plan = planIntentStatusRestore([_op('u', table: 'unknown_table')]);
      expect(plan.records.single.catalogueOperationId, isNull);
      expect(plan.records.single.statusKey, IntentStatusKey.pending);
      expect(plan.announcement, '1 item not yet saved');
    });

    test('age never goes negative when the clock moves backwards', () {
      final record = intentStatusRecordFor(_op('a'), coldStart: true);
      expect(record.ageSeconds(_t0 - 60000), 0);
    });

    test('timed undo is refused after commit', () {
      expect(undoAllowed(IntentUndoState.localDraft), isTrue);
      expect(undoAllowed(IntentUndoState.pendingIntent), isTrue);
      expect(undoAllowed(IntentUndoState.committed), isFalse);
    });

    // Mutates the process-wide session fence, so it runs last in this file.
    test('restore applies the owner fence like the sync badge', () async {
      final ops = [
        _op('mine'),
        _op('other-user', userId: 'user-b'),
        _op('other-tenant', tenantId: 'tenant-2'),
      ];
      markSyncSessionFenceHydrating();
      expect(ownerVisibleOperations(ops), isEmpty);
      final storage = FakeSecureStorage();
      await writeSyncSessionUserFence(storage, 'user-a');
      await writeSyncSessionTenantFence(storage, 'tenant-1');
      expect(ownerVisibleOperations(ops).map((o) => o.id), ['mine']);
    });
  });
}
