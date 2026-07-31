import '../../../core/api/api_client.dart';
import '../../../core/api/self_scope.dart' show unwrapList;
import '../models/grade_entry.dart';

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
  final response = await api.get<dynamic>(
    '/grades/assessments/list',
    queryParameters: {'class_id': parentClassId},
  );
  return unwrapList(response.data)
      .map(AssessmentInfo.fromJson)
      .where(
        (assessment) =>
            assessment.parentClassId == null ||
            assessment.parentClassId == parentClassId,
      )
      .toList();
}
