import '../../../core/api/api_client.dart';
import '../../../core/api/snapshot_materialization_limit.dart';
import '../models/grade_entry.dart';
import 'grade_base_versions.dart';
import 'grade_roster_page.dart';
import 'grade_section_resolver.dart';

const _rosterPageSize = 100;

/// Loads a complete class roster through the backend's bounded student pages.
///
/// A bare list is treated as one legacy page. The current backend envelope
/// exposes `meta.hasMore`, which drives subsequent page requests.
Future<List<Map<String, dynamic>>> loadCompleteGradeRoster(
  ApiClient api,
  String parentClassId, {
  int maxRows = defaultSnapshotMaterializationMaxRows,
}) async {
  final students = <Map<String, dynamic>>[];
  var page = 1;
  while (true) {
    final response = await api.get<dynamic>(
      '/students',
      queryParameters: {
        'class_id': parentClassId,
        'limit': _rosterPageSize,
        'page': page,
      },
    );
    final decoded = decodeGradeRosterPage(response.data);
    assertSnapshotMaterializationWithinLimit(
      snapshotName: 'Grade roster',
      currentRows: students.length,
      incomingRows: decoded.rows.length,
      maxRows: maxRows,
    );
    students.addAll(decoded.rows);
    if (!decoded.hasMore) break;
    page++;
  }
  return students;
}

Future<List<Map<String, dynamic>>> loadCompleteAssessmentRoster(
  ApiClient api,
  String assessmentId, {
  int maxRows = defaultSnapshotMaterializationMaxRows,
}) async {
  final rows = <Map<String, dynamic>>[];
  String? after;
  while (true) {
    final response = await api.get<dynamic>(
      '/teacher/assessments/$assessmentId/roster',
      queryParameters: {
        'limit': _rosterPageSize,
        if (after != null) 'after': after,
      },
    );
    final page = _assessmentRosterPage(response.data);
    assertSnapshotMaterializationWithinLimit(
      snapshotName: 'Grade assessment roster',
      currentRows: rows.length,
      incomingRows: page.$1.length,
      maxRows: maxRows,
    );
    rows.addAll(page.$1);
    if (!page.$2) break;
    final next = page.$3;
    if (next == null || next.isEmpty || next == after) {
      throw const FormatException('Grade roster continuation is invalid');
    }
    after = next;
  }
  return rows;
}

(List<Map<String, dynamic>>, bool, String?) _assessmentRosterPage(
  dynamic body,
) {
  dynamic current = body;
  for (var depth = 0; depth < 3; depth++) {
    if (current is Map && current['students'] is List) break;
    if (current is! Map || !current.containsKey('data')) {
      throw const FormatException('Invalid grade roster response');
    }
    current = current['data'];
  }
  if (current is! Map || current['students'] is! List) {
    throw const FormatException('Invalid grade roster response');
  }
  final rows = <Map<String, dynamic>>[
    for (final row in current['students'] as List)
      if (row is Map) Map<String, dynamic>.from(row),
  ];
  if (rows.length != (current['students'] as List).length) {
    throw const FormatException('Invalid grade roster row');
  }
  return (
    rows,
    current['hasMore'] == true,
    current['nextCursor']?.toString(),
  );
}

class LoadedGradeRoster {
  final List<GradeEntryModel> entries;
  final Map<String, String> sectionByStudent;

  const LoadedGradeRoster({
    required this.entries,
    required this.sectionByStudent,
  });
}

/// Fetches and prepares every row needed by the grade-entry screen.
Future<LoadedGradeRoster> prepareCompleteGradeRoster(
  ApiClient api,
  String parentClassId,
  double maxMarks, {
  String? assessmentId,
  String? assessmentTermId,
  Map<String, GradeBaseRow> baseRows = const {},
}) async {
  // GET /students supports a parent `class_id` filter and returns flat student
  // records. Pagination is exhausted before rows are mapped, so students past
  // the backend's 100-row page boundary remain gradeable.
  final roster = assessmentId == null
      ? await loadCompleteGradeRoster(api, parentClassId)
      : await loadCompleteAssessmentRoster(api, assessmentId);
  final entries = roster
      .map((row) => GradeEntryModel.fromJson(row, maxMarks: maxMarks))
      .toList();
  // Seed marks already recorded server-side; a blank re-open invited
  // unknowing re-entry over existing marks.
  hydrateEntriesWithBaseRows(entries, baseRows);
  final directSections = <String, String>{
    for (final row in roster)
      if (row['student_id'] != null && row['class_section_id'] != null)
        row['student_id'].toString(): row['class_section_id'].toString(),
  };
  return LoadedGradeRoster(
    entries: entries,
    sectionByStudent: directSections.isNotEmpty
        ? directSections
        : resolveGradeSectionsByStudent(
            roster,
            parentClassId,
            assessmentTermId: assessmentTermId,
          ),
  );
}
