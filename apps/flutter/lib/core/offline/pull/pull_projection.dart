/// What an approval lets this device keep of pulled server data (feature 57
/// FR-030). The values are the approver's to supply; this file invents none
/// (deny by default).
class ApprovedPullTable {
  const ApprovedPullTable({required this.columns, required this.maxRows});

  /// Top-level columns that may be stored. A column's whole value is stored,
  /// including anything nested under it.
  final Set<String> columns;

  /// Rows of this table one partition may hold.
  final int maxRows;
}

class PullProjectionApproval {
  const PullProjectionApproval({required this.tables, required this.maxBytes});

  /// The default: no dataset is approved, so nothing may be pulled or stored.
  const PullProjectionApproval.none()
      : tables = const {},
        maxBytes = 0;

  final Map<String, ApprovedPullTable> tables;

  /// Stored bytes one partition may hold, across its tables.
  final int maxBytes;

  /// A table is storable only when every part of its approval is present.
  Set<String> get supportedTables => {
        for (final MapEntry(:key, :value) in tables.entries)
          if (value.columns.isNotEmpty && value.maxRows > 0 && maxBytes > 0)
            key,
      };
}
