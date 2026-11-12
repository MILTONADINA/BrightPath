// Feature 01 FR-002 (BP-ATTENDANCE-CAPTURE-001): the online effect is one
// indivisible configured-session commit, and a lost response never becomes a
// partial or queued write: the marks stay on screen and a retry replays the
// SAME intent, so the server can deduplicate it.
import 'package:brightpath/features/attendance/data/attendance_configured_roster.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_service.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

const _session = '30000000-0000-4000-8000-000000000003';
const _presentStudent = '50000000-0000-4000-8000-000000000005';
const _absentStudent = '60000000-0000-4000-8000-000000000006';
const _commitPath = '/attendance/configured-sessions/$_session/commits';

const _roster = ConfiguredAttendanceRoster(
  session: ConfiguredAttendanceSession(
    id: _session,
    rosterVersion: 4,
    policyVersionId: 'policy-1',
    status: 'open',
  ),
  entries: [
    ConfiguredRosterEntry(learnerId: _presentStudent, status: 'UNMARKED'),
    ConfiguredRosterEntry(learnerId: _absentStudent, status: 'UNMARKED'),
  ],
  enabledStatuses: ['present', 'absent', 'excused'],
);

const _marks = {_presentStudent: 'present', _absentStudent: 'absent'};

void main() {
  test('the online effect is one indivisible full-roster request', () async {
    final posts = <Map<String, dynamic>>[];
    final result = await AttendanceSaveService.withDeps(
      post: (path, body) async {
        expect(path, _commitPath);
        posts.add(body);
        return {'effect_id': 'effect-1'};
      },
      isOnline: () => true,
    ).save(roster: _roster, attendance: _marks, intentId: 'intent-1');

    expect(result.success, isTrue);
    expect(posts, hasLength(1));
    expect(posts.single['marks'], [
      {'learner_id': _presentStudent, 'status': 'PRESENT'},
      {'learner_id': _absentStudent, 'status': 'ABSENT'},
    ]);
  });

  test('a lost atomic response is retried as exactly the same full roster',
      () async {
    final attempts = <Map<String, dynamic>>[];
    var dropNext = true;
    final service = AttendanceSaveService.withDeps(
      post: (path, body) async {
        attempts.add(Map<String, dynamic>.from(body));
        if (dropNext) {
          dropNext = false;
          throw DioException(
            requestOptions: RequestOptions(path: path),
            type: DioExceptionType.connectionError,
          );
        }
        return {'effect_id': 'effect-1'};
      },
      isOnline: () => true,
    );

    final lost =
        await service.save(roster: _roster, attendance: _marks, intentId: 'i');
    expect(lost.success, isFalse);
    expect(lost.savedOffline, isFalse);
    expect(lost.errorMessage, attendanceConnectionLostMessage);

    final retried =
        await service.save(roster: _roster, attendance: _marks, intentId: 'i');
    expect(retried.success, isTrue);
    expect(attempts, hasLength(2));
    expect(attempts.last, attempts.first);
    expect(attempts.first['intent_id'], 'i');
  });
}
