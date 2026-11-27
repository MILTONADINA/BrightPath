// Row US-01.2 (BP-ATTENDANCE-CAPTURE-001): a stale roster is a typed conflict
// that keeps the local intent; a missing policy is refused honestly; the commit
// goes to the configured-session endpoint, never /attendance/records/bulk.
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/attendance/data/attendance_configured_commit.dart';
import 'package:brightpath/features/attendance/data/attendance_configured_roster.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_service.dart';

DioException _refusal(String code) {
  final options = RequestOptions(path: '/x');
  return DioException(
    requestOptions: options,
    type: DioExceptionType.badResponse,
    response: Response(
      requestOptions: options,
      statusCode: 409,
      data: {
        'error': {'code': code},
      },
    ),
  );
}

const _roster = ConfiguredAttendanceRoster(
  session: ConfiguredAttendanceSession(
    id: 'session-1',
    rosterVersion: 3,
    policyVersionId: 'policy-1',
    status: 'open',
  ),
  entries: [ConfiguredRosterEntry(learnerId: 'learner-1', status: 'UNMARKED')],
  enabledStatuses: ['present', 'absent'],
);

void main() {
  test('a stale roster is a typed conflict that keeps the local intent',
      () async {
    final paths = <String>[];
    final service = AttendanceSaveService.withDeps(
      post: (path, body) async {
        paths.add(path);
        throw _refusal('ATTENDANCE_ROSTER_CONFLICT');
      },
      isOnline: () => true,
    );
    final result = await service.save(
      roster: _roster,
      attendance: {'learner-1': 'absent'},
      intentId: 'intent-1',
    );
    expect(result.success, isFalse);
    expect(result.rosterConflict, isNotNull);
    expect(result.rosterConflict!.intentId, 'intent-1');
    expect(result.rosterConflict!.marks, {'learner-1': 'ABSENT'});
    expect(paths, ['/attendance/configured-sessions/session-1/commits']);
  });

  test('a lost response is retried with the same intent id', () async {
    final intents = <Object?>[];
    final service = AttendanceSaveService.withDeps(
      post: (path, body) async {
        intents.add(body['intent_id']);
        return {'effect_id': 'effect-1'};
      },
      isOnline: () => true,
    );
    for (var i = 0; i < 2; i++) {
      await service.save(
        roster: _roster,
        attendance: {'learner-1': 'present'},
        intentId: 'intent-1',
      );
    }
    expect(intents, ['intent-1', 'intent-1']);
  });

  test('no published policy is refused with a typed reason', () async {
    expect(
      loadConfiguredAttendanceRoster(
        get: (path, {query}) async => throw _refusal(
          'ATTENDANCE_POLICY_NOT_CONFIGURED',
        ),
        post: (path, body) async => fail('must not open a session'),
        classId: 'class-1',
        sessionDate: '2026-11-10',
        openIntentId: 'open-1',
      ),
      throwsA(
        isA<ConfiguredRosterRefusal>().having(
          (r) => r.code,
          'code',
          'ATTENDANCE_POLICY_NOT_CONFIGURED',
        ),
      ),
    );
  });

  test('the loaded roster keeps every learner UNMARKED with its versions',
      () async {
    final roster = await loadConfiguredAttendanceRoster(
      get: (path, {query}) async => path.endsWith('/roster')
          ? {
              'data': [
                {'learner_id': 'learner-1', 'status': 'UNMARKED'},
              ],
              'meta': {'limit': 100, 'hasMore': false, 'nextCursor': null},
            }
          : {
              'configuration': {
                'sessions': [
                  {'id': 'morning'},
                ],
                'statuses': ['PRESENT', 'ABSENT'],
              },
            },
      post: (path, body) async => {
        'id': 'session-1',
        'roster_version': 3,
        'policy_version_id': 'policy-1',
        'status': 'open',
      },
      classId: 'class-1',
      sessionDate: '2026-11-10',
      openIntentId: 'open-1',
    );
    expect(roster.entries.single.status, 'UNMARKED');
    expect(roster.session.rosterVersion, 3);
    expect(roster.enabledStatuses, ['present', 'absent']);
  });

  test('a roster conflict outcome is typed, not an error', () async {
    final outcome = await postAttendanceCommit(
      post: (path, body) async => throw _refusal('ATTENDANCE_ROSTER_CONFLICT'),
      intent: buildAttendanceCommitIntent(
        roster: _roster,
        attendance: {'learner-1': 'present'},
        intentId: 'intent-2',
      ),
    );
    expect(outcome, isA<AttendanceRosterConflict>());
  });
}
