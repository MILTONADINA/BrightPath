import '../../../core/api/api_client.dart';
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
  String parentClassId,
) async {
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
    students.addAll(decoded.rows);
    if (!decoded.hasMore) break;
    page++;
  }
  return students;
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
  String? assessmentTermId,
  Map<String, GradeBaseRow> baseRows = const {},
}) async {
  // GET /students supports a parent `class_id` filter and returns flat student
  // records. Pagination is exhausted before rows are mapped, so students past
  // the backend's 100-row page boundary remain gradeable.
  final roster = await loadCompleteGradeRoster(api, parentClassId);
  final entries = roster
      .map((row) => GradeEntryModel.fromJson(row, maxMarks: maxMarks))
      .toList();
  // Seed marks already recorded server-side; a blank re-open invited
  // unknowing re-entry over existing marks.
  hydrateEntriesWithBaseRows(entries, baseRows);
  return LoadedGradeRoster(
    entries: entries,
    sectionByStudent: resolveGradeSectionsByStudent(
      roster,
      parentClassId,
      assessmentTermId: assessmentTermId,
    ),
  );
}
