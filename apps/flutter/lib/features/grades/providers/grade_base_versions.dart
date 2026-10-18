import 'package:flutter/foundation.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/snapshot_materialization_limit.dart';
import '../domain/grade_letter_display.dart';
import '../models/grade_entry.dart';
import 'grade_page_decoder.dart';

export 'grade_page_decoder.dart'
    show decodePaginatedGradeRows, paginatedGradeHasMore;

/// An existing server grade row for one student in the selected assessment:
/// the base version for 409 stale-write detection plus the recorded marks so
/// the entry screen can show what is already saved instead of blank rows.
class GradeBaseRow {
  final String updatedAt;
  final double? marks;
  final String? remarks;

  /// The letter the tenant's own grading scale assigned to [marks], exactly as
  /// the server stored it. Tenant scales are configurable (A may start at 80,
  /// and labels may read 'D1' or 'Dist'), so this letter can never be
  /// reconstructed locally from a global A-F percentage ladder.
  final String? letterGrade;

  const GradeBaseRow({
    required this.updatedAt,
    this.marks,
    this.remarks,
    this.letterGrade,
  });
}

/// F-023: fetches existing grade rows for [assessmentId] and returns a
/// `studentId → GradeBaseRow` map, so an offline grade edit can send the
/// loaded version as `_base_updated_at` (the backend rejects a stale write
/// with 409 instead of silently last-write-win) and the entry rows can be
/// hydrated with the marks already recorded server-side.
///
/// Returns an empty map only when no grades exist. A null result means the
/// paginated snapshot was incomplete and editing must fail closed.
Future<Map<String, GradeBaseRow>?> fetchGradeBaseVersions(
  ApiClient api,
  String assessmentId, {
  int maxRows = defaultSnapshotMaterializationMaxRows,
}) async {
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
      for (final row in decodePaginatedGradeRows(res.data)) {
        final sid = row['student_id']?.toString();
        final updated = row['updated_at']?.toString();
        if (sid == null || updated == null) continue;
        if (!map.containsKey(sid)) {
          assertSnapshotMaterializationWithinLimit(
            snapshotName: 'Grade base-version snapshot',
            currentRows: map.length,
            incomingRows: 1,
            maxRows: maxRows,
          );
        }
        map[sid] = GradeBaseRow(
          updatedAt: updated,
          // Prisma Decimal serializes as a string ("85.00"); accept both forms.
          marks: _asNum(row['marks_obtained'])?.toDouble(),
          remarks: row['remarks'] as String?,
          letterGrade: authoritativeGradeLetter(row['letter_grade']),
        );
      }
      if (!paginatedGradeHasMore(res.data)) break;
      page++;
    }
    return map;
  } on SnapshotMaterializationLimitExceeded {
    rethrow;
  } catch (e) {
    debugPrint('[Grades] base-version snapshot incomplete: $e');
    return null;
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
    // Adopt the server row verbatim. Recomputing the letter here applied the
    // global A-F ladder to grades the school's own scale had already labelled,
    // so a row saved as 'A' under an A>=80 scale re-opened as 'B' — and that
    // fabricated letter was then written into the offline snapshot.
    e.marksObtained = row!.marks;
    e.letterGrade = row.letterGrade;
    e.remarks ??= row.remarks;
  }
}

num? _asNum(dynamic v) {
  if (v is num) return v;
  if (v is String) return num.tryParse(v);
  return null;
}
