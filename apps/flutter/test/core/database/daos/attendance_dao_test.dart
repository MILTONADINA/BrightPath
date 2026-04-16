// test/core/database/daos/attendance_dao_test.dart
//
// Integration tests for AttendanceDao using an in-memory SQLite database.

import 'package:drift/drift.dart' hide isNull, isNotNull;
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/database/app_database.dart';

AppDatabase _openDb() => AppDatabase(NativeDatabase.memory());

CachedAttendanceRecordsCompanion _record({
  required String id,
  String tenantId = 'tenant-1',
  String data = '{"status":"present"}',
  bool locallyModified = false,
}) =>
    CachedAttendanceRecordsCompanion(
      id: Value(id),
      data: Value(data),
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

  group('AttendanceDao', () {
    test('getAllForTenant returns empty list initially', () async {
      final result = await db.attendanceDao.getAllForTenant('tenant-1');
      expect(result, isEmpty);
    });

    test('upsertFromApi inserts records', () async {
      await db.attendanceDao.upsertFromApi([
        _record(id: 'a1'),
        _record(id: 'a2'),
      ]);

      final result = await db.attendanceDao.getAllForTenant('tenant-1');
      expect(result.length, 2);
    });

    test('getAllForTenant filters by tenantId', () async {
      await db.attendanceDao.upsertFromApi([
        _record(id: 'a1', tenantId: 'tenant-1'),
        _record(id: 'a2', tenantId: 'tenant-2'),
      ]);

      final t1 = await db.attendanceDao.getAllForTenant('tenant-1');
      expect(t1.length, 1);
      expect(t1.first.id, 'a1');
    });

    test('getAllForTenant returns records ordered by id', () async {
      await db.attendanceDao.upsertFromApi([
        _record(id: 'c3'),
        _record(id: 'a1'),
        _record(id: 'b2'),
      ]);

      final result = await db.attendanceDao.getAllForTenant('tenant-1');
      expect(result.map((r) => r.id).toList(), ['a1', 'b2', 'c3']);
    });

    test('upsertFromApi replaces existing record with same id', () async {
      await db.attendanceDao.upsertFromApi([
        _record(id: 'a1', data: '{"status":"present"}'),
      ]);
      await db.attendanceDao.upsertFromApi([
        _record(id: 'a1', data: '{"status":"absent"}'),
      ]);

      final result = await db.attendanceDao.getAllForTenant('tenant-1');
      expect(result.length, 1);
      expect(result.first.data, '{"status":"absent"}');
    });

    test('getLocallyModified returns only dirty records', () async {
      await db.attendanceDao.upsertFromApi([
        _record(id: 'a1', locallyModified: false),
        _record(id: 'a2', locallyModified: true),
        _record(id: 'a3', locallyModified: false),
      ]);

      final dirty = await db.attendanceDao.getLocallyModified();
      expect(dirty.length, 1);
      expect(dirty.first.id, 'a2');
    });

    test('markLocallyModified sets dirty flag and clears syncedAt', () async {
      final now = DateTime.now();
      await db.into(db.cachedAttendanceRecords).insert(
            CachedAttendanceRecordsCompanion(
              id: const Value('a1'),
              data: const Value('{}'),
              tenantId: const Value('tenant-1'),
              locallyModified: const Value(false),
              syncedAt: Value(now),
            ),
          );

      await db.attendanceDao.markLocallyModified('a1');

      final rows = await db.attendanceDao.getAllForTenant('tenant-1');
      expect(rows.first.locallyModified, isTrue);
      expect(rows.first.syncedAt, isNull);
    });

    test('markAsSynced clears dirty flag and sets syncedAt', () async {
      await db.attendanceDao.upsertFromApi([
        _record(id: 'a1', locallyModified: true),
        _record(id: 'a2', locallyModified: true),
      ]);

      await db.attendanceDao.markAsSynced(['a1', 'a2']);

      final rows = await db.attendanceDao.getAllForTenant('tenant-1');
      for (final row in rows) {
        expect(row.locallyModified, isFalse);
        expect(row.syncedAt, isNotNull);
      }
    });

    test('deleteById removes the record', () async {
      await db.attendanceDao.upsertFromApi([
        _record(id: 'a1'),
        _record(id: 'a2'),
      ]);

      final deleted = await db.attendanceDao.deleteById('a1');
      expect(deleted, 1);

      final remaining = await db.attendanceDao.getAllForTenant('tenant-1');
      expect(remaining.length, 1);
      expect(remaining.first.id, 'a2');
    });

    test('deleteById returns 0 for non-existent id', () async {
      final deleted = await db.attendanceDao.deleteById('nonexistent');
      expect(deleted, 0);
    });

    test('watchAllForTenant emits list when records change', () async {
      final stream = db.attendanceDao.watchAllForTenant('tenant-1');

      // Initially empty
      final initial = await stream.first;
      expect(initial, isEmpty);

      // Insert a record
      await db.attendanceDao.upsertFromApi([_record(id: 'a1')]);

      // Stream should emit updated list
      final updated = await stream.first;
      expect(updated.length, 1);
      expect(updated.first.id, 'a1');
    });
  });
}
