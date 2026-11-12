import 'package:drift/drift.dart';

// ---------------------------------------------------------------------------
// Typed offline intents (feature 57, FR-007/FR-008/FR-010/FR-011)
// ---------------------------------------------------------------------------

/// One generated, allowlisted operation record retained before any "queued"
/// UI. Every row is partitioned by (principal, tenant, school); the semantic
/// request is stored only in sealed form, and a transport request id never
/// appears here. Rows are never deleted to signal success or failure: the
/// [state] column carries the typed outcome.
class OfflineIntents extends Table {
  TextColumn get intentId => text()();
  TextColumn get principalId => text()();
  TextColumn get tenantId => text()();
  TextColumn get schoolId => text()();

  /// Closed catalogue id (e.g. `attendance_records.upsert`).
  TextColumn get operationId => text()();
  TextColumn get recordId => text()();

  /// Sealed canonical JSON of the semantic request (payload only).
  TextColumn get sealedRequest => text()();
  TextColumn get baseVersion => text().nullable()();

  /// JSON array of intent ids this intent depends on.
  TextColumn get dependencies => text()();
  TextColumn get idempotencyKey => text()();
  TextColumn get semanticDigest => text()();

  /// Partition-local monotonic order allocated inside the insert transaction.
  IntColumn get sequence => integer()();

  /// JSON of the captured authority tuple (FR-013), comparison only.
  TextColumn get capturedAuthority => text().nullable()();
  TextColumn get state => text()();
  IntColumn get attempts => integer().withDefault(const Constant(0))();
  IntColumn get notBeforeAt => integer().nullable()();
  TextColumn get lastCode => text().nullable()();
  TextColumn get conflictId => text().nullable()();
  IntColumn get createdAt => integer()();
  IntColumn get updatedAt => integer()();

  @override
  Set<Column> get primaryKey => {intentId};

  @override
  List<Set<Column>> get uniqueKeys => [
        {idempotencyKey},
        {principalId, tenantId, schoolId, sequence},
      ];
}

/// Durable pull cursor per partition (principal, tenant, school, dataset,
/// schema, roles). Advanced only after the page it names is committed locally,
/// inside the same transaction (FR-016). Column set is the one the pull stores
/// (core/offline/pull/drift_pull_stores.dart) read and write.
class SyncPullCheckpoints extends Table {
  TextColumn get partitionKey => text()();
  TextColumn get principalId => text()();
  TextColumn get tenantId => text()();
  TextColumn get schoolId => text()();
  TextColumn get datasetId => text()();
  IntColumn get schemaVersion => integer()();

  /// Signed, opaque server cursor; null when a full resync is required.
  TextColumn get cursor => text().nullable()();
  BoolColumn get resyncRequired =>
      boolean().withDefault(const Constant(false))();
  DateTimeColumn get updatedAt => dateTime()();

  @override
  Set<Column> get primaryKey => {partitionKey};
}

/// Last observed preload descriptor, lease custody and lock per partitioned
/// dataset (FR-001/FR-003).
class OfflineDatasetDescriptors extends Table {
  TextColumn get partitionKey => text()();
  TextColumn get principalId => text()();
  TextColumn get tenantId => text()();
  TextColumn get schoolId => text()();
  TextColumn get datasetId => text()();
  IntColumn get schemaVersion => integer()();
  TextColumn get descriptorJson => text()();
  TextColumn get leaseJson => text().nullable()();
  TextColumn get lockReason => text().nullable()();
  DateTimeColumn get updatedAt => dateTime()();

  @override
  Set<Column> get primaryKey => {partitionKey};
}
