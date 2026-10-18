import '../../../core/api/api_client.dart';
import 'grade_page_walker.dart';

/// Reads every page of a grade-history endpoint.
///
/// The backend caps each page at 100 rows. Stopping after the first page made
/// older grades disappear for staff, students, and parents whose history was
/// longer than that cap.
Future<List<Map<String, dynamic>>> fetchAllGradeHistoryPages(
  ApiClient api,
  String path,
) async {
  return walkGradePages((page) async {
    final response = await api.get<dynamic>(
      path,
      queryParameters: {'limit': 100, 'page': page},
    );
    return response.data;
  });
}
