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
    final res = await api.get<dynamic>(
      '/grades',
      queryParameters: {'assessmentId': assessmentId, 'limit': 100},
    );
    // GET /grades returns {data, meta} from the service, which the global
    // ResponseInterceptor wraps AGAIN — the rows live at body.data.data. The
    // old single-level unwrap always saw a Map at body.data and returned
    // empty, so no base version was ever captured and offline stale grade
    // writes were silently last-write-wins instead of 409-detected.
    final list = unwrapPaginatedGradeList(res.data);
    final map = <String, GradeBaseRow>{};
    for (final row in list) {
      if (row is! Map<String, dynamic>) continue;
      final sid = row['student_id']?.toString();
      final updated = row['updated_at']?.toString();
      if (sid == null || updated == null) continue;
      map[sid] = GradeBaseRow(
        updatedAt: updated,
        // grades.marks_obtained is a Prisma Decimal — it JSON-serializes as a
        // STRING ("85.00"); accept both forms.
        marks: _asNum(row['marks_obtained'])?.toDouble(),
        remarks: row['remarks'] as String?,
      );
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

num? _asNum(dynamic v) {
  if (v is num) return v;
  if (v is String) return num.tryParse(v);
  return null;
}
