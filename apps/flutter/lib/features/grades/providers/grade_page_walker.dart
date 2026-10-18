import 'grade_page_decoder.dart';

typedef GradePageLoader = Future<dynamic> Function(int page);
const _gradeMaterializationLimit = 5000;

/// Exhausts a backend grade page sequence instead of silently accepting the
/// first 100-row page as a complete history.
Future<List<Map<String, dynamic>>> walkGradePages(GradePageLoader load) async {
  final rows = <Map<String, dynamic>>[];
  var page = 1;
  while (true) {
    final body = await load(page);
    final pageRows = decodePaginatedGradeRows(body);
    if (rows.length > _gradeMaterializationLimit - pageRows.length) {
      throw const FormatException(
        'Grades exceed the 5000-row snapshot ceiling',
      );
    }
    rows.addAll(pageRows);
    if (!paginatedGradeHasMore(body)) return rows;
    if (pageRows.isEmpty) {
      throw const FormatException(
        'Grades response reports another page after an empty page',
      );
    }
    page++;
  }
}
