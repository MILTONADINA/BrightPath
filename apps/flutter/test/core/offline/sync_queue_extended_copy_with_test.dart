// test/core/offline/sync_queue_extended_copy_with_test.dart
//
// Tests for SyncOperation.copyWith semantics.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

import 'sync_queue_extended_helpers.dart';

void main() {
  group('SyncOperation.copyWith', () {
    test('copies with updated type', () {
      final op = makeOp(type: SyncOperationType.create);
      final copied = op.copyWith(type: SyncOperationType.update);
      expect(copied.type, SyncOperationType.update);
      expect(copied.id, op.id); // unchanged
    });

    test('copies with updated data', () {
      final op = makeOp(data: {'a': 1});
      final copied = op.copyWith(data: {'b': 2});
      expect(copied.data, {'b': 2});
    });

    test('copies with updated retries and status', () {
      final op = makeOp(retries: 0);
      final copied = op.copyWith(retries: 3, status: SyncStatus.failed);
      expect(copied.retries, 3);
      expect(copied.status, SyncStatus.failed);
    });

    test('copies with updated tenantId', () {
      final op = makeOp(tenantId: 'old-tenant');
      final copied = op.copyWith(tenantId: 'new-tenant');
      expect(copied.tenantId, 'new-tenant');
    });

    test('original is not mutated by copyWith', () {
      final op = makeOp(retries: 0, status: SyncStatus.pending);
      op.copyWith(retries: 5, status: SyncStatus.failed);
      // op is unchanged
      expect(op.retries, 0);
      expect(op.status, SyncStatus.pending);
    });
  });

  group('SyncOperation timestamp', () {
    test('auto-sets timestamp when not provided', () {
      final before = DateTime.now().millisecondsSinceEpoch;
      final op = makeOp();
      final after = DateTime.now().millisecondsSinceEpoch;
      expect(op.timestamp, greaterThanOrEqualTo(before));
      expect(op.timestamp, lessThanOrEqualTo(after));
    });

    test('uses provided timestamp when given', () {
      const ts = 1712000000000;
      final op = makeOp(timestamp: ts);
      expect(op.timestamp, ts);
    });
  });
}
