import 'dart:io';

import 'package:drift/drift.dart';
import 'package:drift/native.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:sqlite3/sqlite3.dart' as sqlite;

import '../storage/ios_backup_exclusion.dart';
import 'conduct_drafts_table.dart';
import 'local_store_key.dart';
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

part 'app_database.g.dart';

const _plaintextSqliteHeader = 'SQLite format 3\u0000';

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
  int get schemaVersion => 8;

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
        },
      );

  /// Opens the SQLCipher-encrypted store, or refuses: a missing key, a build
  /// without SQLCipher and a plaintext file never fall back to plaintext.
  static Future<AppDatabase> open({
    LocalStoreKeyCustodian? custodian,
    Future<Directory> Function()? directoryResolver,
    QueryExecutor Function(File file, Uint8List key)? connectionFactory,
    Future<void> Function(File)? backupExcluder,
  }) async {
    requireEncryptedBuild();
    final dbFolder =
        await (directoryResolver ?? getApplicationDocumentsDirectory)();
    final file = File(p.join(dbFolder.path, 'brightpath.sqlite'));
    final excludeBackup = backupExcluder ?? excludeIosDatabaseBackup;
    await excludeBackup(file);
    if (await _hasPlaintextHeader(file)) {
      throw const LocalStorePlaintextRefused();
    }
    final filesExist = await file.exists() ||
        await File('${file.path}-wal').exists() ||
        await File('${file.path}-shm').exists();
    final key = await resolveLocalStoreKey(
      custodian ?? SecureLocalStoreKeyCustodian(),
      databaseFileExists: filesExist,
    );
    final database =
        AppDatabase((connectionFactory ?? _encryptedConnection)(file, key));
    try {
      await database
          .customSelect('SELECT count(*) AS c FROM sqlite_master')
          .getSingle();
    } on LocalStoreKeyException {
      await database.close();
      rethrow;
    } catch (error) {
      await database.close();
      throw LocalStoreKeyLoss(
        'key did not open the local store: ${error.runtimeType}',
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
  static Future<bool> _hasPlaintextHeader(File file) async {
    if (!await file.exists()) return false;
    final handle = await file.open();
    try {
      final header = await handle.read(_plaintextSqliteHeader.length);
      return String.fromCharCodes(header) == _plaintextSqliteHeader;
    } finally {
      await handle.close();
    }
  }
  static QueryExecutor _encryptedConnection(File file, Uint8List key) =>
      NativeDatabase.createInBackground(
        file,
        setup: (database) => applyLocalStoreOpen(database, key),
      );
}
/// ADR-011 "Use": raw-key form, and `PRAGMA key` is the first statement.
List<String> localStoreOpenStatements(Uint8List key) {
  final hex = key.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
  return [
    'PRAGMA key = "x\'$hex\'"',
    'PRAGMA journal_mode = WAL',
    'PRAGMA busy_timeout = 30000',
  ];
}
/// An empty `cipher_version` means plain SQLite was linked (ADR-011).
void requireCipherVersion(List<Map<String, Object?>> rows) {
  final version = rows.isEmpty ? null : rows.first['cipher_version'];
  if (version is! String || version.trim().isEmpty) {
    throw const LocalStoreCipherUnavailable();
  }
}
/// Refuses plain SQLite before a key or file is touched (ADR-011).
void requireEncryptedBuild() {
  final probe = sqlite.sqlite3.openInMemory();
  try {
    requireCipherVersion(probe.select('PRAGMA cipher_version'));
  } finally {
    probe.close();
  }
}
void applyLocalStoreOpen(sqlite.Database database, Uint8List key) {
  final statements = localStoreOpenStatements(key);
  database.execute(statements.first);
  requireCipherVersion(database.select('PRAGMA cipher_version'));
  database.select('SELECT name FROM sqlite_master LIMIT 1');
  for (final statement in statements.skip(1)) {
    database.execute(statement);
  }
}
