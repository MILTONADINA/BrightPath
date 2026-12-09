// Row US-01.3 (BP-ATTENDANCE-BULK-001): with bulk disabled, nothing marks the
// remaining learners for the teacher. Save stays blocked while anyone is
// unmarked, and a partial set of marks is never completed with present.
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/attendance/data/attendance_configured_commit.dart';
import 'package:brightpath/features/attendance/data/attendance_configured_roster.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_bar.dart';

void main() {
  testWidgets('save is disabled while any learner is unmarked',
      (tester) async {
    var saves = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: AttendanceSaveBar(
            presentCount: 3,
            absentCount: 0,
            unmarkedCount: 1,
            isSaving: false,
            onSave: () => saves++,
          ),
        ),
      ),
    );
    final button = tester.widget<FilledButton>(find.byType(FilledButton));
    expect(button.onPressed, isNull);
    expect(find.textContaining('1 not marked'), findsOneWidget);
    expect(saves, 0);
  });

  test('a partial set of marks is refused, never completed with present', () {
    const roster = ConfiguredAttendanceRoster(
      session: ConfiguredAttendanceSession(
        id: 's1',
        rosterVersion: 1,
        policyVersionId: 'p1',
        status: 'open',
      ),
      entries: [
        ConfiguredRosterEntry(learnerId: 'l1', status: 'UNMARKED'),
        ConfiguredRosterEntry(learnerId: 'l2', status: 'UNMARKED'),
      ],
      enabledStatuses: ['present', 'absent'],
    );
    expect(
      () => buildAttendanceCommitIntent(
        roster: roster,
        attendance: {'l1': 'present'},
        intentId: 'i1',
      ),
      throwsStateError,
    );
  });

  test('a status the policy does not enable is refused', () {
    const roster = ConfiguredAttendanceRoster(
      session: ConfiguredAttendanceSession(
        id: 's1',
        rosterVersion: 1,
        policyVersionId: 'p1',
        status: 'open',
      ),
      entries: [ConfiguredRosterEntry(learnerId: 'l1', status: 'UNMARKED')],
      enabledStatuses: ['present'],
    );
    expect(
      () => buildAttendanceCommitIntent(
        roster: roster,
        attendance: {'l1': 'late'},
        intentId: 'i1',
      ),
      throwsStateError,
    );
  });
}
