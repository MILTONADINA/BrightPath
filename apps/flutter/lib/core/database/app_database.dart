import 'dart:io';

import 'package:drift/drift.dart';
import 'package:drift/native.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import 'conduct_drafts_table.dart';
import 'offline_operation_records_table.dart';
import 'tables.dart';
import '../../features/tvet_placement/data/placement_log_tables.dart';
import 'daos/attendance_dao.dart';
import 'daos/classes_dao.dart';
import 'daos/clinic_visits_dao.dart';
import 'daos/conduct_drafts_dao.dart';
import 'daos/grades_dao.dart';
import 'daos/messages_dao.dart';
import 'daos/offline_operation_records_dao.dart';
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
    CachedClasses,
    CachedAttendanceRecords,
    CachedGrades,
    CachedTimetableSlots,
    CachedMessages,
    CachedClinicVisits,
    SyncOperations,
    SyncQueueMutexes,
    TvetPlacementLogDrafts,
    TvetPlacementLogDevices,
    FileUploadCheckpoints,
    OfflineOperationRecords,
    ConductDrafts,
    OfflineIntents,
    SyncPullCheckpoints,
    OfflineDatasetDescriptors,
  ],
  daos: [
    AttendanceDao,
    ClassesDao,
    ClinicVisitsDao,
    ConductDraftsDao,
    GradesDao,
    MessagesDao,
    OfflineOperationRecordsDao,
    StudentsDao,
    TimetableDao,
  ],
)
class AppDatabase extends _$AppDatabase {
  AppDatabase(super.e);

  /// Schema version. Increment this whenever tables are added or modified, and
  /// provide a migration step in [migration].
  @override
  int get schemaVersion => 8;

  @override
  MigrationStrategy get migration => MigrationStrategy(
        onCreate: (Migrator m) async {
          await m.createAll();
        },
        onUpgrade: (Migrator m, int from, int to) async {
          if (from < 2) {
            // A persisted class feed prevents the user-visible dead end where a
            // teacher opens Attendance offline and sees only "Failed to load
            // classes", with no way to reach a roster or the offline save queue.
            await m.createTable(cachedClasses);
            // These nullable discriminators preserve existing v1 rows while
            // preventing clinic writes from erasing roster membership and
            // preventing one same-tenant user from seeing another user's grades.
            await m.addColumn(cachedStudents, cachedStudents.classId);
            await m.addColumn(cachedGrades, cachedGrades.feedScope);
          }
          if (from < 3) {
            await m.createTable(cachedClinicVisits);
          }
          if (from < 4) {
            await m.createTable(syncQueueMutexes);
          }
          if (from < 5) {
            // feature-92 FR-014: learner placement log drafts and per-device
            // sequence counters (journey flag off until approved).
            await m.createTable(tvetPlacementLogDrafts);
            await m.createTable(tvetPlacementLogDevices);
          }
          if (from < 6) {
            // FR-007: opaque reservation ref + acknowledged offset only.
            await m.createTable(fileUploadCheckpoints);
            // Feature 27 FR-005: allowlisted offline operation records replace
            // the secure-storage queue blob (migrated once, then deleted).
            await m.createTable(offlineOperationRecords);
          }
          if (from < 7) {
            // FR-018: durable, encrypted, partition-bounded conduct drafts.
            await m.createTable(conductDrafts);
          }
          if (from < 8) {
            // Feature 57: typed, partitioned intents replace the generic
            // table envelope; pull checkpoints and dataset descriptors are
            // partitioned by principal, tenant and school (FR-010, FR-016).
            await m.createTable(offlineIntents);
            await m.createTable(syncPullCheckpoints);
            await m.createTable(offlineDatasetDescriptors);
          }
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
    return AppDatabase(
      NativeDatabase.createInBackground(
        file,
        setup: (database) {
          database.execute('PRAGMA journal_mode = WAL');
          database.execute('PRAGMA busy_timeout = 30000');
        },
      ),
    );
  }
}
