import 'package:flutter/foundation.dart';

import '../../../core/api/api_client.dart';
import '../models/grade_entry.dart';

/// An existing server grade row for one student in the selected assessment:
/// the base version for 409 stale-write detection plus the recorded marks so
/// the entry screen can show what is already saved instead of blank rows.
class GradeBaseRow {
  final String updatedAt;
  final double? marks;
  final String? remarks;

  const GradeBaseRow({required this.updatedAt, this.marks, this.remarks});
}

/// F-023: fetches existing grade rows for [assessmentId] and returns a
/// `studentId → GradeBaseRow` map, so an offline grade edit can send the
/// loaded version as `_base_updated_at` (the backend rejects a stale write
/// with 409 instead of silently last-write-win) and the entry rows can be
/// hydrated with the marks already recorded server-side.
///
/// Best-effort: returns an empty map when no grades exist yet or the lookup
/// fails (a first offline create has no base version to compare against).
Future<Map<String, GradeBaseRow>> fetchGradeBaseVersions(
  ApiClient api,
  String assessmentId,
) async {
  try {
    final map = <String, GradeBaseRow>{};
    var page = 1;
    while (true) {
      final res = await api.get<dynamic>(
        '/grades',
        queryParameters: {
          'assessmentId': assessmentId,
          'limit': 100,
          'page': page,
        },
      );
      // GET /grades returns {data, meta} from the service, which the global
      // ResponseInterceptor may wrap again at body.data.
      for (final row in unwrapPaginatedGradeList(res.data)) {
        if (row is! Map<String, dynamic>) continue;
        final sid = row['student_id']?.toString();
        final updated = row['updated_at']?.toString();
        if (sid == null || updated == null) continue;
        map[sid] = GradeBaseRow(
          updatedAt: updated,
          // Prisma Decimal serializes as a string ("85.00"); accept both forms.
          marks: _asNum(row['marks_obtained'])?.toDouble(),
          remarks: row['remarks'] as String?,
        );
      }
      if (!_paginatedGradeHasMore(res.data)) break;
      page++;
    }
    return map;
  } catch (e) {
    debugPrint('[Grades] base-version fetch skipped: $e');
    return const {};
  }
}

/// Seeds roster [entries] with the marks already recorded server-side (from
/// [baseRows]) so a teacher reopening an assessment sees what exists instead
/// of blank fields they might unknowingly re-enter over.
void hydrateEntriesWithBaseRows(
  List<GradeEntryModel> entries,
  Map<String, GradeBaseRow> baseRows,
) {
  for (final e in entries) {
    final row = baseRows[e.studentId];
    if (row?.marks == null || e.marksObtained != null) continue;
    e.updateMarks(row!.marks);
    e.remarks ??= row.remarks;
  }
}

/// Unwraps a paginated grades body: bare list, single `{data: [...]}`
/// envelope, or the interceptor-wrapped `{success, data: {data: [...]}}`.
List<dynamic> unwrapPaginatedGradeList(dynamic body) {
  if (body is List) return body;
  if (body is Map) {
    final data = body['data'];
    if (data is List) return data;
    if (data is Map && data['data'] is List) return data['data'] as List;
  }
  return const <dynamic>[];
}

bool _paginatedGradeHasMore(dynamic body) {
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

num? _asNum(dynamic v) {
  if (v is num) return v;
  if (v is String) return num.tryParse(v);
  return null;
}
