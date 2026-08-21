final class AttendanceRosterPage {
  final List<Map<String, dynamic>> rows;
  final bool hasMore;

  const AttendanceRosterPage({required this.rows, required this.hasMore});
}

/// Strictly decodes the backend's roster page. A wrong-shaped successful
/// response is not an empty class; treating it as one lets an empty save report
/// success without writing a single attendance record.
AttendanceRosterPage decodeAttendanceRosterPage(dynamic body) {
  dynamic rawRows;
  dynamic meta;
  if (body is List) {
    rawRows = body;
  } else if (body is Map) {
    final data = body['data'];
    if (data is List) {
      rawRows = data;
      meta = body['meta'];
    } else if (data is Map && data['data'] is List) {
      rawRows = data['data'];
      meta = data['meta'];
    }
  }
  if (rawRows is! List) {
    throw const FormatException('Student roster response has no data list');
  }
  final rows = <Map<String, dynamic>>[];
  for (final raw in rawRows) {
    if (raw is! Map) {
      throw const FormatException('Student roster contains an invalid row');
    }
    rows.add(Map<String, dynamic>.from(raw));
  }
  return AttendanceRosterPage(
    rows: rows,
    hasMore: meta is Map && meta['hasMore'] == true,
  );
}
