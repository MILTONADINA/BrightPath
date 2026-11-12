/// FR-007: the ONLY durable upload state a client may keep — an opaque,
/// non-authorizing reservation reference plus the acknowledged offset, bound
/// to the principal that created it so a tenant/principal switch purges it.
///
/// There is no field that could hold a URL, token or header. The Drift
/// implementation lives with the shared database (table snippet staged for
/// the integrator); preferences are never used for this structured data.
class FileUploadCheckpoint {
  const FileUploadCheckpoint({
    required this.reservationRef,
    required this.acknowledgedOffset,
    required this.tenantId,
    required this.principalId,
  });

  final String reservationRef;
  final int acknowledgedOffset;
  final String tenantId;
  final String principalId;

  FileUploadCheckpoint withOffset(int offset) => FileUploadCheckpoint(
    reservationRef: reservationRef,
    acknowledgedOffset: offset,
    tenantId: tenantId,
    principalId: principalId,
  );

  bool belongsTo(FileUploadPrincipal principal) =>
      tenantId == principal.tenantId && principalId == principal.principalId;
}

/// The authenticated principal of the current native session.
class FileUploadPrincipal {
  const FileUploadPrincipal({
    required this.tenantId,
    required this.principalId,
  });

  final String tenantId;
  final String principalId;
}

/// Durable checkpoint store (Drift-backed in the app).
abstract class FileUploadCheckpointStore {
  Future<void> save(FileUploadCheckpoint checkpoint);

  Future<FileUploadCheckpoint?> load(String reservationRef);

  Future<void> delete(String reservationRef);

  /// Purge every checkpoint not owned by [principal] (sign-out / switch).
  Future<void> purgeExcept(FileUploadPrincipal principal);
}
