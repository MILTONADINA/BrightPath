// FR-006 (BP-ATTENDANCE-COMMIT-001; FR-007; BP-ATTENDANCE-COMMIT-AC-001):
// the native register is saved as ONE complete configured-session aggregate
// with a stable intent_id, the base roster version and the policy version. A
// lost response keeps the same intent in the durable queue so replay targets
// the same aggregate; a stale roster is a typed conflict that keeps the marks;
// the refused per-status /attendance/records/bulk path is never used.
import 'package:brightpath/core/offline/sync_attendance_commit.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/attendance/data/attendance_configured_aggregate_commit.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_service.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

const _tenant = '11111111-1111-4111-8111-111111111111';
const _teacher = '44444444-4444-4444-8444-444444444444';
const _class = '33333333-3333-4333-8333-333333333333';
const _policy = '55555555-5555-4555-8555-555555555555';
const _session = '77777777-7777-4777-8777-777777777777';
const _a = AttendanceStudent(
  id: '88888888-8888-4888-8888-888888888888',
  name: 'A',
  admissionNumber: '1',
);
const _b = AttendanceStudent(
  id: '99999999-9999-4999-8999-999999999999',
  name: 'B',
  admissionNumber: '2',
);

DioException _lost(String path) => DioException(
  requestOptions: RequestOptions(path: path),
  type: DioExceptionType.connectionError,
);

DioException _refused(String path, int status, Map<String, dynamic> error) =>
    DioException(
      requestOptions: RequestOptions(path: path),
      type: DioExceptionType.badResponse,
      response: Response(
        requestOptions: RequestOptions(path: path),
        statusCode: status,
        data: {'success': false, 'error': error},
      ),
    );

class _Server {
  final posts = <String, List<Map<String, dynamic>>>{};
  final queued = <SyncOperation>[];
  List<String> roster = [_a.id, _b.id];
  Object? Function(String path, Map<String, dynamic> body)? onCommit;

  Future<Object?> get(String path, Map<String, dynamic>? query) async {
    if (path == '/attendance/policies/current') {
      return {
        'success': true,
        'data': {
          'id': _policy,
          'configuration': {
            'sessions': [
              {'id': 'morning'},
            ],
            'statuses': ['PRESENT', 'ABSENT', 'EXCUSED'],
          },
        },
      };
    }
    return {
      'success': true,
      'data': {
        'data': [
          for (final id in roster) {'learner_id': id, 'status': 'UNMARKED'},
        ],
        'meta': {'limit': 100, 'hasMore': false, 'nextCursor': null},
      },
    };
  }

  Future<Object?> post(String path, Map<String, dynamic> body) async {
    posts.putIfAbsent(path, () => []).add(body);
    if (path == '/attendance/configured-sessions') {
      return {
        'success': true,
        'data': {
          'id': _session,
          'configured_session_id': body['configured_session_id'],
          'session_date': body['session_date'],
          'policy_version_id': _policy,
          'roster_version': 3,
          'status': 'open',
        },
      };
    }
    final hook = onCommit;
    if (hook != null) return hook(path, body);
    return {
      'success': true,
      'data': {'effect_id': 'effect-1', 'intent_id': body['intent_id']},
    };
  }

  AttendanceSaveService service({bool online = true}) =>
      AttendanceSaveService.withDeps(
        apiPost: (_, __) async {},
        apiPostWithResponse: post,
        apiGet: get,
        isOnline: () => online,
        enqueueSync: (op) async => queued.add(op),
        tenantIdProvider: () => _tenant,
        userIdProvider: () => _teacher,
        loadedCalendarDay: '2026-11-12',
      );

  List<Map<String, dynamic>> get commits =>
      posts['/attendance/configured-sessions/$_session/commits'] ?? const [];
}

Future<AttendanceSaveResult> _save(
  _Server server, {
  Map<String, Object>? marks,
}) => server.service().save(
  classId: _class,
  students: const [_a, _b],
  attendance: marks ?? {_a.id: 'present', _b.id: 'absent'},
);

void main() {
  group('FR-006 one complete aggregate with a stable intent', () {
    test(
      'commits every learner once with the base roster and policy versions',
      () async {
        final server = _Server();
        final result = await _save(server);

        expect(result.success, isTrue);
        expect(result.effectId, 'effect-1');
        final body = server.commits.single;
        expect(body['base_roster_version'], 3);
        expect(body['policy_version_id'], _policy);
        expect(body['marks'], [
          {'learner_id': _a.id, 'status': 'PRESENT'},
          {'learner_id': _b.id, 'status': 'ABSENT'},
        ]);
        expect(server.posts.keys, isNot(contains('/attendance/records/bulk')));
        expect(
          server.posts.keys.where((p) => p.startsWith('/sync/record')),
          isEmpty,
        );
      },
    );

    test('the intent is stable per session and teacher, so a retry reaches the same aggregate', () async {
      final server = _Server();
      await _save(server);
      await _save(server);

      expect(server.commits, hasLength(2));
      expect(server.commits[0]['intent_id'], server.commits[1]['intent_id']);
      expect(
        server.commits[0]['intent_id'],
        configuredCommitIntent(sessionId: _session, userId: _teacher),
      );
      expect(
        configuredCommitIntent(sessionId: _session, userId: _tenant),
        isNot(server.commits[0]['intent_id']),
      );
    });

    test('a lost response keeps the same intent in the durable queue, never a new one', () async {
      final server = _Server()..onCommit = (path, _) => throw _lost(path);
      final result = await _save(server);

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      final op = server.queued.single;
      expect(op.table, attendanceConfiguredCommitTable);
      expect(op.id, server.commits.single['intent_id']);
      expect(op.entityId, _session);
      expect(op.data['intent_id'], server.commits.single['intent_id']);
      expect(op.data['base_roster_version'], 3);
      expect(op.data['policy_version_id'], _policy);
      expect(op.tenantId, _tenant);
      expect(op.userId, _teacher);
    });

    test('a stale roster is a typed conflict that keeps the marks and queues nothing', () async {
      final server = _Server()
        ..onCommit = (path, _) => throw _refused(path, 409, {
          'code': 'ATTENDANCE_ROSTER_CONFLICT',
          'message': 'roster changed',
          'details': {'base_roster_version': 3, 'current_roster_version': 4},
        });
      final result = await _save(server);

      expect(result.success, isFalse);
      expect(result.rosterConflict, isNotNull);
      expect(result.rosterConflict!.intentMarks, {
        _a.id: 'present',
        _b.id: 'absent',
      });
      expect(server.queued, isEmpty);
    });

    test('a learner added on the server is a conflict before any commit, never a default', () async {
      const added = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
      final server = _Server()..roster = [_a.id, _b.id, added];
      final result = await _save(server);

      expect(result.success, isFalse);
      expect(result.rosterConflict!.unmarkedLearners, {added});
      expect(server.commits, isEmpty);
    });

    test('another teacher already committed: refused, nothing overwritten or queued', () async {
      final server = _Server()
        ..onCommit = (path, _) => throw _refused(path, 409, {
          'code': 'ATTENDANCE_SESSION_COMMITTED',
          'message': 'This session is already committed',
        });
      final result = await _save(server);

      expect(result.success, isFalse);
      expect(result.errorMessage, contains('already committed'));
      expect(server.queued, isEmpty);
    });

    test('late has no configured status: refused before any request', () async {
      final server = _Server();
      final result = await _save(
        server,
        marks: {_a.id: 'late', _b.id: 'present'},
      );

      expect(result.success, isFalse);
      expect(server.posts, isEmpty);
    });

    test('the queued operation carries only the complete aggregate', () {
      final op = attendanceConfiguredCommitOperation(
        sessionId: _session,
        intentId: configuredCommitIntent(sessionId: _session, userId: _teacher),
        baseRosterVersion: 3,
        policyVersionId: _policy,
        marks: {_a.id: 'PRESENT'},
        tenantId: _tenant,
        userId: _teacher,
      );
      expect(isConfiguredCommit(op), isTrue);
      expect(op.data.keys.toSet(), {
        'session_id',
        'intent_id',
        'base_roster_version',
        'policy_version_id',
        'marks',
      });
      expect(
        () => attendanceConfiguredCommitOperation(
          sessionId: 'not-a-uuid',
          intentId: _session,
          baseRosterVersion: 1,
          policyVersionId: _policy,
          marks: const {},
          tenantId: _tenant,
          userId: _teacher,
        ),
        throwsStateError,
      );
    });
  });
}
