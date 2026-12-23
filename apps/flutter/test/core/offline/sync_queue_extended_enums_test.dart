// test/core/offline/sync_queue_extended_enums_test.dart
//
// Tests for SyncOperationType, SyncStatus and the ConflictState rule.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

void main() {
  group('SyncOperationType enum', () {
    test('has create, update, delete values', () {
      expect(
        SyncOperationType.values,
        containsAll([
          SyncOperationType.create,
          SyncOperationType.update,
          SyncOperationType.delete,
        ]),
      );
    });

    test('byName round-trips correctly', () {
      for (final v in SyncOperationType.values) {
        expect(SyncOperationType.values.byName(v.name), v);
      }
    });
  });

  group('SyncStatus enum', () {
    test('has pending, syncing, failed, conflicted values', () {
      expect(
        SyncStatus.values,
        containsAll([
          SyncStatus.pending,
          SyncStatus.syncing,
          SyncStatus.failed,
          SyncStatus.conflicted,
        ]),
      );
    });
  });

  group('ConflictState', () {
    const version = '2026-07-31T08:00:00.000Z';
    const choice = ConflictResolution(
      resolvedBy: 'teacher-1',
      resolvedAt: 1,
      serverVersion: version,
    );

    test('a held row authorises no overwrite', () {
      expect(ConflictState.held.resolution, isNull);
      expect(ConflictState.held.authorises(version), isFalse);
      expect(ConflictState.held.authorises(null), isFalse);
    });

    test('a choice authorises its exact server version and no other', () {
      const state = ConflictState(
        server: ServerVersion(updatedAt: version),
        resolution: choice,
      );
      expect(state.authorises(version), isTrue);
      expect(state.authorises('2026-07-31T09:00:00.000Z'), isFalse);
      expect(
        state
            .observed(
              const ServerVersion(updatedAt: '2026-07-31T09:00:00.000Z'),
            )
            .authorises(version),
        isFalse,
      );
    });
  });
}
