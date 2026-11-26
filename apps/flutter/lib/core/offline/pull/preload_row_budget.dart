/// Feature 57 FR-001 (BP-OFFLINE-PRELOAD-001) on the native client: the rows
/// stored for one partition never exceed the descriptor's per-collection row
/// bound (`capacity.max_rows`), whatever the server actually sends.
///
/// Rows are counted across every page of one preload run, before any local
/// write. A page is charged only when every collection still fits; a page that
/// would cross a bound is refused as a whole. A collection with no declared
/// bound is limited by the page and byte bounds only.
class PreloadRowBudget {
  PreloadRowBudget(this.maxRows);

  /// Server-declared per-collection row bounds.
  final Map<String, int> maxRows;
  final Map<String, int> _used = {};

  int usedRows(String collection) => _used[collection] ?? 0;

  /// Charges one page when it fits; returns false (charging nothing) when a
  /// declared bound would be crossed.
  bool admit(Map<String, List<Object?>> page) {
    for (final entry in page.entries) {
      final bound = maxRows[entry.key];
      if (bound != null && usedRows(entry.key) + entry.value.length > bound) {
        return false;
      }
    }
    for (final entry in page.entries) {
      _used[entry.key] = usedRows(entry.key) + entry.value.length;
    }
    return true;
  }
}
