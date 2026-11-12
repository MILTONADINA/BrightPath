import 'package:drift/drift.dart';

/// Drift table for locally held TVET placement log entries (FR-014).
/// SQL name: `tvet_placement_log_drafts`. Registered in AppDatabase by the
/// integrator (see .git/p5-stage/g4-offline-log-flutter/wiring.md); the raw-SQL
/// store in placement_log_drift_store.dart reads these exact column names.
///
/// Custody: this table must NOT be emptied by the generic cached-read wipe on
/// an involuntary sign-out; unsynced rows are locked, and purged only by the
/// explicit custody purge (see placement_log_custody.dart).
@DataClassName('TvetPlacementLogDraftRow')
class TvetPlacementLogDrafts extends Table {
  TextColumn get clientEntryId => text()();
  TextColumn get operationId => text()();
  TextColumn get tenantId => text()();
  TextColumn get organizationId => text()();
  TextColumn get ownerUserId => text()();
  TextColumn get placementId => text()();
  TextColumn get deviceId => text()();
  IntColumn get deviceSequence => integer()();
  TextColumn get entryDate => text()();
  TextColumn get activities => text()();
  TextColumn get skillsLearned => text().nullable()();
  IntColumn get weekNumber => integer().nullable()();
  TextColumn get contentDigest => text()();
  TextColumn get state => text()();
  TextColumn get serverEntryId => text().nullable()();
  IntColumn get serverVersion => integer().nullable()();
  TextColumn get lastErrorCode => text().nullable()();
  DateTimeColumn get createdAt => dateTime()();
  DateTimeColumn get updatedAt => dateTime()();

  @override
  Set<Column> get primaryKey => {clientEntryId};

  @override
  List<Set<Column>> get uniqueKeys => [
    {operationId},
    {deviceId, deviceSequence},
  ];
}

/// Install-scoped device identity and its monotonic sequence counter. One row
/// per install. SQL name: `tvet_placement_log_devices`.
@DataClassName('TvetPlacementLogDeviceRow')
class TvetPlacementLogDevices extends Table {
  TextColumn get deviceId => text()();

  /// Last sequence handed out; the next entry gets `lastSequence + 1`.
  IntColumn get lastSequence => integer().withDefault(const Constant(0))();

  @override
  Set<Column> get primaryKey => {deviceId};
}

/// Table names the raw-SQL store and the custody wipe exclusion refer to.
abstract final class PlacementLogTableNames {
  static const drafts = 'tvet_placement_log_drafts';
  static const devices = 'tvet_placement_log_devices';
}
