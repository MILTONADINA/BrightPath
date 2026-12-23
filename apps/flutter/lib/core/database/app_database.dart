import 'dart:io';

import 'package:drift/drift.dart';
import 'package:drift/native.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import '../storage/ios_backup_exclusion.dart';
import 'conduct_drafts_table.dart';
import 'local_store_files.dart';
import 'local_store_key.dart';
import 'local_store_open.dart';
import 'offline_operation_records_table.dart';
import 'pulled_rows_table.dart';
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

part 'app_database.g.dart';

/// The single Drift database: all offline data, reached only through typed
/// DAOs, opened once via [AppDatabase.open] and closed by provider dispose.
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
    PulledRows,
    PulledCopyStates,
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

  /// Increment with any table change and add a step in [migration].
  @override
  int get schemaVersion => 10;

  @override
  MigrationStrategy get migration => MigrationStrategy(
        onCreate: (Migrator m) async => m.createAll(),
        onUpgrade: (Migrator m, int from, int to) async {
          if (from < 2) {
            // A persisted class feed avoids the offline Attendance dead end.
            await m.createTable(cachedClasses);
            // Nullable discriminators keep v1 rows and fence clinic grades.
            await m.addColumn(cachedStudents, cachedStudents.classId);
            await m.addColumn(cachedGrades, cachedGrades.feedScope);
          }
          if (from < 3) await m.createTable(cachedClinicVisits);
          if (from < 4) await m.createTable(syncQueueMutexes);
          if (from < 5) {
            // feature-92 FR-014: placement log drafts and device counters.
            await m.createTable(tvetPlacementLogDrafts);
            await m.createTable(tvetPlacementLogDevices);
          }
          if (from < 6) {
            // FR-007 reservation ref/offset only; feature 27 FR-005 records.
            await m.createTable(fileUploadCheckpoints);
            await m.createTable(offlineOperationRecords);
          }
          // FR-018: durable, encrypted, partition-bounded conduct drafts.
          if (from < 7) await m.createTable(conductDrafts);
          if (from < 8) {
            // Feature 57: typed intents, pull checkpoints and descriptors,
            // partitioned by principal, tenant and school (FR-010, FR-016).
            await m.createTable(offlineIntents);
            await m.createTable(syncPullCheckpoints);
            await m.createTable(offlineDatasetDescriptors);
          }
          if (from < 9) {
            // ADR-012 F7: queue rows record the session generation they were
            // captured under and can be held as quarantined. Recreating the
            // table adds the column and widens the `state` check together.
            await m.alterTable(
              TableMigration(
                offlineOperationRecords,
                // A stored row predates capture: it gets an empty generation,
                // which the drain treats as unprovable (never dispatched).
                columnTransformer: {
                  offlineOperationRecords.captureGeneration: const Constant(''),
                },
              ),
            );
          }
          // Feature 57 FR-016: the pulled-row projection; empty until approved.
          if (from < 10) {
            await m.createTable(pulledRows);
            await m.createTable(pulledCopyStates);
          }
        },
      );

  /// Opens the SQLCipher-encrypted store, or refuses: a missing key, a build
  /// without SQLCipher and a plaintext file never fall back to plaintext.
  static Future<AppDatabase> open({
    LocalStoreKeyCustodian? custodian,
    Future<Directory> Function()? directoryResolver,
    QueryExecutor Function(File file, Uint8List key)? executorFactory,
    Future<void> Function(File)? backupExcluder,
  }) async {
    requireEncryptedBuild();
    final dbFolder =
        await (directoryResolver ?? getApplicationDocumentsDirectory)();
    final file = File(p.join(dbFolder.path, 'brightpath.sqlite'));
    final store = LocalStoreFiles(file);
    final excludeBackup = backupExcluder ?? excludeIosDatabaseBackup;
    await excludeBackup(file);
    // ADR-011 decision 5 / INV-SEC-024: a plaintext database from a
    // pre-encryption build is purged with its -wal and -shm before any key is
    // resolved, and the open then follows the first rows of the matrix. This
    // item is valid only while no native build has shipped (ADR-011).
    if (await store.hasPlaintextHeader()) {
      await store.purge();
    }
    final key = await resolveLocalStoreKey(
      custodian ?? SecureLocalStoreKeyCustodian(),
      databaseFileExists: await store.anyExists(),
    );
    final database =
        AppDatabase((executorFactory ?? _encryptedConnection)(file, key));
    try {
      await database
          .customSelect('SELECT count(*) AS c FROM sqlite_master')
          .getSingle();
    } on LocalStoreKeyException {
      await database.close();
      rethrow;
    } catch (error) {
      await database.close();
      final failure = localStoreSqliteFailure(error);
      if (isLocalStoreKeyRejection(error)) {
        throw LocalStoreKeyLoss(
          'key did not open the local store: ${failure?.resultCode}',
        );
      }
      throw LocalStoreOpenDeferred(
        'local store did not open: ${failure?.extendedResultCode ?? error.runtimeType}',
      );
    }
    try {
      await excludeBackup(file);
    } catch (_) {
      await database.close();
      rethrow;
    }
    return database;
  }

  static QueryExecutor _encryptedConnection(File file, Uint8List key) =>
      NativeDatabase.createInBackground(
        file,
        setup: (database) => applyLocalStoreOpen(database, key),
      );
}
