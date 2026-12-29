import 'package:drift/drift.dart';

/// The local projection of pulled and preloaded server rows (feature 57,
/// FR-016). Keyed by the partition, the server table and the row id, so a
/// tombstone or purge can only reach rows of its own partition. Holds only the
/// columns an approval names; with no approval it stays empty.
class PulledRows extends Table {
  /// `PullPartition.key`: principal, tenant, school, dataset, schema, roles.
  TextColumn get partitionKey => text()();
  TextColumn get sourceTable => text()();
  TextColumn get rowId => text()();

  /// JSON object of the approved columns of the row.
  TextColumn get data => text()();

  /// UTF-8 size of [data], summed against the partition's byte bound.
  IntColumn get byteCount => integer()();

  @override
  Set<Column> get primaryKey => {partitionKey, sourceTable, rowId};
}

/// What has happened to one partition's copy, so an answer can tell whether the
/// copy it was asked for is still the one it would write into (FR-016). Kept
/// apart from the descriptor: a revocation counts even when nothing is stored.
class PulledCopyStates extends Table {
  TextColumn get partitionKey => text()();

  /// Committed writes of the copy: a page or a resync purge.
  IntColumn get writes => integer().withDefault(const Constant(0))();

  /// Observations of lost authority.
  IntColumn get revocations => integer().withDefault(const Constant(0))();

  @override
  Set<Column> get primaryKey => {partitionKey};
}
