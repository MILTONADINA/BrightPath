import 'package:brightpath/features/attendance/screens/attendance_base_version.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_api_clients.dart';

void main() {
  test('malformed attendance envelope is unknown, never no prior record', () {
    final api = CannedGetApiClient()
      ..responseData = {
        'success': true,
        'data': {'unexpected': <Object>[]},
      };

    expect(
      fetchAttendanceBaseVersion(
        api,
        'class-1',
        calendarDay: '2026-08-22',
      ),
      throwsA(isA<FormatException>()),
    );
  });

  test('authoritative empty attendance list remains a genuine no-record result',
      () async {
    final api = CannedGetApiClient()
      ..responseData = {
        'success': true,
        'data': {'data': <Object>[]},
      };

    expect(
      await fetchAttendanceBaseVersion(
        api,
        'class-1',
        calendarDay: '2026-08-22',
      ),
      isNull,
    );
  });
}
