// test/core/offline/sync_queue_extended_enums_test.dart
//
// Tests for SyncOperationType, SyncStatus, and ConflictStrategy enums.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

void main() {
  group('SyncOperationType enum', () {
    test('has create, update, delete values', () {
      expect(SyncOperationType.values, containsAll([
        SyncOperationType.create,
        SyncOperationType.update,
        SyncOperationType.delete,
      ]),);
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
      ]),);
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
      ]),);
    });
  });
}
