// A v1 -> v2 upgrade test.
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
import 'package:sqlite3/sqlite3.dart' as sqlite;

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

  /// Build the v1 schema by hand and seed one row per migrated table.
  void seedV1() {
    final db = sqlite.sqlite3.open(dbFile.path);
    db.execute('''
      CREATE TABLE cached_students (
        id TEXT NOT NULL,
        data TEXT NOT NULL,
        tenant_id TEXT NOT NULL,
        synced_at INTEGER NULL,
        PRIMARY KEY (tenant_id, id)
      );
    ''');
    db.execute('''
      CREATE TABLE cached_grades (
        id TEXT NOT NULL,
        data TEXT NOT NULL,
        tenant_id TEXT NOT NULL,
        synced_at INTEGER NULL,
        locally_modified INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (tenant_id, id)
      );
    ''');
    db.execute(
      "INSERT INTO cached_students (id, data, tenant_id) "
      "VALUES ('s1', '{\"id\":\"s1\"}', 't1');",
    );
    db.execute(
      "INSERT INTO cached_grades (id, data, tenant_id) "
      "VALUES ('g1', '{\"id\":\"g1\"}', 't1');",
    );
    db.userVersion = 1;
    db.dispose();
  }

  test('v1 -> v2 adds cached_classes without destroying v1 rows', () async {
    seedV1();

    final db = AppDatabase(NativeDatabase(dbFile));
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

  test('v1 -> v2 adds the nullable discriminator columns', () async {
    seedV1();

    final db = AppDatabase(NativeDatabase(dbFile));
    addTearDown(db.close);
    await db.customSelect('SELECT 1').get();

    // Nullability matters: a NOT NULL addColumn against existing rows fails the
    // migration outright, so the columns must be nullable to be addable at all.
    final studentRow = await db
        .customSelect('SELECT class_id FROM cached_students WHERE id = ?',
            variables: [Variable.withString('s1')])
        .getSingle();
    expect(studentRow.read<String?>('class_id'), isNull);

    final gradeRow = await db
        .customSelect('SELECT feed_scope FROM cached_grades WHERE id = ?',
            variables: [Variable.withString('g1')])
        .getSingle();
    expect(gradeRow.read<String?>('feed_scope'), isNull);
  });

  test('the migrated database reports schemaVersion 2', () async {
    seedV1();

    final db = AppDatabase(NativeDatabase(dbFile));
    addTearDown(db.close);
    await db.customSelect('SELECT 1').get();

    final raw = sqlite.sqlite3.open(dbFile.path);
    addTearDown(raw.dispose);
    expect(db.schemaVersion, 2);
  });
}
