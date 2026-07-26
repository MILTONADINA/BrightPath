// test/core/database/database_provider_test.dart
//
// Tests for the Riverpod database providers defined in database_provider.dart.
// Uses ProviderContainer with overrides — never opens a real file database.

import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';

AppDatabase _inMemoryDb() => AppDatabase(NativeDatabase.memory());

void main() {
  group('appDatabaseProvider', () {
    test('throws when not overridden', () {
      final container = ProviderContainer();
      addTearDown(container.dispose);

      // Riverpod v3 wraps the throw in a ProviderException.
      // We verify it fails with some exception (wrapping UnimplementedError).
      expect(
        () => container.read(appDatabaseProvider),
        throwsA(anything),
      );
    });

    test('returns overridden database', () {
      final db = _inMemoryDb();
      final container = ProviderContainer(
        overrides: [appDatabaseProvider.overrideWithValue(db)],
      );
      addTearDown(() async {
        container.dispose();
        await db.close();
      });

      final resolved = container.read(appDatabaseProvider);
      expect(resolved, same(db));
    });
  });

  group('attendanceDaoProvider', () {
    test('returns AttendanceDao from overridden database', () {
      final db = _inMemoryDb();
      final container = ProviderContainer(
        overrides: [appDatabaseProvider.overrideWithValue(db)],
      );
      addTearDown(() async {
        container.dispose();
        await db.close();
      });

      final dao = container.read(attendanceDaoProvider);
      expect(dao, isNotNull);
      expect(dao, same(db.attendanceDao));
    });

    test('throws when appDatabaseProvider is not overridden', () {
      final container = ProviderContainer();
      addTearDown(container.dispose);

      expect(
        () => container.read(attendanceDaoProvider),
        throwsA(anything),
      );
    });

    test('DAO can query the in-memory database', () async {
      final db = _inMemoryDb();
      final container = ProviderContainer(
        overrides: [appDatabaseProvider.overrideWithValue(db)],
      );
      addTearDown(() async {
        container.dispose();
        await db.close();
      });

      final dao = container.read(attendanceDaoProvider);
      final records = await dao.getAllForTenant('tenant-1');
      expect(records, isEmpty);
    });
  });

  group('offline read DAOs', () {
    test('class, student, grade, and timetable providers share the database',
        () {
      final db = _inMemoryDb();
      final container = ProviderContainer(
        overrides: [appDatabaseProvider.overrideWithValue(db)],
      );
      addTearDown(() async {
        container.dispose();
        await db.close();
      });

      expect(container.read(classesDaoProvider), same(db.classesDao));
      expect(container.read(studentsDaoProvider), same(db.studentsDao));
      expect(container.read(gradesDaoProvider), same(db.gradesDao));
      expect(container.read(timetableDaoProvider), same(db.timetableDao));
    });
  });
}
