const defaultSnapshotMaterializationMaxRows = 5000;

/// A complete snapshot cannot be represented safely within its memory budget.
///
/// Callers must surface this failure or use a previously complete offline
/// snapshot. They must never publish the accumulated prefix as the whole set.
final class SnapshotMaterializationLimitExceeded implements Exception {
  final String snapshotName;
  final int maxRows;
  final int attemptedRows;

  const SnapshotMaterializationLimitExceeded({
    required this.snapshotName,
    required this.maxRows,
    required this.attemptedRows,
  });

  @override
  String toString() =>
      '$snapshotName exceeds the $maxRows-row snapshot ceiling '
      '($attemptedRows rows requested).';
}

/// Throws before [incomingRows] can grow a materialized snapshot past its cap.
void assertSnapshotMaterializationWithinLimit({
  required String snapshotName,
  required int currentRows,
  required int incomingRows,
  required int maxRows,
}) {
  if (currentRows < 0 || incomingRows < 0 || maxRows < 0) {
    throw ArgumentError('Snapshot row counts and ceiling must be non-negative');
  }
  if (incomingRows > maxRows - currentRows) {
    throw SnapshotMaterializationLimitExceeded(
      snapshotName: snapshotName,
      maxRows: maxRows,
      attemptedRows: currentRows + incomingRows,
    );
  }
}
