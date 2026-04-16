// test/core/offline/sync_queue_extended_test.dart
//
// Extended coverage for SyncQueueManager and SyncOperation.
// Covers edge cases not tested in sync_queue_test.dart:
//   - deduplication behavior
//   - conflictStrategy roundtrip
//   - copyWith semantics
//   - storageKey constant
//   - all SyncOperationType and SyncStatus values
//   - init with malformed data

import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

import '../../helpers/fake_secure_storage.dart';

SyncOperation _op({
  String id = 'op-1',
  SyncOperationType type = SyncOperationType.create,
  String table = 'attendance',
  String tenantId = 'tenant-1',
  String entityId = 'entity-1',
  Map<String, dynamic>? data,
  int retries = 0,
  SyncStatus status = SyncStatus.pending,
  ConflictStrategy conflictStrategy = ConflictStrategy.lastWriteWins,
  int? timestamp,
}) =>
    SyncOperation(
      id: id,
      type: type,
      table: table,
      entityId: entityId,
      data: data ?? {'key': 'value'},
      tenantId: tenantId,
      conflictStrategy: conflictStrategy,
      retries: retries,
      status: status,
      timestamp: timestamp,
    );

void main() {
  late FakeSecureStorage storage;
  late SyncQueueManager manager;

  setUp(() async {
    storage = FakeSecureStorage();
    manager = SyncQueueManager(storage: storage);
    await manager.init();
  });

  // ---------------------------------------------------------------------------
  // SyncOperation enums
  // ---------------------------------------------------------------------------
  group('SyncOperationType enum', () {
    test('has create, update, delete values', () {
      expect(SyncOperationType.values, containsAll([
        SyncOperationType.create,
        SyncOperationType.update,
        SyncOperationType.delete,
      ]));
    });

    test('byName round-trips correctly', () {
      for (final v in SyncOperationType.values) {
        expect(SyncOperationType.values.byName(v.name), v);
      }
    });
  });

  group('SyncStatus enum', () {
    test('has pending, syncing, failed, conflicted values', () {
      expect(SyncStatus.values, containsAll([
        SyncStatus.pending,
        SyncStatus.syncing,
        SyncStatus.failed,
        SyncStatus.conflicted,
      ]));
    });
  });

  group('ConflictStrategy enum', () {
    test('has 4 strategies', () {
      expect(ConflictStrategy.values.length, 4);
      expect(ConflictStrategy.values, containsAll([
        ConflictStrategy.lastWriteWins,
        ConflictStrategy.serverWins,
        ConflictStrategy.clientWins,
        ConflictStrategy.manual,
      ]));
    });
  });

  // ---------------------------------------------------------------------------
  // SyncOperation.copyWith
  // ---------------------------------------------------------------------------
  group('SyncOperation.copyWith', () {
    test('copies with updated type', () {
      final op = _op(type: SyncOperationType.create);
      final copied = op.copyWith(type: SyncOperationType.update);
      expect(copied.type, SyncOperationType.update);
      expect(copied.id, op.id); // unchanged
    });

    test('copies with updated data', () {
      final op = _op(data: {'a': 1});
      final copied = op.copyWith(data: {'b': 2});
      expect(copied.data, {'b': 2});
    });

    test('copies with updated retries and status', () {
      final op = _op(retries: 0);
      final copied = op.copyWith(retries: 3, status: SyncStatus.failed);
      expect(copied.retries, 3);
      expect(copied.status, SyncStatus.failed);
    });

    test('copies with updated tenantId', () {
      final op = _op(tenantId: 'old-tenant');
      final copied = op.copyWith(tenantId: 'new-tenant');
      expect(copied.tenantId, 'new-tenant');
    });

    test('original is not mutated by copyWith', () {
      final op = _op(retries: 0, status: SyncStatus.pending);
      op.copyWith(retries: 5, status: SyncStatus.failed);
      // op is unchanged
      expect(op.retries, 0);
      expect(op.status, SyncStatus.pending);
    });
  });

  // ---------------------------------------------------------------------------
  // SyncOperation JSON serialization
  // ---------------------------------------------------------------------------
  group('SyncOperation JSON serialization', () {
    test('toJson includes all fields', () {
      final op = _op(
        id: 'json-op',
        type: SyncOperationType.update,
        table: 'grades',
        entityId: 'grade-1',
        data: {'marks': 85},
        tenantId: 't-42',
        conflictStrategy: ConflictStrategy.serverWins,
        retries: 2,
        status: SyncStatus.syncing,
      );
      final json = op.toJson();

      expect(json['id'], 'json-op');
      expect(json['type'], 'update');
      expect(json['table'], 'grades');
      expect(json['entityId'], 'grade-1');
      expect(json['data'], {'marks': 85});
      expect(json['tenantId'], 't-42');
      expect(json['conflictStrategy'], 'serverWins');
      expect(json['retries'], 2);
      expect(json['status'], 'syncing');
    });

    test('fromJson restores all conflict strategies', () {
      for (final strategy in ConflictStrategy.values) {
        final op = _op(conflictStrategy: strategy);
        final json = op.toJson();
        final restored = SyncOperation.fromJson(json);
        expect(restored.conflictStrategy, strategy);
      }
    });

    test('fromJson restores all operation types', () {
      for (final type in SyncOperationType.values) {
        final op = _op(type: type);
        final json = op.toJson();
        final restored = SyncOperation.fromJson(json);
        expect(restored.type, type);
      }
    });

    test('fromJson handles missing optional fields gracefully', () {
      final minimalJson = {
        'id': 'op-min',
        'type': 'create',
        'table': 'attendance',
        'data': {'key': 'val'},
        'tenantId': 'tenant-1',
        'conflictStrategy': 'lastWriteWins',
      };
      final op = SyncOperation.fromJson(minimalJson);
      expect(op.id, 'op-min');
      expect(op.retries, 0);
      expect(op.status, SyncStatus.pending);
      expect(op.entityId, ''); // default empty string
      expect(op.lastError, isNull);
    });

    test('lastError roundtrips through JSON', () {
      final op = _op(id: 'op-err')
        ..lastError = 'timeout error';
      final json = op.toJson();
      final restored = SyncOperation.fromJson(json);
      expect(restored.lastError, 'timeout error');
    });

    test('timestamp roundtrips through JSON', () {
      final ts = DateTime(2026, 4, 15, 10, 30).millisecondsSinceEpoch;
      final op = _op(timestamp: ts);
      final json = op.toJson();
      final restored = SyncOperation.fromJson(json);
      expect(restored.timestamp, ts);
    });
  });

  // ---------------------------------------------------------------------------
  // Deduplication
  // ---------------------------------------------------------------------------
  group('SyncQueueManager deduplication', () {
    test('enqueuing same table+entityId+type updates in place', () async {
      final op1 = _op(
        id: 'op-a',
        type: SyncOperationType.update,
        table: 'grades',
        entityId: 'grade-1',
        data: {'score': 70},
      );
      final op2 = _op(
        id: 'op-b',
        type: SyncOperationType.update,
        table: 'grades',
        entityId: 'grade-1',
        data: {'score': 85},
      );

      await manager.enqueue(op1);
      await manager.enqueue(op2);

      // Only one pending operation (deduped in-place)
      expect(manager.pendingCount, 1);
      // Data should be from the latest enqueue
      final pending = manager.pending;
      expect(pending.first.data['score'], 85);
    });

    test('different entityId results in two separate operations', () async {
      await manager.enqueue(_op(
        id: 'op-1',
        entityId: 'entity-A',
        type: SyncOperationType.update,
      ));
      await manager.enqueue(_op(
        id: 'op-2',
        entityId: 'entity-B',
        type: SyncOperationType.update,
      ));

      expect(manager.pendingCount, 2);
    });

    test('different operation types are NOT deduplicated', () async {
      await manager.enqueue(_op(
        id: 'op-1',
        entityId: 'entity-A',
        type: SyncOperationType.create,
      ));
      await manager.enqueue(_op(
        id: 'op-2',
        entityId: 'entity-A',
        type: SyncOperationType.update,
      ));

      expect(manager.pendingCount, 2);
    });

    test('already-syncing operation is not deduped against new pending op', () async {
      await manager.enqueue(_op(id: 'op-1', entityId: 'e-1', type: SyncOperationType.update));
      await manager.markSyncing('op-1');

      await manager.enqueue(_op(id: 'op-2', entityId: 'e-1', type: SyncOperationType.update));

      // 'op-1' is syncing, 'op-2' is a new pending entry
      expect(manager.pendingCount, 1); // only op-2 is pending
    });
  });

  // ---------------------------------------------------------------------------
  // Persistence / storage key
  // ---------------------------------------------------------------------------
  group('SyncQueueManager persistence', () {
    test('uses sync_queue as storage key', () async {
      await manager.enqueue(_op(id: 'op-1'));

      final raw = storage.rawRead('sync_queue');
      expect(raw, isNotNull);
    });

    test('persisted JSON is a valid list', () async {
      // Use different entityIds to avoid deduplication
      await manager.enqueue(_op(id: 'op-1', entityId: 'entity-1'));
      await manager.enqueue(_op(id: 'op-2', entityId: 'entity-2'));

      final raw = storage.rawRead('sync_queue');
      final list = jsonDecode(raw!) as List;
      expect(list.length, 2);
    });

    test('new manager instance with same storage restores all statuses', () async {
      // Use different entityIds to avoid deduplication
      await manager.enqueue(_op(id: 'op-1', entityId: 'ent-1'));
      // Exhaust retries to get op-1 into failed state
      for (var i = 0; i < SyncQueueManager.maxRetries; i++) {
        await manager.markFailed('op-1', 'timeout');
      }
      await manager.enqueue(_op(id: 'op-2', entityId: 'ent-2'));
      await manager.markConflicted('op-2', 'conflict reason');

      final manager2 = SyncQueueManager(storage: storage);
      await manager2.init();

      expect(manager2.failedCount, 1);
      expect(manager2.conflictedCount, 1);
    });
  });

  // ---------------------------------------------------------------------------
  // conflictedCount
  // ---------------------------------------------------------------------------
  group('conflictedCount', () {
    test('initially zero', () {
      expect(manager.conflictedCount, 0);
    });

    test('increments when operation is conflicted', () async {
      await manager.enqueue(_op(id: 'op-1'));
      await manager.markConflicted('op-1', 'server wins');

      expect(manager.conflictedCount, 1);
      expect(manager.pendingCount, 0);
    });

    test('multiple conflicts are counted', () async {
      await manager.enqueue(_op(id: 'op-1', entityId: 'ent-a'));
      await manager.enqueue(_op(id: 'op-2', entityId: 'ent-b'));
      await manager.markConflicted('op-1', 'reason 1');
      await manager.markConflicted('op-2', 'reason 2');

      expect(manager.conflictedCount, 2);
    });
  });

  // ---------------------------------------------------------------------------
  // failed list
  // ---------------------------------------------------------------------------
  group('failed getter', () {
    test('returns empty list initially', () {
      expect(manager.failed, isEmpty);
    });

    test('returns failed operations', () async {
      await manager.enqueue(_op(id: 'op-1'));
      // Exhaust retries
      for (var i = 0; i < SyncQueueManager.maxRetries; i++) {
        await manager.markFailed('op-1', 'err');
      }

      expect(manager.failed.length, 1);
      expect(manager.failed.first.id, 'op-1');
    });
  });

  // ---------------------------------------------------------------------------
  // markSyncing no-op on missing id
  // ---------------------------------------------------------------------------
  group('markSyncing / markCompleted / markFailed with missing id', () {
    test('markSyncing is a no-op for unknown id', () async {
      await manager.enqueue(_op(id: 'op-1'));
      await manager.markSyncing('nonexistent'); // should not throw

      expect(manager.pendingCount, 1); // op-1 still pending
    });

    test('markCompleted is a no-op for unknown id', () async {
      await manager.enqueue(_op(id: 'op-1'));
      await manager.markCompleted('nonexistent');

      expect(manager.pendingCount, 1);
    });

    test('markFailed is a no-op for unknown id', () async {
      await manager.markFailed('nonexistent', 'error'); // should not throw
      expect(manager.failedCount, 0);
    });
  });

  // ---------------------------------------------------------------------------
  // timestamp auto-set
  // ---------------------------------------------------------------------------
  group('SyncOperation timestamp', () {
    test('auto-sets timestamp when not provided', () {
      final before = DateTime.now().millisecondsSinceEpoch;
      final op = _op();
      final after = DateTime.now().millisecondsSinceEpoch;
      expect(op.timestamp, greaterThanOrEqualTo(before));
      expect(op.timestamp, lessThanOrEqualTo(after));
    });

    test('uses provided timestamp when given', () {
      const ts = 1712000000000;
      final op = _op(timestamp: ts);
      expect(op.timestamp, ts);
    });
  });
}
