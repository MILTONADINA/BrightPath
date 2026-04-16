// test/core/database/daos/students_dao_test.dart
//
// Integration tests for StudentsDao using an in-memory SQLite database.

import 'dart:convert';
import 'package:drift/drift.dart' hide isNull, isNotNull;
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/database/app_database.dart';

AppDatabase _openDb() => AppDatabase(NativeDatabase.memory());

CachedStudentsCompanion _student({
  required String id,
  String tenantId = 'tenant-1',
  Map<String, dynamic>? data,
  bool locallyModified = false,
}) =>
    CachedStudentsCompanion(
      id: Value(id),
      data: Value(jsonEncode(data ?? {'name': 'Student $id'})),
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

  group('StudentsDao', () {
    test('getAllForTenant returns empty list initially', () async {
      final result = await db.studentsDao.getAllForTenant('tenant-1');
      expect(result, isEmpty);
    });

    test('upsertFromApi inserts records', () async {
      await db.studentsDao.upsertFromApi([
        _student(id: 's1'),
        _student(id: 's2'),
      ]);

      final result = await db.studentsDao.getAllForTenant('tenant-1');
      expect(result.length, 2);
    });

    test('getAllForTenant filters by tenantId', () async {
      await db.studentsDao.upsertFromApi([
        _student(id: 's1', tenantId: 'tenant-1'),
        _student(id: 's2', tenantId: 'tenant-2'),
      ]);

      final result = await db.studentsDao.getAllForTenant('tenant-1');
      expect(result.length, 1);
      expect(result.first.id, 's1');
    });

    test('getAllForTenant returns records ordered by id', () async {
      await db.studentsDao.upsertFromApi([
        _student(id: 's3'),
        _student(id: 's1'),
        _student(id: 's2'),
      ]);

      final result = await db.studentsDao.getAllForTenant('tenant-1');
      expect(result.map((r) => r.id).toList(), ['s1', 's2', 's3']);
    });

    test('getLocallyModified returns only dirty records', () async {
      await db.studentsDao.upsertFromApi([
        _student(id: 's1', locallyModified: false),
        _student(id: 's2', locallyModified: true),
      ]);

      final dirty = await db.studentsDao.getLocallyModified();
      expect(dirty.length, 1);
      expect(dirty.first.id, 's2');
    });

    test('markLocallyModified sets dirty flag', () async {
      await db.studentsDao.upsertFromApi([_student(id: 's1')]);
      await db.studentsDao.markLocallyModified('s1');

      final dirty = await db.studentsDao.getLocallyModified();
      expect(dirty.length, 1);
      expect(dirty.first.syncedAt, isNull);
    });

    test('markAsSynced clears dirty flag and records timestamp', () async {
      await db.studentsDao.upsertFromApi([
        _student(id: 's1', locallyModified: true),
      ]);

      await db.studentsDao.markAsSynced(['s1']);

      final rows = await db.studentsDao.getAllForTenant('tenant-1');
      expect(rows.first.locallyModified, isFalse);
      expect(rows.first.syncedAt, isNotNull);
    });

    test('deleteById removes record', () async {
      await db.studentsDao.upsertFromApi([_student(id: 's1'), _student(id: 's2')]);

      final deleted = await db.studentsDao.deleteById('s1');
      expect(deleted, 1);

      final remaining = await db.studentsDao.getAllForTenant('tenant-1');
      expect(remaining.length, 1);
      expect(remaining.first.id, 's2');
    });

    group('searchByName', () {
      setUp(() async {
        await db.studentsDao.upsertFromApi([
          _student(id: 's1', data: {'firstName': 'Alice', 'lastName': 'Kamau'}),
          _student(id: 's2', data: {'firstName': 'Bob', 'lastName': 'Oduya'}),
          _student(id: 's3', data: {'first_name': 'Charles', 'last_name': 'Mwangi'}),
          _student(id: 's4', data: {'name': 'Diana Njeri'}),
        ]);
      });

      test('matches firstName', () async {
        final result = await db.studentsDao.searchByName('tenant-1', 'alice');
        expect(result.length, 1);
        expect(result.first.id, 's1');
      });

      test('matches lastName', () async {
        final result = await db.studentsDao.searchByName('tenant-1', 'oduya');
        expect(result.length, 1);
        expect(result.first.id, 's2');
      });

      test('matches snake_case first_name', () async {
        final result = await db.studentsDao.searchByName('tenant-1', 'charles');
        expect(result.length, 1);
        expect(result.first.id, 's3');
      });

      test('matches name field', () async {
        final result = await db.studentsDao.searchByName('tenant-1', 'diana');
        expect(result.length, 1);
        expect(result.first.id, 's4');
      });

      test('is case-insensitive', () async {
        final result = await db.studentsDao.searchByName('tenant-1', 'ALICE');
        expect(result.length, 1);
      });

      test('matches full name (first + last)', () async {
        final result = await db.studentsDao.searchByName('tenant-1', 'alice kamau');
        expect(result.length, 1);
        expect(result.first.id, 's1');
      });

      test('returns empty for no match', () async {
        final result = await db.studentsDao.searchByName('tenant-1', 'Nonexistent');
        expect(result, isEmpty);
      });
    });

    test('watchAllForTenant emits updates', () async {
      final stream = db.studentsDao.watchAllForTenant('tenant-1');

      final initial = await stream.first;
      expect(initial, isEmpty);

      await db.studentsDao.upsertFromApi([_student(id: 's1')]);
      final updated = await stream.first;
      expect(updated.length, 1);
    });
  });
}
