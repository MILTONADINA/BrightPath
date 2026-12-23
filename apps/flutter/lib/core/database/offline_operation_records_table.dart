// Drift's documented self-referencing CHECK constraint on `state`.
// ignore_for_file: recursive_getters

import 'package:drift/drift.dart';

/// Allowlisted offline operation records (feature 27 FR-005,
/// BP-NATIVE-OFFLINE-BOUNDARY-001; schema version 5).
///
/// One row per durable intent. Rows are written only from an
/// `OfflineOperationRecord`, which the typed builder constructs for a
/// catalogue operation and its allowlisted fields. The table holds no raw
/// request body, header, generic data map or provider token: `payloadFields`
/// is the canonical encoding of the operation's allowlisted typed fields and
/// is re-validated on every read. The remaining columns are scope, state and
/// replay bookkeeping (attempts, leases, backoff deadlines).
@DataClassName('OfflineOperationRecordRow')
class OfflineOperationRecords extends Table {
  /// Durable intent identity (unique).
  TextColumn get intentId => text()();

  /// Principal that created the record; replay is fenced to it.
  TextColumn get ownerPrincipal => text()();

  TextColumn get tenantId => text()();

  /// ADR-006 leaf school (`organization_id`), not the schools profile id.
  /// Empty only for a migrated pre-binding record, which never replays
  /// automatically.
  TextColumn get organizationId => text()();

  /// ADR-012 section 6 / F7: the session generation the intent was captured
  /// under. Empty only for a row written before capture existed; such a row
  /// cannot prove its generation and never dispatches (fail closed).
  TextColumn get captureGeneration => text().withDefault(const Constant(''))();

  TextColumn get catalogueOperationId => text()();

  /// Resource key used for ordering and same-entity supersession.
  TextColumn get entityId => text()();

  /// queued | syncing | conflict | indeterminate | attention | quarantine.
  TextColumn get state => text().check(
        state.isIn(const [
          'queued',
          'syncing',
          'conflict',
          'indeterminate',
          'attention',
          'quarantine',
        ]),
      )();

  /// Allowlisted typed fields of the catalogue operation.
  TextColumn get payloadFields => text()();

  IntColumn get attemptCount => integer().withDefault(const Constant(0))();
  IntColumn get enqueueSequence => integer().nullable()();
  BoolColumn get superseded => boolean().withDefault(const Constant(false))();
  BoolColumn get indeterminateReconciliation =>
      boolean().withDefault(const Constant(false))();

  /// Server acknowledged the write; awaiting the read-model handoff.
  BoolColumn get acknowledged => boolean().withDefault(const Constant(false))();

  /// The row's stored conflict state (`encodeConflictState`): `held`, or the
  /// observed server version and recorded choice. Older rows hold a mode name.
  TextColumn get conflictStrategy =>
      text().withDefault(const Constant('held'))();

  /// Bounded failure summary (at most 200 characters); never a payload.
  TextColumn get lastError => text().nullable()();
  IntColumn get lastAttemptAt => integer().nullable()();
  IntColumn get connectivityRetryNotBeforeAt => integer().nullable()();
  IntColumn get retryNotBeforeAt => integer().nullable()();
  TextColumn get rateLimitBucket => text().nullable()();
  IntColumn get rateLimitObservedAt => integer().nullable()();
  IntColumn get leaseAcquiredAt => integer().nullable()();

  DateTimeColumn get createdAt => dateTime()();
  DateTimeColumn get updatedAt => dateTime()();

  @override
  Set<Column> get primaryKey => {intentId};
}
