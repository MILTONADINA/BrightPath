import 'package:brightpath/features/grades/providers/grade_page_walker.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('loads every page while the canonical hasMore flag is true', () async {
    final requested = <int>[];
    final rows = await walkGradePages((page) async {
      requested.add(page);
      return {
        'data': {
          'data': [
            {'id': 'grade-$page'},
          ],
          'meta': {'hasMore': page == 1},
        },
      };
    });

    expect(requested, [1, 2]);
    expect(rows.map((row) => row['id']), ['grade-1', 'grade-2']);
  });
}
