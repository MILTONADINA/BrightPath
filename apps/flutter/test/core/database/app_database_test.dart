// test/core/database/app_database_test.dart
//
// Unit tests for AppDatabase configuration using NativeDatabase.memory().
// Verifies schemaVersion, migration strategy, and that the database opens
// and creates all tables successfully.

// Hide drift's isNull/isNotNull which conflict with matcher's matchers.
import 'package:drift/drift.dart' hide isNull, isNotNull;
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/database/app_database.dart';

AppDatabase _openInMemory() => AppDatabase(NativeDatabase.memory());

void main() {
  group('AppDatabase', () {
    late AppDatabase db;

    setUp(() {
      db = _openInMemory();
    });

    tearDown(() async {
      await db.close();
    });

    test('schemaVersion is 1', () {
      expect(db.schemaVersion, 1);
    });

    test('opens without throwing', () async {
      // Simply executing a count query exercises table creation via onCreate.
      final count = await db.customSelect('SELECT count(*) AS c FROM cached_students').getSingle();
      expect(count.read<int>('c'), 0);
    });

    test('all six tables exist after opening', () async {
      const tables = [
        'cached_students',
        'cached_attendance_records',
        'cached_grades',
        'cached_timetable_slots',
        'cached_messages',
        'sync_operations',
      ];

      for (final table in tables) {
        final result = await db
            .customSelect("SELECT name FROM sqlite_master WHERE type='table' AND name=?",
                variables: [Variable.withString(table)],)
            .getSingleOrNull();
        expect(result, isNotNull, reason: 'Table "$table" should exist');
      }
    });

    test('DAOs are accessible', () {
      expect(db.attendanceDao, isNotNull);
      expect(db.gradesDao, isNotNull);
      expect(db.messagesDao, isNotNull);
      expect(db.studentsDao, isNotNull);
      expect(db.timetableDao, isNotNull);
    });

    test('insert and retrieve from cached_students', () async {
      await db.into(db.cachedStudents).insert(
            const CachedStudentsCompanion(
              id: Value('s1'),
              data: Value('{"name":"Alice"}'),
              tenantId: Value('tenant-1'),
            ),
          );

      final rows = await db.select(db.cachedStudents).get();
      expect(rows.length, 1);
      expect(rows.first.id, 's1');
      expect(rows.first.tenantId, 'tenant-1');
      expect(rows.first.locallyModified, isFalse);
      expect(rows.first.syncedAt, isNull);
    });

    test('insert and retrieve from sync_operations', () async {
      await db.into(db.syncOperations).insert(
            const SyncOperationsCompanion(
              id: Value('op-1'),
              entityType: Value('attendance'),
              entityId: Value('entity-1'),
              operation: Value('create'),
              payload: Value('{"key":"val"}'),
            ),
          );

      final rows = await db.select(db.syncOperations).get();
      expect(rows.length, 1);
      expect(rows.first.id, 'op-1');
      expect(rows.first.retryCount, 0);
      expect(rows.first.status, 'pending');
    });
  });
}
