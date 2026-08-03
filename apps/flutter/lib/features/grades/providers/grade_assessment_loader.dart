import '../../../core/api/api_client.dart';
import '../models/grade_entry.dart';

const _assessmentPageSize = 100;

/// Loads the relation-enriched assessment list after filtering in the backend.
///
/// Assessments store a parent `classes.id` under the legacy wire name
/// `class_section_id`. Supplying that id to the server applies the class filter
/// before its bounded `take`, while the defensive client filter rejects any
/// malformed row returned outside the requested class.
Future<List<AssessmentInfo>> loadGradeAssessmentsForClass(
  ApiClient api,
  String parentClassId,
) async {
  final rows = <Map<String, dynamic>>[];
  var page = 1;
  while (true) {
    final response = await api.get<dynamic>(
      '/grades/assessments/list',
      queryParameters: {
        'class_id': parentClassId,
        'page': page,
        'limit': _assessmentPageSize,
      },
    );
    rows.addAll(_unwrapAssessmentPage(response.data));
    if (!_assessmentPageHasMore(response.data)) break;
    page++;
  }
  return rows
      .map(AssessmentInfo.fromJson)
      .where(
        (assessment) =>
            assessment.parentClassId == null ||
            assessment.parentClassId == parentClassId,
      )
      .toList();
}

List<Map<String, dynamic>> _unwrapAssessmentPage(dynamic body) {
  if (body is List) return body.cast<Map<String, dynamic>>();
  if (body is! Map) return const [];
  final data = body['data'];
  if (data is List) return data.cast<Map<String, dynamic>>();
  if (data is Map && data['data'] is List) {
    return (data['data'] as List).cast<Map<String, dynamic>>();
  }
  return const [];
}

bool _assessmentPageHasMore(dynamic body) {
  if (body is! Map) return false;
  final directMeta = body['meta'];
  if (directMeta is Map && directMeta['hasMore'] == true) return true;
  final data = body['data'];
  return data is Map && data['meta'] is Map && data['meta']['hasMore'] == true;
}
