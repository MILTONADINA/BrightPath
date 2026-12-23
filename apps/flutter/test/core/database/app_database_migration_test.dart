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

  test('upgrade creates every later table and reports schemaVersion 10',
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
    expect(db.schemaVersion, 10);
    // Drift stamps the migrated file with the current schema version.
    expect(version.read<int>('user_version'), 10);
  });

  /// Schema 9 is the current file without the schema-10 table, so build it with
  /// the current code, drop that table and stamp 9.
  Future<void> writeSchema9File() async {
    final db = AppDatabase(NativeDatabase(dbFile));
    await db.customStatement(
      'INSERT INTO offline_intents (intent_id, principal_id, tenant_id, '
      'school_id, operation_id, record_id, sealed_request, dependencies, '
      'idempotency_key, semantic_digest, sequence, state, created_at, '
      "updated_at) VALUES ('i1', 'p', 't', 's', 'op', 'r', 'sealed', '[]', "
      "'key', 'digest', 0, 'queued', 0, 0)",
    );
    await db.customStatement(
      'INSERT INTO offline_operation_records (intent_id, owner_principal, '
      'tenant_id, organization_id, catalogue_operation_id, entity_id, state, '
      'payload_fields, capture_generation, created_at, updated_at) '
      "VALUES ('o1', 'p', 't', 's', 'attendance.commit', 'e', 'queued', '{}', "
      "'g1', 0, 0)",
    );
    await db.customStatement(
      'INSERT INTO sync_pull_checkpoints (partition_key, principal_id, '
      'tenant_id, school_id, dataset_id, schema_version, cursor, updated_at) '
      "VALUES ('k', 'p', 't', 's', 'd', 1, 'c1.sig', 0)",
    );
    await db.customStatement('DROP TABLE IF EXISTS pulled_rows');
    await db.customStatement('DROP TABLE IF EXISTS pulled_copy_states');
    await db.customStatement('PRAGMA user_version = 9');
    await db.close();
  }

  test(
    'v9 upgrade adds pulled_rows and keeps intents, operation records and '
    'checkpoints',
    () async {
      await writeSchema9File();
      final db = AppDatabase(NativeDatabase(dbFile));
      addTearDown(db.close);

      Future<List<String>> column(String sql) async => [
            for (final row in await db.customSelect(sql).get())
              row.read<String>('v'),
          ];
      expect(
        await column('SELECT intent_id AS v FROM offline_intents'),
        ['i1'],
      );
      expect(
        await column('SELECT intent_id AS v FROM offline_operation_records'),
        ['o1'],
      );
      expect(
        await column('SELECT cursor AS v FROM sync_pull_checkpoints'),
        ['c1.sig'],
      );
      expect(await db.select(db.pulledRows).get(), isEmpty);
      expect(await db.select(db.pulledCopyStates).get(), isEmpty);
      final version = await db.customSelect('PRAGMA user_version').getSingle();
      expect(version.read<int>('user_version'), 10);
    },
  );

  /// Build the shape an installed schema-8 app has: the operation-record table
  /// before ADR-012 F7 added its capture generation and the quarantine state.
  NativeDatabase v8Executor() => NativeDatabase(
        dbFile,
        setup: (raw) {
          if (raw.userVersion != 0) return;
          raw.execute('''
            CREATE TABLE offline_operation_records (
              intent_id TEXT NOT NULL PRIMARY KEY,
              owner_principal TEXT NOT NULL,
              tenant_id TEXT NOT NULL,
              organization_id TEXT NOT NULL,
              catalogue_operation_id TEXT NOT NULL,
              entity_id TEXT NOT NULL,
              state TEXT NOT NULL CHECK (state IN
                ('queued', 'syncing', 'conflict', 'indeterminate', 'attention')),
              payload_fields TEXT NOT NULL,
              attempt_count INTEGER NOT NULL DEFAULT 0,
              enqueue_sequence INTEGER NULL,
              superseded INTEGER NOT NULL DEFAULT 0,
              indeterminate_reconciliation INTEGER NOT NULL DEFAULT 0,
              acknowledged INTEGER NOT NULL DEFAULT 0,
              conflict_strategy TEXT NOT NULL DEFAULT 'lastWriteWins',
              last_error TEXT NULL,
              last_attempt_at INTEGER NULL,
              connectivity_retry_not_before_at INTEGER NULL,
              retry_not_before_at INTEGER NULL,
              rate_limit_bucket TEXT NULL,
              rate_limit_observed_at INTEGER NULL,
              lease_acquired_at INTEGER NULL,
              created_at INTEGER NOT NULL,
              updated_at INTEGER NOT NULL
            );
            INSERT INTO offline_operation_records (
              intent_id, owner_principal, tenant_id, organization_id,
              catalogue_operation_id, entity_id, state, payload_fields,
              created_at, updated_at
            ) VALUES (
              'legacy-intent', 'teacher-a', 'tenant-a', 'org-a',
              'attendance.commit', 'entity-1', 'queued', '{}', 0, 0
            );
          ''');
          raw.userVersion = 8;
        },
      );

  test('v8 upgrade adds the capture generation and keeps queued rows',
      () async {
    final db = AppDatabase(v8Executor());
    addTearDown(db.close);
    final version = await db.customSelect('PRAGMA user_version').getSingle();

    // ADR-012 F7: the row retains its identity and owner, and the generation it
    // cannot prove is empty — the drain quarantines it rather than sending it.
    final row = await db
        .customSelect(
          'SELECT intent_id, owner_principal, state, capture_generation '
          'FROM offline_operation_records',
        )
        .getSingle();
    expect(row.read<String>('intent_id'), 'legacy-intent');
    expect(row.read<String>('owner_principal'), 'teacher-a');
    expect(row.read<String>('state'), 'queued');
    expect(row.read<String>('capture_generation'), '');

    // The widened state check accepts the quarantine a stale generation takes.
    await db.customUpdate(
      "UPDATE offline_operation_records SET state = 'quarantine'",
    );
    final quarantined = await db
        .customSelect(
          'SELECT state FROM offline_operation_records',
        )
        .getSingle();
    expect(quarantined.read<String>('state'), 'quarantine');
    expect(version.read<int>('user_version'), 10);
  });
}
