import '../models/grade_scale.dart';

/// Decodes the canonical response envelope as one authoritative scale.
/// A partially malformed scale is rejected wholesale; silently retaining only
/// its valid bands changes the tenant's grade boundaries.
List<GradeScaleBand> decodeGradeScaleResponse(dynamic body) {
  final List<dynamic> rows;
  if (body is List) {
    rows = body;
  } else if (body is Map && body['success'] == true) {
    final data = body['data'];
    if (data is List) {
      rows = data;
    } else {
      throw const FormatException('Grade scale response has no data list');
    }
  } else {
    throw const FormatException('Grade scale response has no data list');
  }

  if (rows.isEmpty) return defaultGradeScaleBands;
  return List<GradeScaleBand>.unmodifiable(
    rows.map((raw) {
      if (raw is! Map) {
        throw const FormatException('Grade scale contains an invalid band');
      }
      return GradeScaleBand.fromJson(Map<String, dynamic>.from(raw));
    }),
  );
}
