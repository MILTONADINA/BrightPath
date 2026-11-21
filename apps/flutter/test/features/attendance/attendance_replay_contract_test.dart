// INV-CONTRACT-014 — falsifier "accepting 501 attendance entries for a replay
// DTO capped at 500".
//
// The offline attendance payload is capped at 500 entries. A roster above the
// cap was acknowledged as saved offline and then refused by every replay, so
// the capture guard and the payload builder must both refuse it before any
// save is reported. This is the roster-size half of the replay contract; the
// pagination half (a truncated roster is the other poison shape) is covered by
// attendance_roster_pagination_test.dart.

import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_guard.dart';

String _uuid(int i) =>
    '00000000-0000-4000-8000-${i.toString().padLeft(12, '0')}';

Map<String, String> _roster(int count) => {
      for (var i = 0; i < count; i++) _uuid(i): 'present',
    };

void main() {
  test('the capture guard refuses a roster above the replay cap', () {
    expect(attendanceSaveRosterError(0), isNotNull);
    expect(attendanceSaveRosterError(500), isNull);
    final overCap = attendanceSaveRosterError(501);
    expect(overCap, isNotNull);
    expect(overCap, contains('$attendanceReplayEntryLimit'));
  });

  test('the replay payload carries every entry at the cap and refuses 501',
      () {
    final atCap = SyncPayloads.attendanceOp(
      classId: 'class-1',
      date: '2026-08-14',
      studentStatuses: _roster(500),
      tenantId: 'tenant-1',
    );
    expect(atCap.data['entries'] as List<dynamic>, hasLength(500));

    expect(
      () => SyncPayloads.attendanceOp(
        classId: 'class-1',
        date: '2026-08-14',
        studentStatuses: _roster(501),
        tenantId: 'tenant-1',
      ),
      throwsA(isA<ArgumentError>()),
    );
  });
}
