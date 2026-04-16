// test/core/database/daos/timetable_dao_test.dart
//
// Integration tests for TimetableDao using an in-memory SQLite database.

import 'dart:convert';
import 'package:drift/drift.dart' hide isNull, isNotNull;
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/database/app_database.dart';

AppDatabase _openDb() => AppDatabase(NativeDatabase.memory());

CachedTimetableSlotsCompanion _slot({
  required String id,
  String tenantId = 'tenant-1',
  Map<String, dynamic>? data,
  bool locallyModified = false,
}) =>
    CachedTimetableSlotsCompanion(
      id: Value(id),
      data: Value(jsonEncode(data ?? {'dayOfWeek': 'monday', 'subject': 'Math'})),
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

  group('TimetableDao', () {
    test('getAllForTenant returns empty list initially', () async {
      final result = await db.timetableDao.getAllForTenant('tenant-1');
      expect(result, isEmpty);
    });

    test('upsertFromApi inserts records', () async {
      await db.timetableDao.upsertFromApi([
        _slot(id: 't1'),
        _slot(id: 't2'),
      ]);

      final result = await db.timetableDao.getAllForTenant('tenant-1');
      expect(result.length, 2);
    });

    test('getAllForTenant filters by tenantId', () async {
      await db.timetableDao.upsertFromApi([
        _slot(id: 't1', tenantId: 'tenant-1'),
        _slot(id: 't2', tenantId: 'tenant-2'),
      ]);

      final result = await db.timetableDao.getAllForTenant('tenant-1');
      expect(result.length, 1);
      expect(result.first.id, 't1');
    });

    test('getAllForTenant orders by id', () async {
      await db.timetableDao.upsertFromApi([
        _slot(id: 't3'),
        _slot(id: 't1'),
        _slot(id: 't2'),
      ]);

      final result = await db.timetableDao.getAllForTenant('tenant-1');
      expect(result.map((r) => r.id).toList(), ['t1', 't2', 't3']);
    });

    test('upsertFromApi replaces existing record', () async {
      await db.timetableDao.upsertFromApi([
        _slot(id: 't1', data: {'dayOfWeek': 'monday', 'subject': 'Math'}),
      ]);
      await db.timetableDao.upsertFromApi([
        _slot(id: 't1', data: {'dayOfWeek': 'tuesday', 'subject': 'Science'}),
      ]);

      final result = await db.timetableDao.getAllForTenant('tenant-1');
      expect(result.length, 1);
      final decoded = jsonDecode(result.first.data) as Map<String, dynamic>;
      expect(decoded['subject'], 'Science');
    });

    test('getLocallyModified returns only dirty records', () async {
      await db.timetableDao.upsertFromApi([
        _slot(id: 't1', locallyModified: false),
        _slot(id: 't2', locallyModified: true),
      ]);

      final dirty = await db.timetableDao.getLocallyModified();
      expect(dirty.length, 1);
      expect(dirty.first.id, 't2');
    });

    test('markLocallyModified sets dirty flag and clears syncedAt', () async {
      await db.timetableDao.upsertFromApi([_slot(id: 't1')]);
      await db.timetableDao.markLocallyModified('t1');

      final dirty = await db.timetableDao.getLocallyModified();
      expect(dirty.length, 1);
      expect(dirty.first.syncedAt, isNull);
    });

    test('markAsSynced clears dirty flag', () async {
      await db.timetableDao.upsertFromApi([
        _slot(id: 't1', locallyModified: true),
        _slot(id: 't2', locallyModified: true),
      ]);

      await db.timetableDao.markAsSynced(['t1', 't2']);

      final rows = await db.timetableDao.getAllForTenant('tenant-1');
      for (final row in rows) {
        expect(row.locallyModified, isFalse);
        expect(row.syncedAt, isNotNull);
      }
    });

    test('deleteById removes record', () async {
      await db.timetableDao.upsertFromApi([_slot(id: 't1'), _slot(id: 't2')]);

      final deleted = await db.timetableDao.deleteById('t1');
      expect(deleted, 1);

      final remaining = await db.timetableDao.getAllForTenant('tenant-1');
      expect(remaining.length, 1);
      expect(remaining.first.id, 't2');
    });

    group('getByDayOfWeek', () {
      setUp(() async {
        await db.timetableDao.upsertFromApi([
          _slot(id: 't1', data: {'dayOfWeek': 'Monday', 'subject': 'Math'}),
          _slot(id: 't2', data: {'dayOfWeek': 'Tuesday', 'subject': 'Science'}),
          _slot(id: 't3', data: {'day_of_week': 'Monday', 'subject': 'English'}),
          _slot(id: 't4', data: {'day': 'friday', 'subject': 'PE'}),
        ]);
      });

      test('matches dayOfWeek case-insensitively', () async {
        final result = await db.timetableDao.getByDayOfWeek('tenant-1', 'Monday');
        expect(result.length, 2);
        expect(result.map((s) => s.id).toSet(), {'t1', 't3'});
      });

      test('matches lowercase query', () async {
        final result = await db.timetableDao.getByDayOfWeek('tenant-1', 'tuesday');
        expect(result.length, 1);
        expect(result.first.id, 't2');
      });

      test('matches day field', () async {
        final result = await db.timetableDao.getByDayOfWeek('tenant-1', 'friday');
        expect(result.length, 1);
        expect(result.first.id, 't4');
      });

      test('returns empty for unknown day', () async {
        final result = await db.timetableDao.getByDayOfWeek('tenant-1', 'sunday');
        expect(result, isEmpty);
      });
    });

    test('watchAllForTenant emits updates', () async {
      final stream = db.timetableDao.watchAllForTenant('tenant-1');

      final initial = await stream.first;
      expect(initial, isEmpty);

      await db.timetableDao.upsertFromApi([_slot(id: 't1')]);
      final updated = await stream.first;
      expect(updated.length, 1);
    });
  });
}
