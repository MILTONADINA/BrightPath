import 'grade_page_decoder.dart';

final class GradeRosterPage {
  final List<Map<String, dynamic>> rows;
  final bool hasMore;

  const GradeRosterPage({required this.rows, required this.hasMore});
}

/// A malformed successful student response is not an empty grade roster.
/// Throwing lets the grade-entry screen show its existing load error instead of
/// inviting a teacher to save an incomplete class.
GradeRosterPage decodeGradeRosterPage(dynamic body) => GradeRosterPage(
      rows: decodePaginatedGradeRows(body),
      hasMore: paginatedGradeHasMore(body),
    );
