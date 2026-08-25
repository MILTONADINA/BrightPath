import '../../../core/api/api_client.dart';
import '../../../core/api/snapshot_materialization_limit.dart';
import '../models/grade_entry.dart';
import 'grade_assessment_decoder.dart';

const _assessmentPageSize = 100;

/// Loads the relation-enriched assessment list after filtering in the backend.
///
/// Assessments store a parent `classes.id` under the legacy wire name
/// `class_section_id`. Supplying that id to the server applies the class filter
/// before its bounded `take`, while the defensive client filter rejects any
/// malformed row returned outside the requested class.
Future<List<AssessmentInfo>> loadGradeAssessmentsForClass(
  ApiClient api,
  String parentClassId, {
  int maxRows = defaultSnapshotMaterializationMaxRows,
}) async {
  return _loadGradeAssessments(
    api,
    parentClassId: parentClassId,
    maxRows: maxRows,
  );
}

Future<List<AssessmentInfo>> loadAllGradeAssessments(
  ApiClient api, {
  int maxRows = defaultSnapshotMaterializationMaxRows,
}) =>
    _loadGradeAssessments(api, maxRows: maxRows);

Future<List<AssessmentInfo>> _loadGradeAssessments(
  ApiClient api, {
  String? parentClassId,
  required int maxRows,
}) async {
  final assessments = <AssessmentInfo>[];
  var page = 1;
  while (true) {
    final response = await api.get<dynamic>(
      '/grades/assessments/list',
      queryParameters: {
        if (parentClassId != null) 'class_id': parentClassId,
        'page': page,
        'limit': _assessmentPageSize,
      },
    );
    final pageRows = decodeGradeAssessmentPage(response.data);
    assertSnapshotMaterializationWithinLimit(
      snapshotName: 'Grade assessment catalog',
      currentRows: assessments.length,
      incomingRows: pageRows.length,
      maxRows: maxRows,
    );
    assessments.addAll(pageRows);
    if (!_assessmentPageHasMore(response.data)) break;
    page++;
  }
  if (parentClassId == null) return assessments;
  return assessments
      .where(
        (assessment) =>
            assessment.parentClassId == null ||
            assessment.parentClassId == parentClassId,
      )
      .toList();
}

bool _assessmentPageHasMore(dynamic body) {
  if (body is! Map) return false;
  final directMeta = body['meta'];
  if (directMeta is Map && directMeta['hasMore'] == true) return true;
  final data = body['data'];
  return data is Map && data['meta'] is Map && data['meta']['hasMore'] == true;
}
