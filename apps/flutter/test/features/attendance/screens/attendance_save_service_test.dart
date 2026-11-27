// AttendanceSaveService against the configured-session commit
// (BP-ATTENDANCE-CAPTURE-001, feature 01 FR-002/FR-003). The legacy
// /sync/record/attendance_records body and its offline queue are gone: one
// complete roster intent is committed online, offline saves are refused, and
// a lost response keeps the marks for a retry with the SAME intent id.
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/attendance/data/attendance_configured_roster.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_service.dart';

const kSession = '44444444-4444-4444-8444-444444444444';
const kS1 = '11111111-1111-4111-8111-111111111111';
const kS2 = '22222222-2222-4222-8222-222222222222';
const kS3 = '33333333-3333-4333-8333-333333333333';
const kCommitPath = '/attendance/configured-sessions/$kSession/commits';

/// A pure connectivity drop (no server response).
DioException _connectionError() => DioException(
      requestOptions: RequestOptions(path: kCommitPath),
      type: DioExceptionType.connectionError,
      message: 'no network',
    );

/// A server HTTP rejection, optionally carrying a typed error code.
DioException _badResponse(int status, {String? code}) => DioException(
      requestOptions: RequestOptions(path: kCommitPath),
      type: DioExceptionType.badResponse,
      response: Response<dynamic>(
        statusCode: status,
        data: code == null
            ? null
            : {
                'error': {'code': code},
              },
        requestOptions: RequestOptions(path: kCommitPath),
      ),
      message: 'rejected',
    );

/// Records every commit POST and lets a test inject one failure.
class _PostRecorder {
  final List<({String path, Map<String, dynamic> body})> calls = [];
  Object? throwOnNext;

  Future<Object?> call(String path, Map<String, dynamic> body) async {
    calls.add((path: path, body: body));
    final t = throwOnNext;
    if (t != null) {
      throwOnNext = null;
      throw t;
    }
    return {'effect_id': 'effect-${calls.length}'};
  }
}

AttendanceSaveService _service(_PostRecorder api, {bool online = true}) =>
    AttendanceSaveService.withDeps(post: api.call, isOnline: () => online);

ConfiguredAttendanceRoster _roster(
  List<String> learners, {
  List<String> enabled = const ['present', 'absent', 'excused'],
}) =>
    ConfiguredAttendanceRoster(
      session: const ConfiguredAttendanceSession(
        id: kSession,
        rosterVersion: 7,
        policyVersionId: 'policy-1',
        status: 'open',
      ),
      entries: [
        for (final id in learners)
          ConfiguredRosterEntry(learnerId: id, status: 'UNMARKED'),
      ],
      enabledStatuses: enabled,
    );

String _learner(int index) =>
    '00000000-0000-4000-8000-${index.toRadixString(16).padLeft(12, '0')}';

List<Map<String, dynamic>> _marks(Map<String, dynamic> body) =>
    (body['marks'] as List).cast<Map<String, dynamic>>();

void main() {
  group('AttendanceSaveResult', () {
    test('success defaults to not offline', () {
      const result = AttendanceSaveResult(success: true);
      expect(result.success, isTrue);
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, isNull);
      expect(result.rosterConflict, isNull);
    });

    test('failure carries an errorMessage', () {
      const result = AttendanceSaveResult(
        success: false,
        errorMessage: 'Network error',
      );
      expect(result.success, isFalse);
      expect(result.errorMessage, 'Network error');
    });
  });

  group('AttendanceSaveService.save — online commit', () {
    test('an unloaded roster fails without posting', () async {
      final api = _PostRecorder();
      final result = await _service(api).save(
        roster: null,
        attendance: const {},
        intentId: 'intent-1',
      );
      expect(result.success, isFalse);
      expect(result.errorMessage, attendanceRosterNotLoadedMessage);
      expect(api.calls, isEmpty);
    });

    test('an empty roster fails without posting', () async {
      final api = _PostRecorder();
      final result = await _service(api).save(
        roster: _roster(const []),
        attendance: const {},
        intentId: 'intent-1',
      );
      expect(result.success, isFalse);
      expect(result.errorMessage, isNotNull);
      expect(api.calls, isEmpty);
    });

    test('a large roster is committed as one complete intent', () async {
      final api = _PostRecorder();
      final learners = [for (var i = 1; i <= 101; i++) _learner(i)];
      final result = await _service(api).save(
        roster: _roster(learners),
        attendance: {for (final id in learners) id: 'present'},
        intentId: 'intent-large',
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isFalse);
      expect(api.calls, hasLength(1));
      expect(api.calls.single.path, kCommitPath);
      final marks = _marks(api.calls.single.body);
      expect(marks, hasLength(101));
      expect(marks.first, {'learner_id': _learner(1), 'status': 'PRESENT'});
      expect(marks.last, {'learner_id': _learner(101), 'status': 'PRESENT'});
    });

    test('carries intent, roster version, policy version and every mark',
        () async {
      final api = _PostRecorder();
      final result = await _service(api).save(
        roster: _roster(const [kS1, kS2, kS3]),
        attendance: const {kS1: 'present', kS2: 'absent', kS3: 'excused'},
        intentId: 'intent-1',
      );

      expect(result.success, isTrue);
      expect(result.errorMessage, isNull);
      expect(api.calls.single.body, {
        'intent_id': 'intent-1',
        'base_roster_version': 7,
        'policy_version_id': 'policy-1',
        'marks': [
          {'learner_id': kS1, 'status': 'PRESENT'},
          {'learner_id': kS2, 'status': 'ABSENT'},
          {'learner_id': kS3, 'status': 'EXCUSED'},
        ],
      });
    });

    test('a learner with no mark refuses the save; nobody becomes absent',
        () async {
      final api = _PostRecorder();
      final result = await _service(api).save(
        roster: _roster(const [kS1, kS2, kS3]),
        attendance: const {kS1: 'present', kS2: 'absent'},
        intentId: 'intent-1',
      );
      expect(result.success, isFalse);
      expect(result.errorMessage, 'Mark every learner before saving.');
      expect(api.calls, isEmpty);
    });

    test('a status the policy does not enable is refused before posting',
        () async {
      final api = _PostRecorder();
      final result = await _service(api).save(
        roster: _roster(const [kS1], enabled: const ['present', 'absent']),
        attendance: const {kS1: 'excused'},
        intentId: 'intent-1',
      );
      expect(result.success, isFalse);
      expect(result.errorMessage, contains('not enabled'));
      expect(api.calls, isEmpty);
    });
  });

  group('AttendanceSaveService.save — offline is refused, never queued', () {
    test('offline refuses explicitly and sends nothing', () async {
      final api = _PostRecorder();
      final result = await _service(api, online: false).save(
        roster: _roster(const [kS1, kS2]),
        attendance: const {kS1: 'present', kS2: 'absent'},
        intentId: 'intent-1',
      );
      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, attendanceOfflineSaveRefusedMessage);
      expect(api.calls, isEmpty);
    });
  });

  group('AttendanceSaveService.save — connectivity drop', () {
    test('a lost response keeps the marks and is not reported as saved',
        () async {
      final api = _PostRecorder()..throwOnNext = _connectionError();
      final result = await _service(api).save(
        roster: _roster(const [kS1, kS2]),
        attendance: const {kS1: 'present', kS2: 'absent'},
        intentId: 'intent-1',
      );
      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, attendanceConnectionLostMessage);
      expect(api.calls, hasLength(1));
    });

    test('a retry after a lost response replays the same intent', () async {
      final api = _PostRecorder()..throwOnNext = _connectionError();
      final service = _service(api);
      final roster = _roster(const [kS1, kS2]);
      const marks = {kS1: 'present', kS2: 'absent'};

      await service.save(roster: roster, attendance: marks, intentId: 'i-1');
      final retry = await service.save(
          roster: roster, attendance: marks, intentId: 'i-1',);

      expect(retry.success, isTrue);
      expect(api.calls, hasLength(2));
      expect(api.calls.last.body, api.calls.first.body);
    });
  });

  group('AttendanceSaveService.save — server rejection surfaces', () {
    test('a 400 without a typed code surfaces a failure', () async {
      final api = _PostRecorder()..throwOnNext = _badResponse(400);
      final result = await _service(api).save(
        roster: _roster(const [kS1]),
        attendance: const {kS1: 'present'},
        intentId: 'intent-1',
      );
      expect(result.success, isFalse, reason: 'a rejection is not a success');
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, isNotNull);
    });

    test('a roster conflict keeps the intent for review', () async {
      final api = _PostRecorder()
        ..throwOnNext = _badResponse(409, code: 'ATTENDANCE_ROSTER_CONFLICT');
      final result = await _service(api).save(
        roster: _roster(const [kS1]),
        attendance: const {kS1: 'absent'},
        intentId: 'intent-1',
      );
      expect(result.success, isFalse);
      expect(result.errorMessage, attendanceRosterConflictMessage);
      expect(result.rosterConflict?.intentId, 'intent-1');
      expect(result.rosterConflict?.marks, {kS1: 'ABSENT'});
    });

    test('a typed refusal shows its teacher-facing message', () async {
      final api = _PostRecorder()
        ..throwOnNext = _badResponse(409, code: 'ATTENDANCE_SESSION_COMMITTED');
      final result = await _service(api).save(
        roster: _roster(const [kS1]),
        attendance: const {kS1: 'present'},
        intentId: 'intent-1',
      );
      expect(result.success, isFalse);
      expect(result.errorMessage, contains('already saved'));
    });

    test('a StateError from the transport surfaces as a failure', () async {
      final api = _PostRecorder()..throwOnNext = StateError('boom');
      final result = await _service(api).save(
        roster: _roster(const [kS1]),
        attendance: const {kS1: 'present'},
        intentId: 'intent-1',
      );
      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, 'boom');
    });
  });
}
