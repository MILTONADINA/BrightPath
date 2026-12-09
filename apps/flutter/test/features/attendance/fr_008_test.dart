// FR-008 (BP-ATTENDANCE-COMMIT-001; BP-BLUEPRINT-0473-R04-AC-001,
// BP-BLUEPRINT-0524-R02-AC-001): an offline replay after a roster change is a
// typed roster conflict that preserves the intent and never defaults missing
// learners; course capture without a queue bound or custody rule refuses before
// any saved UI; lock, repair and loss are explicit states and another
// principal's data is never shown.
import 'package:brightpath/features/attendance/screens/attendance_capture_custody.dart';
import 'package:brightpath/features/attendance/screens/attendance_roster_conflict.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

const _a = '11111111-1111-4111-8111-111111111111';
const _b = '22222222-2222-4222-8222-222222222222';
const _c = '33333333-3333-4333-8333-333333333333';

AttendanceRosterConflict? _parse(Object? body) =>
    AttendanceRosterConflict.fromServerError(
      body,
      intentId: 'intent-1',
      classId: 'class-1',
      date: '2026-11-12',
      intentMarks: {_a: 'present', _b: 'absent'},
    );

const _conflictBody = {
  'code': 'ATTENDANCE_ROSTER_CONFLICT',
  'message': 'The session roster changed',
  'details': {
    'roster_learner_ids': [_a, _c],
  },
};

Widget _app(Widget child) => MaterialApp(home: Scaffold(body: child));

AttendanceIntentSignals _signals({
  bool owner = true,
  bool storage = true,
  bool migration = true,
  bool present = true,
  bool conflict = false,
}) => AttendanceIntentSignals(
  ownerMatchesSession: owner,
  storageWritable: storage,
  migrationComplete: migration,
  intentPresent: present,
  rosterConflict: conflict,
);

void main() {
  group('FR-008 typed roster conflict', () {
    test('parses only the typed roster-conflict code', () {
      expect(_parse(_conflictBody), isNotNull);
      expect(_parse({'error': _conflictBody}), isNotNull);
      expect(_parse({'code': 'ATTENDANCE_POLICY_CONFLICT'}), isNull);
      expect(_parse('timeout'), isNull);
    });

    test(
      'preserves the intent exactly and never defaults a missing learner',
      () {
        final conflict = _parse(_conflictBody)!;
        expect(conflict.intentMarks, {_a: 'present', _b: 'absent'});
        expect(conflict.unmarkedLearners, {_c});
        expect(conflict.removedLearners, {_b});
        expect(conflict.intentMarks.containsKey(_c), isFalse);
        expect(
          () => conflict.intentMarks[_c] = 'present',
          throwsUnsupportedError,
        );
      },
    );

    test(
      'cannot commit until every current learner is marked deliberately',
      () {
        final conflict = _parse(_conflictBody)!;
        expect(conflict.canCommitAgainst({_a: 'present'}), isFalse);
        expect(
          conflict.canCommitAgainst({_a: 'present', _c: 'absent'}),
          isTrue,
        );
      },
    );

    test('without the current roster nothing can be committed', () {
      final conflict = _parse({'code': 'ATTENDANCE_ROSTER_CONFLICT'})!;
      expect(conflict.serverRoster, isNull);
      expect(conflict.canCommitAgainst({_a: 'present', _b: 'absent'}), isFalse);
    });

    testWidgets('the conflict screen lists new learners as unmarked', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app(
          AttendanceRosterConflictView(
            state: AttendanceIntentState.conflict,
            conflict: _parse(_conflictBody),
            onReview: () {},
            onKeep: () {},
          ),
        ),
      );
      expect(
        find.byKey(const Key('attendance-conflict-unmarked-$_c')),
        findsOneWidget,
      );
      expect(
        find.byKey(const Key('attendance-conflict-removed-$_b')),
        findsOneWidget,
      );
    });
  });

  group('FR-008 explicit lock, repair and loss states', () {
    test('ownership is checked first: another principal is always locked', () {
      expect(
        attendanceIntentState(_signals(owner: false, conflict: true)),
        AttendanceIntentState.locked,
      );
      expect(
        attendanceIntentState(_signals(present: false)),
        AttendanceIntentState.lost,
      );
      expect(
        attendanceIntentState(_signals(storage: false)),
        AttendanceIntentState.repair,
      );
      expect(
        attendanceIntentState(_signals(migration: false)),
        AttendanceIntentState.repair,
      );
      expect(
        attendanceIntentState(_signals(conflict: true)),
        AttendanceIntentState.conflict,
      );
      expect(attendanceIntentState(_signals()), isNull);
    });

    testWidgets('a locked intent shows no learner data even if given some', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app(
          AttendanceRosterConflictView(
            state: AttendanceIntentState.locked,
            conflict: _parse(_conflictBody),
            learnerNames: const {_a: 'Amina', _c: 'Chiku'},
          ),
        ),
      );
      expect(find.text('• Amina'), findsNothing);
      expect(find.textContaining('Kept marks'), findsNothing);
      expect(find.byType(FilledButton), findsNothing);
    });
  });

  group('FR-008 custody rule before any saved UI', () {
    test('course capture without a bound or custody rule refuses', () {
      expect(
        attendanceCaptureCustodyError(AttendanceCaptureKind.courseSession),
        contains('Nothing was saved'),
      );
    });

    test('the class register declares its bound and custody rule', () {
      final custody =
          attendanceCaptureCustody[AttendanceCaptureKind.classRegister]!;
      expect(custody.isComplete, isTrue);
      expect(
        attendanceCaptureCustodyError(AttendanceCaptureKind.classRegister),
        isNull,
      );
    });

    test('a custody entry missing either part is incomplete', () {
      expect(
        const AttendanceCaptureCustody(queueBound: 10).isComplete,
        isFalse,
      );
      expect(
        const AttendanceCaptureCustody(custodyRule: 'x').isComplete,
        isFalse,
      );
    });
  });
}
