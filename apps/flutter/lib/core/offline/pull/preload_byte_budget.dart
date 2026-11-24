import 'dart:convert';

/// Feature 69 FR-012 / FR-005 on the native client: the bytes stored for one
/// partition never exceed the descriptor's per-partition bound, so preload
/// cannot be used to exhaust storage.
///
/// Size is measured on each row's JSON encoding as received (not on transport
/// padding), before any local write. The page is charged only when it fits; a
/// page that would cross the bound is refused as a whole, so no partial page
/// is kept and content already committed stays intact.
class PreloadByteBudget {
  PreloadByteBudget(this.maxBytes);

  /// Server-declared per-partition bound; null means the descriptor declares
  /// no byte bound (row/page bounds still apply).
  final int? maxBytes;
  int _usedBytes = 0;

  int get usedBytes => _usedBytes;

  /// Exact stored size of one row.
  static int bytesOf(Map<String, dynamic> row) =>
      utf8.encode(jsonEncode(row)).length;

  /// Charges one page when it fits; returns false (charging nothing) when the
  /// bound would be crossed.
  bool admit(Iterable<Map<String, dynamic>> rows) {
    var pageBytes = 0;
    for (final row in rows) {
      pageBytes += bytesOf(row);
    }
    final bound = maxBytes;
    if (bound != null && _usedBytes + pageBytes > bound) return false;
    _usedBytes += pageBytes;
    return true;
  }
}
