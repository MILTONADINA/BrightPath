import 'package:drift/drift.dart';

/// Feature 39 FR-003: creates the typed `operation_outbox` table in the app's
/// Drift database when it is not registered yet, matching
/// `lib/offline/operation_outbox_table.dart` column for column. It has no
/// `table`, `path` or `method` column: a row can only name a catalogue
/// operation. Registering the table in `AppDatabase.tables` (schema v5 plus
/// regenerated `app_database.g.dart`) supersedes this; `IF NOT EXISTS` keeps
/// both paths compatible.
const String kCreateOperationOutboxSql = '''
CREATE TABLE IF NOT EXISTS operation_outbox (
  intent_id TEXT NOT NULL,
  catalogue_operation_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  principal_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  school_id TEXT NOT NULL,
  schema_profile_version TEXT NOT NULL,
  authored_at INTEGER NOT NULL,
  base_version TEXT NULL,
  dependency_versions TEXT NOT NULL DEFAULT '{}',
  payload TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('pending','sending','conflict',
    'indeterminate','done','locked')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT NULL,
  is_reconciliation INTEGER NOT NULL DEFAULT 0,
  effect_initiated INTEGER NOT NULL DEFAULT 0,
  seq INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  UNIQUE (principal_id, tenant_id, intent_id)
)''';

Future<void> ensureOperationOutboxTable(GeneratedDatabase db) =>
    db.customStatement(kCreateOperationOutboxSql);
