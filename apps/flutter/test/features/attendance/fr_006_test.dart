// FR-006 (BP-ATTENDANCE-COMMIT-001; FR-007; BP-ATTENDANCE-COMMIT-AC-001):
// the register is saved as ONE complete configured-session aggregate with a
// stable intent_id, the base roster version and the policy version. A lost
// response is never reported as saved and its durable intent keeps the same
// id, so replay targets the same aggregate; a stale roster is a typed conflict
// that keeps the marks; the refused per-status /attendance/records/bulk path
// is never used.
//
// The screen wiring is feature 01's (online-only, offline save refused), so
// these tests drive feature 31's commit library directly.
import 'package:brightpath/core/offline/sync_attendance_commit.dart';
import 'package:brightpath/features/attendance/data/attendance_configured_aggregate_commit.dart';
import 'package:brightpath/features/attendance/data/attendance_configured_session.dart';
import 'package:brightpath/features/attendance/screens/attendance_roster_conflict_model.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

const _tenant = '11111111-1111-4111-8111-111111111111';
const _teacher = '44444444-4444-4444-8444-444444444444';
const _class = '33333333-3333-4333-8333-333333333333';
const _policy = '55555555-5555-4555-8555-555555555555';
const _session = '77777777-7777-4777-8777-777777777777';
const _a = '88888888-8888-4888-8888-888888888888';
const _b = '99999999-9999-4999-8999-999999999999';

DioException _lost(String path) => DioException(
      requestOptions: RequestOptions(path: path),
      type: DioExceptionType.connectionError,
    );

DioException _refused(String path, int status, Map<String, dynamic> error) =>
    DioException(
      requestOptions: RequestOptions(path: path),
      type: DioExceptionType.badResponse,
      response: Response<dynamic>(
        requestOptions: RequestOptions(path: path),
        statusCode: status,
        data: {'success': false, 'error': error},
      ),
    );

class _Server {
  final posts = <String, List<Map<String, dynamic>>>{};
  List<String> roster = [_a, _b];
  Object? Function(String path, Map<String, dynamic> body)? onCommit;

  Future<Object?> get(String path, Map<String, dynamic>? query) async => {
        'success': true,
        'data': {
          'data': [
            for (final id in roster) {'learner_id': id, 'status': 'UNMARKED'},
          ],
          'meta': {'limit': 100, 'hasMore': false, 'nextCursor': null},
        },
      };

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

  Future<ConfiguredSessionRef> open() => openConfiguredSession(
        post,
        cohortId: _class,
        date: '2026-11-12',
        configuredSessionId: 'morning',
      );

  List<Map<String, dynamic>> get commits =>
      posts['/attendance/configured-sessions/$_session/commits'] ?? const [];
}

String _intent() =>
    configuredCommitIntent(sessionId: _session, userId: _teacher);

/// Opens the session and commits [local] once with the stable intent.
Future<ConfiguredCommitOutcome> _commit(
  _Server server, {
  Map<String, String> local = const {_a: 'present', _b: 'absent'},
}) async {
  final session = await server.open();
  return commitConfiguredAggregate(
    server.post,
    session: session,
    intentId: _intent(),
    classId: _class,
    localMarks: local,
    commitMarks: configuredCommitMarks(local)!,
  );
}

void main() {
  group('FR-006 one complete aggregate with a stable intent', () {
    test(
      'commits every learner once with the base roster and policy versions',
      () async {
        final server = _Server();
        final outcome = await _commit(server);

        expect(outcome, isA<ConfiguredCommitted>());
        expect((outcome as ConfiguredCommitted).effectId, 'effect-1');
        final body = server.commits.single;
        expect(body['base_roster_version'], 3);
        expect(body['policy_version_id'], _policy);
        expect(body['marks'], [
          {'learner_id': _a, 'status': 'PRESENT'},
          {'learner_id': _b, 'status': 'ABSENT'},
        ]);
        expect(server.posts.keys, isNot(contains('/attendance/records/bulk')));
        expect(
          server.posts.keys.where((p) => p.startsWith('/sync/record')),
          isEmpty,
        );
      },
    );

    test(
        'the intent is stable per session and teacher, so a retry reaches '
        'the same aggregate', () async {
      final server = _Server();
      await _commit(server);
      await _commit(server);

      expect(server.commits, hasLength(2));
      expect(server.commits[0]['intent_id'], server.commits[1]['intent_id']);
      expect(server.commits[0]['intent_id'], _intent());
      expect(
        configuredCommitIntent(sessionId: _session, userId: _tenant),
        isNot(server.commits[0]['intent_id']),
      );
    });

    test(
        'a lost response is indeterminate, never saved, and its durable '
        'intent keeps the same id', () async {
      final server = _Server()..onCommit = (path, _) => throw _lost(path);
      final outcome = await _commit(server);

      expect(outcome, isA<ConfiguredCommitIndeterminate>());
      final op = attendanceConfiguredCommitOperation(
        sessionId: _session,
        intentId: server.commits.single['intent_id'] as String,
        baseRosterVersion: 3,
        policyVersionId: _policy,
        marks: configuredCommitMarks(const {_a: 'present', _b: 'absent'})!,
        tenantId: _tenant,
        userId: _teacher,
      );
      expect(op.table, attendanceConfiguredCommitTable);
      expect(op.id, server.commits.single['intent_id']);
      expect(op.entityId, _session);
      expect(op.data['intent_id'], server.commits.single['intent_id']);
      expect(op.data['base_roster_version'], 3);
      expect(op.data['policy_version_id'], _policy);
      expect(op.tenantId, _tenant);
      expect(op.userId, _teacher);
    });

    test('a stale roster is a typed conflict that keeps the marks', () async {
      final server = _Server()
        ..onCommit = (path, _) => throw _refused(path, 409, {
              'code': 'ATTENDANCE_ROSTER_CONFLICT',
              'message': 'roster changed',
              'details': {
                'base_roster_version': 3,
                'current_roster_version': 4,
              },
            });
      final outcome = await _commit(server);

      expect(outcome, isA<ConfiguredRosterConflict>());
      expect((outcome as ConfiguredRosterConflict).conflict.intentMarks, {
        _a: 'present',
        _b: 'absent',
      });
    });

    test(
        'a learner added on the server is UNMARKED in the conflict, '
        'never a default', () async {
      const added = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
      final server = _Server()..roster = [_a, _b, added];
      final current = await loadConfiguredRoster(server.get, _session);
      final conflict = AttendanceRosterConflict(
        intentId: _intent(),
        classId: _class,
        date: '2026-11-12',
        intentMarks: const {_a: 'present', _b: 'absent'},
        serverRoster: current,
      );

      expect(conflict.unmarkedLearners, {added});
      expect(conflict.canCommitAgainst(conflict.intentMarks), isFalse);
      expect(server.commits, isEmpty);
    });

    test('another teacher already committed: refused, nothing overwritten',
        () async {
      final server = _Server()
        ..onCommit = (path, _) => throw _refused(path, 409, {
              'code': 'ATTENDANCE_SESSION_COMMITTED',
              'message': 'This session is already committed',
            });
      final outcome = await _commit(server);

      expect(outcome, isA<ConfiguredCommitRefused>());
      final refused = outcome as ConfiguredCommitRefused;
      expect(refused.code, 'ATTENDANCE_SESSION_COMMITTED');
      expect(refused.message, contains('already committed'));
    });

    test('late has no configured status: refused before any request', () {
      final server = _Server();
      expect(configuredCommitMarks(const {_a: 'late', _b: 'present'}), isNull);
      expect(server.posts, isEmpty);
    });

    test('the queued operation carries only the complete aggregate', () {
      final op = attendanceConfiguredCommitOperation(
        sessionId: _session,
        intentId: _intent(),
        baseRosterVersion: 3,
        policyVersionId: _policy,
        marks: const {_a: 'PRESENT'},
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
