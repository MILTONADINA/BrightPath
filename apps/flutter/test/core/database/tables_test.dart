// test/core/database/tables_test.dart
//
// Unit tests for Drift table definitions in tables.dart.
// These verify the structural contract (column names, types, defaults)
// by constructing Companion objects and checking their values — no SQLite
// engine needed so NativeDatabase is not used.

import 'package:drift/drift.dart' show Value;
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/database/app_database.dart';

void main() {
  // ---------------------------------------------------------------------------
  // CachedStudents
  // ---------------------------------------------------------------------------
  group('CachedStudents companion', () {
    test('can be constructed with required fields', () {
      const companion = CachedStudentsCompanion(
        id: Value('student-1'),
        data: Value('{"name":"Alice"}'),
        tenantId: Value('tenant-abc'),
      );
      expect(companion.id.value, 'student-1');
      expect(companion.tenantId.value, 'tenant-abc');
    });

    test('locallyModified defaults to absent in companion', () {
      const companion = CachedStudentsCompanion(
        id: Value('s1'),
        data: Value('{}'),
        tenantId: Value('t1'),
      );
      // When absent the Drift table uses withDefault(Constant(false))
      expect(companion.locallyModified, const Value<bool>.absent());
    });

    test('syncedAt can be explicitly null', () {
      const companion = CachedStudentsCompanion(
        id: Value('s2'),
        data: Value('{}'),
        tenantId: Value('t1'),
        syncedAt: Value(null),
      );
      expect(companion.syncedAt, const Value(null));
    });
  });

  // ---------------------------------------------------------------------------
  // CachedClasses
  // ---------------------------------------------------------------------------
  group('CachedClasses companion', () {
    test('can be constructed with tenant-scoped required fields', () {
      const companion = CachedClassesCompanion(
        id: Value('class-1'),
        data: Value('{"name":"Grade 5"}'),
        tenantId: Value('tenant-1'),
      );
      expect(companion.id.value, 'class-1');
      expect(companion.tenantId.value, 'tenant-1');
    });
  });

  // ---------------------------------------------------------------------------
  // CachedAttendanceRecords
  // ---------------------------------------------------------------------------
  group('CachedAttendanceRecords companion', () {
    test('can be constructed with required fields', () {
      const companion = CachedAttendanceRecordsCompanion(
        id: Value('att-1'),
        data: Value('{"status":"present"}'),
        tenantId: Value('tenant-xyz'),
      );
      expect(companion.id.value, 'att-1');
      expect(companion.data.value, '{"status":"present"}');
    });

    test('locally modified can be set to true', () {
      const companion = CachedAttendanceRecordsCompanion(
        id: Value('att-2'),
        data: Value('{}'),
        tenantId: Value('t1'),
        locallyModified: Value(true),
      );
      expect(companion.locallyModified.value, isTrue);
    });
  });

  // ---------------------------------------------------------------------------
  // CachedGrades
  // ---------------------------------------------------------------------------
  group('CachedGrades companion', () {
    test('can be constructed with required fields', () {
      const companion = CachedGradesCompanion(
        id: Value('grade-1'),
        data: Value('{"score":85}'),
        tenantId: Value('tenant-1'),
      );
      expect(companion.id.value, 'grade-1');
    });
  });

  // ---------------------------------------------------------------------------
  // CachedTimetableSlots
  // ---------------------------------------------------------------------------
  group('CachedTimetableSlots companion', () {
    test('can be constructed with required fields', () {
      const companion = CachedTimetableSlotsCompanion(
        id: Value('slot-1'),
        data: Value('{"day":"Monday"}'),
        tenantId: Value('tenant-1'),
      );
      expect(companion.id.value, 'slot-1');
      expect(companion.data.value, '{"day":"Monday"}');
    });
  });

  // ---------------------------------------------------------------------------
  // CachedMessages
  // ---------------------------------------------------------------------------
  group('CachedMessages companion', () {
    test('can be constructed with required fields', () {
      const companion = CachedMessagesCompanion(
        id: Value('msg-1'),
        data: Value('{"body":"Hello"}'),
        tenantId: Value('tenant-1'),
      );
      expect(companion.id.value, 'msg-1');
    });

    test('locallyModified and syncedAt can both be set', () {
      final now = DateTime.now();
      final companion = CachedMessagesCompanion(
        id: const Value('msg-2'),
        data: const Value('{}'),
        tenantId: const Value('t1'),
        locallyModified: const Value(false),
        syncedAt: Value(now),
      );
      expect(companion.syncedAt.value, now);
      expect(companion.locallyModified.value, isFalse);
    });
  });

  // ---------------------------------------------------------------------------
  // SyncOperations
  // ---------------------------------------------------------------------------
  group('SyncOperations companion', () {
    test('can be constructed with required fields', () {
      const companion = SyncOperationsCompanion(
        id: Value('op-1'),
        entityType: Value('attendance'),
        entityId: Value('entity-1'),
        operation: Value('create'),
        payload: Value('{"key":"value"}'),
      );
      expect(companion.id.value, 'op-1');
      expect(companion.entityType.value, 'attendance');
      expect(companion.operation.value, 'create');
    });

    test('retryCount defaults to absent (table default 0)', () {
      const companion = SyncOperationsCompanion(
        id: Value('op-2'),
        entityType: Value('grade'),
        entityId: Value('e-1'),
        operation: Value('update'),
        payload: Value('{}'),
      );
      expect(companion.retryCount, const Value<int>.absent());
    });

    test('status can be explicitly set', () {
      const companion = SyncOperationsCompanion(
        id: Value('op-3'),
        entityType: Value('grade'),
        entityId: Value('e-1'),
        operation: Value('delete'),
        payload: Value('{}'),
        status: Value('failed'),
      );
      expect(companion.status.value, 'failed');
    });
  });
}
