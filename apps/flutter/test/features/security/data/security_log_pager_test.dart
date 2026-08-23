import 'package:brightpath/features/security/data/security_log_pager.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('refuses an all-history snapshot above the fixed ceiling', () async {
    var calls = 0;
    final future = loadAllSecurityLogRows(
      responseName: 'Security events',
      fetchPage: (page, limit) async {
        calls++;
        return {
          'data': [
            for (var index = 0; index < limit; index++)
              {'id': 'event-$index'},
          ],
          'meta': {'total': 5001, 'page': page, 'limit': limit},
        };
      },
    );

    await expectLater(
      future,
      throwsA(
        isA<FormatException>().having(
          (error) => error.message,
          'message',
          contains('snapshot ceiling'),
        ),
      ),
    );
    expect(calls, 1);
  });
}
