// FR-017 (BP-ATTENDANCE-SESSION-001; BP-BLUEPRINT-0053-R02-AC-001): the native
// register opens or selects exactly one configured session aggregate for a
// cohort, local day and configured_session_id of the published policy. Two
// same-day sessions stay distinct, a retry reuses the same open intent, nothing
// is guessed when the policy has none or several sessions, and the roster is
// read completely through its cursor.
import 'package:brightpath/features/attendance/data/attendance_configured_session.dart';
import 'package:brightpath/features/attendance/data/attendance_configured_roster.dart'
    show
        ConfiguredAttendanceRoster,
        ConfiguredAttendanceSession,
        ConfiguredRosterEntry;
import 'package:brightpath/features/attendance/screens/attendance_save_service.dart';
import 'package:flutter_test/flutter_test.dart';

const _class = '33333333-3333-4333-8333-333333333333';
const _policy = '55555555-5555-4555-8555-555555555555';
const _am = '77777777-7777-4777-8777-000000000001';
const _pm = '77777777-7777-4777-8777-000000000002';
const _a = '88888888-8888-4888-8888-888888888888';
const _b = '99999999-9999-4999-8999-999999999999';

ConfiguredGet _policyWith(List<String> sessions) =>
    (path, _) async => {
      'success': true,
      'data': {
        'id': _policy,
        'configuration': {
          'sessions': [
            for (final id in sessions) {'id': id},
          ],
          'statuses': ['PRESENT', 'ABSENT'],
        },
      },
    };

Map<String, dynamic> _sessionBody(String id, Map<String, dynamic> body) => {
  'success': true,
  'data': {
    'id': id,
    'cohort_id': body['cohort_id'],
    'configured_session_id': body['configured_session_id'],
    'session_date': body['session_date'],
    'policy_version_id': _policy,
    'roster_version': 2,
    'status': 'open',
  },
};

void main() {
  group('FR-017 choosing the configured session', () {
    test('uses the only configured session of the published policy', () async {
      expect(
        await resolveConfiguredSessionId(_policyWith(['morning'])),
        'morning',
      );
    });

    test(
      'never guesses between several sessions; a requested one must exist',
      () async {
        final get = _policyWith(['morning', 'afternoon']);
        expect(await resolveConfiguredSessionId(get), isNull);
        expect(
          await resolveConfiguredSessionId(get, requested: 'afternoon'),
          'afternoon',
        );
        expect(
          await resolveConfiguredSessionId(get, requested: 'evening'),
          isNull,
        );
      },
    );

    test('without a published policy nothing is opened (no default)', () async {
      Future<Object?> none(String _, Map<String, dynamic>? __) async => {
        'success': true,
        'data': null,
      };
      expect(await resolveConfiguredSessionId(none), isNull);
    });
  });

  group('FR-017 opening one aggregate', () {
    test(
      'two same-day sessions on one cohort are distinct aggregates',
      () async {
        final opened = <Map<String, dynamic>>[];
        Future<Object?> post(String path, Map<String, dynamic> body) async {
          opened.add(body);
          return _sessionBody(
            body['configured_session_id'] == 'morning' ? _am : _pm,
            body,
          );
        }

        final am = await openConfiguredSession(
          post,
          cohortId: _class,
          date: '2026-11-12',
          configuredSessionId: 'morning',
        );
        final pm = await openConfiguredSession(
          post,
          cohortId: _class,
          date: '2026-11-12',
          configuredSessionId: 'afternoon',
        );

        expect(am.id, isNot(pm.id));
        expect(opened[0]['intent_id'], isNot(opened[1]['intent_id']));
        expect(am.rosterVersion, 2);
        expect(am.policyVersionId, _policy);
      },
    );

    test('a retry of the same open reuses its intent; another day or session does not', () {
      final first = configuredOpenIntent(
        cohortId: _class,
        date: '2026-11-12',
        configuredSessionId: 'morning',
      );
      expect(
        configuredOpenIntent(
          cohortId: _class,
          date: '2026-11-12',
          configuredSessionId: 'morning',
        ),
        first,
      );
      expect(
        configuredOpenIntent(
          cohortId: _class,
          date: '2026-11-13',
          configuredSessionId: 'morning',
        ),
        isNot(first),
      );
      expect(
        configuredOpenIntent(
          cohortId: _class,
          date: '2026-11-12',
          configuredSessionId: 'afternoon',
        ),
        isNot(first),
      );
    });

    test(
      'sends the loaded local day as YYYY-MM-DD, never a timestamp',
      () async {
        Map<String, dynamic>? sent;
        await openConfiguredSession(
          (path, body) async {
            sent = body;
            return _sessionBody(_am, body);
          },
          cohortId: _class,
          date: '2026-11-12',
          configuredSessionId: 'morning',
        );
        expect(sent!['session_date'], '2026-11-12');
        expect(sent!['cohort_id'], _class);
      },
    );

    test(
      'a malformed session answer is refused, never treated as opened',
      () async {
        expect(
          () => openConfiguredSession(
            (_, __) async => {
              'data': {'id': 'x'},
            },
            cohortId: _class,
            date: '2026-11-12',
            configuredSessionId: 'morning',
          ),
          throwsStateError,
        );
        expect(ConfiguredSessionRef.fromBody({'data': null}), isNull);
      },
    );

    test('reads the complete roster through its cursor', () async {
      final calls = <Map<String, dynamic>?>[];
      Future<Object?> get(String path, Map<String, dynamic>? query) async {
        calls.add(query);
        final second = query?['after'] != null;
        return {
          'success': true,
          'data': {
            'data': [
              {'learner_id': second ? _b : _a, 'status': 'UNMARKED'},
            ],
            'meta': {
              'limit': 100,
              'hasMore': !second,
              'nextCursor': second ? null : _a,
            },
          },
        };
      }

      expect(await loadConfiguredRoster(get, _am), {_a, _b});
      expect(calls, hasLength(2));
      expect(calls[1]!['after'], _a);
    });
  });

  test(
    'offline, the native save opens nothing and says nothing was saved',
    () async {
      var requests = 0;
      final service = AttendanceSaveService.withDeps(
        post: (_, __) async {
          requests++;
          return null;
        },
        isOnline: () => false,
      );
      final result = await service.save(
        roster: const ConfiguredAttendanceRoster(
          session: ConfiguredAttendanceSession(
            id: _am,
            rosterVersion: 2,
            policyVersionId: _policy,
            status: 'open',
          ),
          entries: [ConfiguredRosterEntry(learnerId: _a, status: 'UNMARKED')],
          enabledStatuses: ['present', 'absent'],
        ),
        attendance: {_a: 'present'},
        intentId: '66666666-6666-4666-8666-666666666666',
      );
      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, attendanceOfflineSaveRefusedMessage);
      expect(requests, 0);
    },
  );
}
