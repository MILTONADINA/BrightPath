import 'package:brightpath/core/offline/sync_attendance_commit.dart';
import 'package:flutter_test/flutter_test.dart';

const _record = '40000000-0000-4000-8000-000000000004';
const _otherRecord = '90000000-0000-4000-8000-000000000009';

void main() {
  test('extracts one record id and the newest returned entry version', () {
    final anchor = attendanceReplayAnchorFromBulkResponse({
      'data': {
        'data': [
          {
            'attendance_record_id': _record,
            'updated_at': '2026-08-14T09:00:00.000Z',
          },
          {
            'attendance_record_id': _record,
            'updated_at': '2026-08-14T09:02:00.000Z',
          },
        ],
      },
    });

    expect(anchor, isNotNull);
    expect(anchor!.recordId, _record);
    expect(anchor.baseUpdatedAt, '2026-08-14T09:02:00.000Z');
  });

  test('accepts created_at when updated_at is absent', () {
    final anchor = attendanceReplayAnchorFromBulkResponse([
      {
        'attendance_record_id': _record,
        'created_at': '2026-08-14T09:03:00.000Z',
      },
    ]);

    expect(anchor?.recordId, _record);
    expect(anchor?.baseUpdatedAt, '2026-08-14T09:03:00.000Z');
  });

  test('rejects malformed or contradictory commit evidence', () {
    expect(attendanceReplayAnchorFromBulkResponse(null), isNull);
    expect(
      attendanceReplayAnchorFromBulkResponse({
        'data': [
          {
            'attendance_record_id': 'not-a-uuid',
            'updated_at': '2026-08-14T09:00:00.000Z',
          },
        ],
      }),
      isNull,
    );
    expect(
      attendanceReplayAnchorFromBulkResponse({
        'data': [
          {
            'attendance_record_id': _record,
            'updated_at': '2026-08-14T09:00:00.000Z',
          },
          {
            'attendance_record_id': _otherRecord,
            'updated_at': '2026-08-14T09:01:00.000Z',
          },
        ],
      }),
      isNull,
    );
  });
}
