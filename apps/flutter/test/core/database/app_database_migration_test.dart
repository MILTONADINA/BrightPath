// A v1 -> current upgrade test.
//
// The existing app_database_test.dart only exercises `onCreate` (a FRESH
// install), which creates every table and column outright — so it passes even
// when `onUpgrade` is completely broken. Confirmed by mutation: gutting
// `m.createTable(cachedClasses)` from onUpgrade left all 91 of those tests
// green. That is the dangerous half: onUpgrade is the path every EXISTING
// installation takes, and a mistake there does not fail a build, it bricks the
// local database of users who already have the app.
//
// v1 had cached_students / cached_grades WITHOUT the class_id / feed_scope
// discriminators, and no cached_classes table at all. This test builds that
// shape by hand, stamps user_version = 1, then opens AppDatabase over the same
// file so the real MigrationStrategy runs.
import 'dart:io';

import 'package:brightpath/core/database/app_database.dart';
// drift and matcher both export isNull/isNotNull; hide drift's so the test
// matchers resolve unambiguously.
import 'package:drift/drift.dart' hide isNull, isNotNull;
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  late Directory dir;
  late File dbFile;

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('bp_migration_test');
    dbFile = File('${dir.path}/brightpath.sqlite');
  });

  tearDown(() async {
    if (await dir.exists()) await dir.delete(recursive: true);
  });

  /// Build the real v1 shape before Drift compares `user_version` and runs the
  /// production migration. This avoids depending directly on transitive sqlite3.
  NativeDatabase v1Executor() => NativeDatabase(
        dbFile,
        setup: (raw) {
          if (raw.userVersion != 0) return;
          raw.execute('''
            CREATE TABLE cached_students (
              id TEXT NOT NULL PRIMARY KEY,
              data TEXT NOT NULL,
              tenant_id TEXT NOT NULL,
              synced_at INTEGER NULL,
              locally_modified INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE cached_grades (
              id TEXT NOT NULL PRIMARY KEY,
              data TEXT NOT NULL,
              tenant_id TEXT NOT NULL,
              synced_at INTEGER NULL,
              locally_modified INTEGER NOT NULL DEFAULT 0
            );
            INSERT INTO cached_students (id, data, tenant_id)
              VALUES ('s1', '{"id":"s1"}', 't1');
            INSERT INTO cached_grades (id, data, tenant_id)
              VALUES ('g1', '{"id":"g1"}', 't1');
          ''');
          raw.userVersion = 1;
        },
      );

  test('v1 upgrade adds cached_classes without destroying v1 rows', () async {
    final db = AppDatabase(v1Executor());
    addTearDown(db.close);
    // Any query forces the migration to run.
    await db.customSelect('SELECT 1').get();

    final table = await db
        .customSelect(
          "SELECT name FROM sqlite_master WHERE type='table' AND name='cached_classes'",
        )
        .getSingleOrNull();
    expect(table, isNotNull, reason: 'onUpgrade must create cached_classes');

    // The pre-existing rows are what an upgrading user would lose to a
    // destructive migration.
    final students =
        await db.customSelect('SELECT id FROM cached_students').get();
    expect(students.map((r) => r.read<String>('id')), ['s1']);
    final grades = await db.customSelect('SELECT id FROM cached_grades').get();
    expect(grades.map((r) => r.read<String>('id')), ['g1']);
  });

  test('v1 upgrade adds the nullable discriminator columns', () async {
    final db = AppDatabase(v1Executor());
    addTearDown(db.close);
    await db.customSelect('SELECT 1').get();

    // Nullability matters: a NOT NULL addColumn against existing rows fails the
    // migration outright, so the columns must be nullable to be addable at all.
    final studentRow = await db.customSelect(
      'SELECT class_id FROM cached_students WHERE id = ?',
      variables: [Variable.withString('s1')],
    ).getSingle();
    expect(studentRow.read<String?>('class_id'), isNull);

    final gradeRow = await db.customSelect(
      'SELECT feed_scope FROM cached_grades WHERE id = ?',
      variables: [Variable.withString('g1')],
    ).getSingle();
    expect(gradeRow.read<String?>('feed_scope'), isNull);
  });

  test('upgrade creates every later table and reports schemaVersion 8',
      () async {
    final db = AppDatabase(v1Executor());
    addTearDown(db.close);
    final version = await db.customSelect('PRAGMA user_version').getSingle();

    final clinicTable = await db
        .customSelect(
          "SELECT name FROM sqlite_master WHERE type='table' "
          "AND name='cached_clinic_visits'",
        )
        .getSingleOrNull();
    expect(clinicTable, isNotNull);

    final syncMutexTable = await db
        .customSelect(
          "SELECT name FROM sqlite_master WHERE type='table' "
          "AND name='sync_queue_mutexes'",
        )
        .getSingleOrNull();
    expect(syncMutexTable, isNotNull);

    // Feature 27 FR-005 (schema 5): allowlisted offline operation records.
    final recordsTable = await db
        .customSelect(
          "SELECT name FROM sqlite_master WHERE type='table' "
          "AND name='offline_operation_records'",
        )
        .getSingleOrNull();
    expect(recordsTable, isNotNull);

    // Schema 7 (conduct drafts) and schema 8 (feature 57 typed intents).
    for (final table in ['conduct_drafts', 'offline_intents']) {
      final row = await db.customSelect(
        "SELECT name FROM sqlite_master WHERE type='table' AND name = ?",
        variables: [Variable.withString(table)],
      ).getSingleOrNull();
      expect(row, isNotNull, reason: table);
    }
    expect(db.schemaVersion, 8);
    // Drift stamps the migrated file with the current schema version.
    expect(version.read<int>('user_version'), 8);
  });
}
