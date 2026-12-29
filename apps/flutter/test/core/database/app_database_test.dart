// test/core/database/app_database_test.dart
//
// Unit tests for AppDatabase configuration using NativeDatabase.memory().
// Verifies schemaVersion, migration strategy, and that the database opens
// and creates all tables successfully.

import 'dart:io';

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

    test('schemaVersion is 10', () {
      expect(db.schemaVersion, 10);
    });

    test('opens without throwing', () async {
      // Simply executing a count query exercises table creation via onCreate.
      final count = await db
          .customSelect('SELECT count(*) AS c FROM cached_students')
          .getSingle();
      expect(count.read<int>('c'), 0);
    });

    test('all nine tables exist after opening', () async {
      const tables = [
        'cached_students',
        'cached_classes',
        'cached_attendance_records',
        'cached_grades',
        'cached_timetable_slots',
        'cached_messages',
        'cached_clinic_visits',
        'sync_operations',
        'sync_queue_mutexes',
      ];

      for (final table in tables) {
        final result = await db.customSelect(
          "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
          variables: [Variable.withString(table)],
        ).getSingleOrNull();
        expect(result, isNotNull, reason: 'Table "$table" should exist');
      }
    });

    test('DAOs are accessible', () {
      expect(db.attendanceDao, isNotNull);
      expect(db.classesDao, isNotNull);
      expect(db.clinicVisitsDao, isNotNull);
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

    test('migrates a populated v1 database to current without losing rows',
        () async {
      await db.close();
      final directory =
          await Directory.systemTemp.createTemp('brightpath-drift-v1-');
      addTearDown(() => directory.delete(recursive: true));
      final file = File('${directory.path}/brightpath.sqlite');
      final migrated = AppDatabase(
        NativeDatabase(
          file,
          setup: (raw) {
            if (raw.userVersion != 0) return;
            raw.execute('''
              CREATE TABLE cached_students (
                id TEXT NOT NULL PRIMARY KEY,
                data TEXT NOT NULL,
                tenant_id TEXT NOT NULL,
                synced_at INTEGER,
                locally_modified INTEGER NOT NULL DEFAULT 0
              );
              CREATE TABLE cached_attendance_records (
                id TEXT NOT NULL PRIMARY KEY,
                data TEXT NOT NULL,
                tenant_id TEXT NOT NULL,
                synced_at INTEGER,
                locally_modified INTEGER NOT NULL DEFAULT 0
              );
              CREATE TABLE cached_grades (
                id TEXT NOT NULL PRIMARY KEY,
                data TEXT NOT NULL,
                tenant_id TEXT NOT NULL,
                synced_at INTEGER,
                locally_modified INTEGER NOT NULL DEFAULT 0
              );
              CREATE TABLE cached_timetable_slots (
                id TEXT NOT NULL PRIMARY KEY,
                data TEXT NOT NULL,
                tenant_id TEXT NOT NULL,
                synced_at INTEGER,
                locally_modified INTEGER NOT NULL DEFAULT 0
              );
              CREATE TABLE cached_messages (
                id TEXT NOT NULL PRIMARY KEY,
                data TEXT NOT NULL,
                tenant_id TEXT NOT NULL,
                synced_at INTEGER,
                locally_modified INTEGER NOT NULL DEFAULT 0
              );
              CREATE TABLE sync_operations (
                id TEXT NOT NULL PRIMARY KEY,
                entity_type TEXT NOT NULL,
                entity_id TEXT NOT NULL,
                operation TEXT NOT NULL,
                payload TEXT NOT NULL,
                created_at INTEGER NOT NULL DEFAULT (unixepoch()),
                retry_count INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'pending'
              );
              INSERT INTO cached_students
                (id, data, tenant_id) VALUES
                ('student-v1', '{"name":"Preserved Student"}', 'tenant-1');
              INSERT INTO cached_grades
                (id, data, tenant_id) VALUES
                ('grade-v1', '{"score":88}', 'tenant-1');
            ''');
            raw.userVersion = 1;
          },
        ),
      );
      db = migrated;

      final student = await migrated.studentsDao
          .getAllForTenant('tenant-1')
          .then((rows) => rows.single);
      final grade = await migrated.gradesDao
          .getAllForTenant('tenant-1')
          .then((rows) => rows.single);
      expect(student.id, 'student-v1');
      expect(student.classId, isNull);
      expect(grade.id, 'grade-v1');
      expect(grade.feedScope, isNull);
      final classTable = await migrated
          .customSelect(
            'SELECT name FROM sqlite_master '
            "WHERE type='table' AND name='cached_classes'",
          )
          .getSingleOrNull();
      expect(classTable, isNotNull);
      final queueMutexTable = await migrated
          .customSelect(
            'SELECT name FROM sqlite_master '
            "WHERE type='table' AND name='sync_queue_mutexes'",
          )
          .getSingleOrNull();
      expect(queueMutexTable, isNotNull);
    });
  });
}
