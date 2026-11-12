import 'package:drift/drift.dart';

// Feature-57 partitioned intent, pull-checkpoint and dataset-descriptor tables
// live beside the intent store (file-size budget); exported so the database
// declaration below keeps one table import.
export '../offline/intent/offline_partition_tables.dart';

// ---------------------------------------------------------------------------
// Generic cached entity tables
// Each table stores a JSON blob (data) alongside metadata required for
// tenant-scoped offline access and incremental sync.
// ---------------------------------------------------------------------------

/// Cached student records fetched from the BrightPath NestJS API.
class CachedStudents extends Table {
  /// Server-assigned UUID — also serves as the local primary key.
  TextColumn get id => text()();

  /// Full API response serialised as a JSON string.
  TextColumn get data => text()();

  /// Tenant this record belongs to (multi-tenant isolation).
  TextColumn get tenantId => text()();

  /// Attendance roster ownership. Kept outside [data] so a clinic lookup for
  /// the same student cannot overwrite the class discriminator and make that
  /// student disappear from the roster on the next offline classroom visit.
  TextColumn get classId => text().nullable()();

  /// Timestamp of the last successful sync from the server. Null when the
  /// record was created locally and has not yet been pushed.
  DateTimeColumn get syncedAt => dateTime().nullable()();

  /// Set to true when the record has been mutated locally and needs to be
  /// pushed to the server on the next sync cycle.
  BoolColumn get locallyModified =>
      boolean().withDefault(const Constant(false))();

  @override
  Set<Column> get primaryKey => {id};
}

/// Cached classes so attendance and grade entry can open after a cold start
/// without connectivity. Class rows are tenant-scoped because both screens
/// use the same `/classes` feed.
class CachedClasses extends Table {
  TextColumn get id => text()();
  TextColumn get data => text()();
  TextColumn get tenantId => text()();
  DateTimeColumn get syncedAt => dateTime().nullable()();

  @override
  Set<Column> get primaryKey => {tenantId, id};
}

/// Cached attendance records (sessions + marks) for offline mark-taking.
class CachedAttendanceRecords extends Table {
  TextColumn get id => text()();
  TextColumn get data => text()();
  TextColumn get tenantId => text()();
  DateTimeColumn get syncedAt => dateTime().nullable()();
  BoolColumn get locallyModified =>
      boolean().withDefault(const Constant(false))();

  @override
  Set<Column> get primaryKey => {id};
}

/// Cached grade/assessment results for offline grade viewing and entry.
class CachedGrades extends Table {
  TextColumn get id => text()();
  TextColumn get data => text()();
  TextColumn get tenantId => text()();

  /// User-and-role feed identity. Tenant scope alone can expose the previous
  /// student's grades after a direct same-school account replacement.
  TextColumn get feedScope => text().nullable()();

  DateTimeColumn get syncedAt => dateTime().nullable()();
  BoolColumn get locallyModified =>
      boolean().withDefault(const Constant(false))();

  @override
  Set<Column> get primaryKey => {id};
}

/// Cached timetable slots so teachers and students can view schedules offline.
class CachedTimetableSlots extends Table {
  TextColumn get id => text()();
  TextColumn get data => text()();
  TextColumn get tenantId => text()();
  DateTimeColumn get syncedAt => dateTime().nullable()();
  BoolColumn get locallyModified =>
      boolean().withDefault(const Constant(false))();

  @override
  Set<Column> get primaryKey => {id};
}

/// Cached messages for offline inbox viewing.
class CachedMessages extends Table {
  TextColumn get id => text()();
  TextColumn get data => text()();
  TextColumn get tenantId => text()();
  DateTimeColumn get syncedAt => dateTime().nullable()();
  BoolColumn get locallyModified =>
      boolean().withDefault(const Constant(false))();

  @override
  Set<Column> get primaryKey => {id};
}

/// Durable clinic history for offline nursing workflows. Medical records are
/// scoped to both tenant and the authorised account that fetched them so an
/// account replacement on a shared device cannot inherit another nurse's feed.
class CachedClinicVisits extends Table {
  TextColumn get id => text()();
  TextColumn get data => text()();
  TextColumn get tenantId => text()();
  TextColumn get userId => text()();
  DateTimeColumn get syncedAt => dateTime()();

  @override
  Set<Column> get primaryKey => {tenantId, userId, id};
}

// ---------------------------------------------------------------------------
// Sync queue
// ---------------------------------------------------------------------------

/// Persistent queue of write operations (create / update / delete) that must
/// be flushed to the server when connectivity is restored.
///
/// This is the Drift-backed replacement for the FlutterSecureStorage-based
/// [SyncQueueManager] in `lib/core/offline/sync_queue.dart`.
/// Migration from that implementation is incremental; both can coexist until
/// SyncQueueManager is fully retired.
class SyncOperations extends Table {
  /// Client-generated UUID for idempotency.
  TextColumn get id => text()();

  /// The name of the entity type being mutated (e.g. "attendance", "grade").
  TextColumn get entityType => text()();

  /// Server-side UUID of the entity being mutated.
  TextColumn get entityId => text()();

  /// One of: "create", "update", "delete".
  TextColumn get operation => text()();

  /// The full mutation payload serialised as a JSON string.
  TextColumn get payload => text()();

  /// Wall-clock time at which this operation was enqueued locally.
  DateTimeColumn get createdAt => dateTime().withDefault(currentDateAndTime)();

  /// Number of failed upload attempts. Reset to 0 on success.
  IntColumn get retryCount => integer().withDefault(const Constant(0))();

  /// One of: "pending", "processing", "failed".
  /// "pending"    — waiting to be uploaded.
  /// "processing" — currently being sent (in-flight guard).
  /// "failed"     — exhausted retries; requires manual intervention or discard.
  TextColumn get status => text().withDefault(const Constant('pending'))();

  @override
  Set<Column> get primaryKey => {id};
}

/// Process-independent serialization point for the secure-storage sync queue.
///
/// The queue itself remains encrypted in platform secure storage. Updating this
/// singleton row inside a SQLite write transaction makes SQLite own the lock,
/// so Android can tear down a WorkManager Flutter engine without leaving a
/// process-global Dart coordinator behind.
class SyncQueueMutexes extends Table {
  TextColumn get id => text()();
  IntColumn get generation => integer().withDefault(const Constant(0))();

  @override
  Set<Column> get primaryKey => {id};
}

/// FR-007: the only durable upload state a native client keeps — the opaque,
/// non-authorizing reservation reference issued by NestJS and the acknowledged
/// byte offset, bound to the creating principal so a sign-out or tenant/
/// principal switch purges it. There is deliberately NO column that can hold a
/// URL, token, header or path.
class FileUploadCheckpoints extends Table {
  /// Opaque, non-authorizing reservation reference issued by NestJS.
  TextColumn get reservationRef => text().withLength(min: 43, max: 43)();

  /// Byte offset the server acknowledged (or the client durably transferred).
  IntColumn get acknowledgedOffset =>
      integer().withDefault(const Constant(0))();

  /// Principal binding, so a tenant/principal switch purges the checkpoint.
  TextColumn get tenantId => text()();
  TextColumn get principalId => text()();

  DateTimeColumn get updatedAt => dateTime().withDefault(currentDateAndTime)();

  @override
  Set<Column> get primaryKey => {reservationRef};
}
