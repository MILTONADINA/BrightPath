import 'package:drift/drift.dart';

/// Feature 39 FR-003 / Data Model "Client (Flutter)": the typed operation
/// outbox. One row per user intent; partitioned by principal, tenant, school
/// and schema/profile version. No `table`, `path` or `method` column exists:
/// a row can name only a catalogue operation. Registration in
/// `AppDatabase.tables` plus the `from < 5` migration step is applied by the
/// integrator (see the stage wiring.md); until then this class is inert.
@DataClassName('OperationOutboxRow')
class OperationOutbox extends Table {
  @override
  String get tableName => 'operation_outbox';

  TextColumn get intentId => text()();
  TextColumn get catalogueOperationId => text()();

  /// Always `<catalogue_operation_id>:<intent_id>`; checked on decode.
  TextColumn get idempotencyKey => text()();
  TextColumn get principalId => text()();
  TextColumn get tenantId => text()();
  TextColumn get schoolId => text()();
  TextColumn get schemaProfileVersion => text()();

  /// UTC epoch milliseconds when the user authored the intent.
  IntColumn get authoredAt => integer()();
  TextColumn get baseVersion => text().nullable()();

  /// JSON object: resource id -> version.
  TextColumn get dependencyVersions =>
      text().withDefault(const Constant('{}'))();

  /// JSON object: minimum validated payload. Never credentials.
  TextColumn get payload => text()();

  /// pending | sending | conflict | indeterminate | done | locked
  TextColumn get state => text().customConstraint(
        "NOT NULL CHECK (state IN ('pending','sending','conflict',"
        "'indeterminate','done','locked'))",
      )();
  IntColumn get attempts => integer().withDefault(const Constant(0))();
  TextColumn get lastError => text().nullable()();
  IntColumn get isReconciliation => integer().withDefault(const Constant(0))();
  IntColumn get effectInitiated => integer().withDefault(const Constant(0))();

  /// Monotonic local order (rowid-backed) so replay keeps authoring order.
  IntColumn get seq => integer().autoIncrement()();

  @override
  List<Set<Column>> get uniqueKeys => [
        {principalId, tenantId, intentId},
      ];
}
