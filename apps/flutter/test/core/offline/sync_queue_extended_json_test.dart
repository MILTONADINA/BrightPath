// test/core/offline/sync_queue_extended_json_test.dart
//
// Tests for SyncOperation JSON serialization.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

import 'sync_queue_extended_helpers.dart';

void main() {
  group('SyncOperation JSON serialization', () {
    test('toJson includes all fields', () {
      final op = makeOp(
        id: 'json-op',
        type: SyncOperationType.update,
        table: 'grades',
        entityId: 'grade-1',
        data: {'marks': 85},
        tenantId: 't-42',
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
      expect(json['conflictStrategy'], 'held');
      expect(json['retries'], 2);
      expect(json['status'], 'syncing');
    });

    test('fromJson restores an observed version and a recorded choice', () {
      final op = makeOp(
        conflict: const ConflictState(
          server: ServerVersion(
            updatedAt: '2026-07-31T08:00:00.000Z',
            record: {'marks': 70},
          ),
          resolution: ConflictResolution(
            resolvedBy: 'teacher-1',
            resolvedAt: 42,
            serverVersion: '2026-07-31T08:00:00.000Z',
            authored: {'_version': 3},
          ),
        ),
      );

      final restored = SyncOperation.fromJson(op.toJson()).conflict;

      expect(restored.server!.updatedAt, '2026-07-31T08:00:00.000Z');
      expect(restored.server!.record, {'marks': 70});
      expect(restored.resolution!.resolvedBy, 'teacher-1');
      expect(restored.resolution!.resolvedAt, 42);
      expect(restored.resolution!.authored, {'_version': 3});
      expect(restored.authorises('2026-07-31T08:00:00.000Z'), isTrue);
    });

    test('fromJson restores all operation types', () {
      for (final type in SyncOperationType.values) {
        final op = makeOp(type: type);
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
      expect(op.toJson()['conflictStrategy'], 'held');
      expect(op.entityId, ''); // default empty string
      expect(op.lastError, isNull);
    });

    test('lastError roundtrips through JSON', () {
      final op = makeOp(id: 'op-err')..lastError = 'timeout error';
      final json = op.toJson();
      final restored = SyncOperation.fromJson(json);
      expect(restored.lastError, 'timeout error');
    });

    test('timestamp roundtrips through JSON', () {
      final ts = DateTime(2026, 4, 15, 10, 30).millisecondsSinceEpoch;
      final op = makeOp(timestamp: ts);
      final json = op.toJson();
      final restored = SyncOperation.fromJson(json);
      expect(restored.timestamp, ts);
    });
  });
}
