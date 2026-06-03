import 'dart:io';

import 'package:drift/drift.dart';
import 'package:drift/native.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import 'tables.dart';
import 'daos/attendance_dao.dart';
import 'daos/grades_dao.dart';
import 'daos/messages_dao.dart';
import 'daos/students_dao.dart';
import 'daos/timetable_dao.dart';

// ---------------------------------------------------------------------------
// Generated code reference
// Run:  flutter pub run build_runner build --delete-conflicting-outputs
// Output will be written to app_database.g.dart
// ---------------------------------------------------------------------------

part 'app_database.g.dart';

/// The single Drift database for the BrightPath Flutter app.
///
/// All offline-cacheable data lives here. Business logic accesses data only
/// through typed DAOs — never via raw table references from outside this
/// package.
///
/// Connection lifecycle:
///   - Opened once at app startup via [AppDatabase.open].
///   - Closed on app teardown (handled by Riverpod dispose in
///     [appDatabaseProvider]).
@DriftDatabase(
  tables: [
    CachedStudents,
    CachedAttendanceRecords,
    CachedGrades,
    CachedTimetableSlots,
    CachedMessages,
    SyncOperations,
  ],
  daos: [
    AttendanceDao,
    GradesDao,
    MessagesDao,
    StudentsDao,
    TimetableDao,
  ],
)
class AppDatabase extends _$AppDatabase {
  AppDatabase(super.e);

  /// Schema version. Increment this whenever tables are added or modified, and
  /// provide a migration step in [migration].
  @override
  int get schemaVersion => 1;

  @override
  MigrationStrategy get migration => MigrationStrategy(
    onCreate: (Migrator m) async {
      await m.createAll();
    },
    onUpgrade: (Migrator m, int from, int to) async {
      // Future migrations go here, e.g.:
      // if (from < 2) { await m.addColumn(cachedStudents, cachedStudents.someNewColumn); }
    },
  );

  // ---------------------------------------------------------------------------
  // Database factory
  // ---------------------------------------------------------------------------

  /// Opens (or creates) the SQLite database file in the app's documents
  /// directory. Safe to call multiple times — Drift returns a cached instance.
  static Future<AppDatabase> open() async {
    final dbFolder = await getApplicationDocumentsDirectory();
    final file = File(p.join(dbFolder.path, 'brightpath.sqlite'));
    return AppDatabase(NativeDatabase.createInBackground(file));
  }
}
