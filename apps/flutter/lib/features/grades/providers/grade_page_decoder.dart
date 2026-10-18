/// Decodes a bare, enveloped, or interceptor-wrapped grade page.
List<Map<String, dynamic>> decodePaginatedGradeRows(dynamic body) {
  List<dynamic>? rows;
  if (body is List) rows = body;
  if (body is Map) {
    final data = body['data'];
    if (data is List) rows = data;
    if (data is Map && data['data'] is List) {
      rows = data['data'] as List;
    }
  }
  if (rows == null) {
    throw const FormatException('Grades response has no data list');
  }
  final decoded = <Map<String, dynamic>>[];
  for (final row in rows) {
    if (row is! Map) {
      throw const FormatException('Grades response contains an invalid row');
    }
    decoded.add(Map<String, dynamic>.from(row));
  }
  return decoded;
}

bool paginatedGradeHasMore(dynamic body) {
  if (body is! Map) return false;
  final directMeta = body['meta'];
  if (directMeta is Map && directMeta.containsKey('hasMore')) {
    return directMeta['hasMore'] == true;
  }
  final data = body['data'];
  return data is Map &&
      data['meta'] is Map &&
      (data['meta'] as Map)['hasMore'] == true;
}
