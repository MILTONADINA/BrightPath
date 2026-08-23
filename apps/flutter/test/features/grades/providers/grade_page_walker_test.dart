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

  test('refuses an exhaustive grade snapshot above the fixed ceiling', () async {
    var calls = 0;
    final future = walkGradePages((page) async {
      calls++;
      return {
        'data': {
          'data': [
            for (var index = 0; index < 100; index++)
              {'id': 'grade-$page-$index'},
          ],
          'meta': {'hasMore': page < 51},
        },
      };
    });

    await expectLater(future, throwsFormatException);
    expect(calls, 51);
  });
}
