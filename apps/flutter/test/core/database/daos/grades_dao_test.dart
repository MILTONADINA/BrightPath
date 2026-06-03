// test/core/database/daos/grades_dao_test.dart
//
// Integration tests for GradesDao using an in-memory SQLite database.

import 'dart:convert';
import 'package:drift/drift.dart' hide isNull, isNotNull;
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/database/app_database.dart';

AppDatabase _openDb() => AppDatabase(NativeDatabase.memory());

CachedGradesCompanion _gradeRecord({
  required String id,
  String tenantId = 'tenant-1',
  Map<String, dynamic>? data,
  bool locallyModified = false,
}) =>
    CachedGradesCompanion(
      id: Value(id),
      data: Value(jsonEncode(data ?? {'score': 80})),
      tenantId: Value(tenantId),
      locallyModified: Value(locallyModified),
    );

void main() {
  late AppDatabase db;

  setUp(() {
    db = _openDb();
  });

  tearDown(() async {
    await db.close();
  });

  group('GradesDao', () {
    test('getAllForTenant returns empty list initially', () async {
      final result = await db.gradesDao.getAllForTenant('tenant-1');
      expect(result, isEmpty);
    });

    test('upsertFromApi inserts records', () async {
      await db.gradesDao.upsertFromApi([
        _gradeRecord(id: 'g1'),
        _gradeRecord(id: 'g2'),
      ]);

      final result = await db.gradesDao.getAllForTenant('tenant-1');
      expect(result.length, 2);
    });

    test('getAllForTenant filters by tenantId', () async {
      await db.gradesDao.upsertFromApi([
        _gradeRecord(id: 'g1', tenantId: 'tenant-1'),
        _gradeRecord(id: 'g2', tenantId: 'tenant-2'),
      ]);

      final result = await db.gradesDao.getAllForTenant('tenant-1');
      expect(result.length, 1);
      expect(result.first.id, 'g1');
    });

    test('getAllForTenant returns records ordered by id', () async {
      await db.gradesDao.upsertFromApi([
        _gradeRecord(id: 'g3'),
        _gradeRecord(id: 'g1'),
        _gradeRecord(id: 'g2'),
      ]);

      final result = await db.gradesDao.getAllForTenant('tenant-1');
      expect(result.map((r) => r.id).toList(), ['g1', 'g2', 'g3']);
    });

    test('upsertFromApi replaces existing record', () async {
      await db.gradesDao.upsertFromApi([
        _gradeRecord(id: 'g1', data: {'score': 70}),
      ]);
      await db.gradesDao.upsertFromApi([
        _gradeRecord(id: 'g1', data: {'score': 90}),
      ]);

      final result = await db.gradesDao.getAllForTenant('tenant-1');
      expect(result.length, 1);
      final decoded = jsonDecode(result.first.data) as Map<String, dynamic>;
      expect(decoded['score'], 90);
    });

    test('getLocallyModified returns only dirty records', () async {
      await db.gradesDao.upsertFromApi([
        _gradeRecord(id: 'g1', locallyModified: false),
        _gradeRecord(id: 'g2', locallyModified: true),
      ]);

      final dirty = await db.gradesDao.getLocallyModified();
      expect(dirty.length, 1);
      expect(dirty.first.id, 'g2');
    });

    test('markLocallyModified sets dirty flag', () async {
      await db.gradesDao.upsertFromApi([_gradeRecord(id: 'g1')]);
      await db.gradesDao.markLocallyModified('g1');

      final dirty = await db.gradesDao.getLocallyModified();
      expect(dirty.length, 1);
      expect(dirty.first.syncedAt, isNull);
    });

    test('markAsSynced clears dirty flag and records timestamp', () async {
      await db.gradesDao.upsertFromApi([
        _gradeRecord(id: 'g1', locallyModified: true),
        _gradeRecord(id: 'g2', locallyModified: true),
      ]);

      await db.gradesDao.markAsSynced(['g1', 'g2']);

      final rows = await db.gradesDao.getAllForTenant('tenant-1');
      for (final row in rows) {
        expect(row.locallyModified, isFalse);
        expect(row.syncedAt, isNotNull);
      }
    });

    test('deleteById removes the record', () async {
      await db.gradesDao.upsertFromApi([
        _gradeRecord(id: 'g1'),
        _gradeRecord(id: 'g2'),
      ]);

      final deleted = await db.gradesDao.deleteById('g1');
      expect(deleted, 1);

      final remaining = await db.gradesDao.getAllForTenant('tenant-1');
      expect(remaining.length, 1);
      expect(remaining.first.id, 'g2');
    });

    test('getByStudentId filters by studentId field in JSON', () async {
      await db.gradesDao.upsertFromApi([
        _gradeRecord(id: 'g1', data: {'studentId': 'stu-1', 'score': 80}),
        _gradeRecord(id: 'g2', data: {'studentId': 'stu-2', 'score': 90}),
        _gradeRecord(id: 'g3', data: {'student_id': 'stu-1', 'score': 75}),
      ]);

      final stu1Grades = await db.gradesDao.getByStudentId('tenant-1', 'stu-1');
      expect(stu1Grades.length, 2);
      expect(stu1Grades.map((g) => g.id).toSet(), {'g1', 'g3'});
    });

    test('getByStudentId returns empty list for unknown student', () async {
      await db.gradesDao.upsertFromApi([
        _gradeRecord(id: 'g1', data: {'studentId': 'stu-1'}),
      ]);

      final result = await db.gradesDao.getByStudentId('tenant-1', 'stu-999');
      expect(result, isEmpty);
    });

    test('watchAllForTenant emits updates', () async {
      final stream = db.gradesDao.watchAllForTenant('tenant-1');

      final initial = await stream.first;
      expect(initial, isEmpty);

      await db.gradesDao.upsertFromApi([_gradeRecord(id: 'g1')]);
      final updated = await stream.first;
      expect(updated.length, 1);
    });
  });
}
