// FR-007: Drift-backed durable upload checkpoint store. Persists only the
// opaque reservation reference, acknowledged offset and principal binding —
// never a URL, token, header or path (the table has no such column).
import 'package:drift/drift.dart';

import '../../../core/database/app_database.dart' hide FileUploadCheckpoint;
import 'file_upload_checkpoint.dart';

class DriftFileUploadCheckpointStore implements FileUploadCheckpointStore {
  DriftFileUploadCheckpointStore(this._db);

  final AppDatabase _db;

  @override
  Future<void> save(FileUploadCheckpoint checkpoint) =>
      _db.into(_db.fileUploadCheckpoints).insertOnConflictUpdate(
            FileUploadCheckpointsCompanion.insert(
              reservationRef: checkpoint.reservationRef,
              acknowledgedOffset: Value(checkpoint.acknowledgedOffset),
              tenantId: checkpoint.tenantId,
              principalId: checkpoint.principalId,
              updatedAt: Value(DateTime.now()),
            ),
          );

  @override
  Future<FileUploadCheckpoint?> load(String reservationRef) async {
    final row = await (_db.select(_db.fileUploadCheckpoints)
          ..where((t) => t.reservationRef.equals(reservationRef)))
        .getSingleOrNull();
    if (row == null) return null;
    return FileUploadCheckpoint(
      reservationRef: row.reservationRef,
      acknowledgedOffset: row.acknowledgedOffset,
      tenantId: row.tenantId,
      principalId: row.principalId,
    );
  }

  @override
  Future<void> delete(String reservationRef) =>
      (_db.delete(_db.fileUploadCheckpoints)
            ..where((t) => t.reservationRef.equals(reservationRef)))
          .go();

  @override
  Future<void> purgeExcept(FileUploadPrincipal principal) =>
      (_db.delete(_db.fileUploadCheckpoints)
            ..where((t) =>
                t.tenantId.equals(principal.tenantId).not() |
                t.principalId.equals(principal.principalId).not(),))
          .go();
}
