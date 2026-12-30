// Row FR-002 (BP-ATTENDANCE-CAPTURE-001): deliberate per-learner capture on the
// native app. Every learner starts unmarked; a row tap, scroll or drag marks
// nothing; each enabled status is a labelled choice with a revert to unmarked;
// the commit carries intent, roster and policy versions; offline save refuses.
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/attendance/data/attendance_configured_commit.dart';
import 'package:brightpath/features/attendance/data/attendance_configured_roster.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_service.dart';
import 'package:brightpath/features/attendance/screens/attendance_student_row.dart';

const _student = AttendanceStudent(
  id: 'learner-1',
  name: 'Amina Okafor',
  admissionNumber: 'ADM-1',
);

ConfiguredAttendanceRoster _roster() => const ConfiguredAttendanceRoster(
      session: ConfiguredAttendanceSession(
        id: 'session-1',
        rosterVersion: 3,
        policyVersionId: 'policy-1',
        status: 'open',
      ),
      entries: [
        ConfiguredRosterEntry(learnerId: 'learner-1', status: 'UNMARKED'),
        ConfiguredRosterEntry(learnerId: 'learner-2', status: 'UNMARKED'),
      ],
      enabledStatuses: ['present', 'absent', 'excused'],
    );

Widget _row(String status, List<String> selected) => MaterialApp(
      home: Scaffold(
        body: ListView(
          children: [
            AttendanceStudentRow(
              student: _student,
              status: status,
              enabledStatuses: const ['present', 'absent', 'excused'],
              onStatusSelected: selected.add,
            ),
            const SizedBox(height: 2000),
          ],
        ),
      ),
    );

void main() {
  test('server UNMARKED maps to unmarked, never present', () {
    expect(appStatusFromWire('UNMARKED'), attendanceUnmarked);
    expect(appStatusFromWire('SOMETHING_NEW'), attendanceUnmarked);
  });

  testWidgets('a row tap, scroll or drag marks nothing', (tester) async {
    final selected = <String>[];
    await tester.pumpWidget(_row(attendanceUnmarked, selected));
    expect(find.text(attendanceNotMarkedLabel), findsOneWidget);
    await tester.tap(find.text('Amina Okafor'));
    await tester.drag(find.byType(ListView), const Offset(0, -300));
    await tester.pump();
    expect(selected, isEmpty);
  });

  testWidgets('each enabled status is a labelled choice, and a mark reverts',
      (tester) async {
    final selected = <String>[];
    await tester.pumpWidget(_row(attendanceUnmarked, selected));
    expect(find.byType(ChoiceChip), findsNWidgets(3));
    expect(find.bySemanticsLabel('Absent for Amina Okafor'), findsOneWidget);
    await tester.tap(find.widgetWithText(ChoiceChip, 'Absent'));
    expect(selected, ['absent']);

    await tester.pumpWidget(_row('absent', selected));
    await tester.tap(find.byTooltip('Clear mark for Amina Okafor'));
    expect(selected.last, attendanceUnmarked);
  });

  test('an unmarked learner refuses the commit intent', () {
    expect(
      () => buildAttendanceCommitIntent(
        roster: _roster(),
        attendance: {'learner-1': 'present', 'learner-2': attendanceUnmarked},
        intentId: 'intent-1',
      ),
      throwsStateError,
    );
  });

  test('the commit carries intent, roster version and policy version', () {
    final intent = buildAttendanceCommitIntent(
      roster: _roster(),
      attendance: {'learner-1': 'present', 'learner-2': 'absent'},
      intentId: 'intent-1',
    );
    expect(intent.toBody(), {
      'intent_id': 'intent-1',
      'base_roster_version': 3,
      'policy_version_id': 'policy-1',
      'marks': [
        {'learner_id': 'learner-1', 'status': 'PRESENT'},
        {'learner_id': 'learner-2', 'status': 'ABSENT'},
      ],
    });
  });

  test('offline save refuses explicitly and sends nothing', () async {
    var posts = 0;
    final service = AttendanceSaveService.withDeps(
      post: (path, body) async {
        posts++;
        return null;
      },
      isOnline: () => false,
    );
    final result = await service.save(
      roster: _roster(),
      attendance: {'learner-1': 'present', 'learner-2': 'absent'},
      intentId: 'intent-1',
    );
    expect(result.success, isFalse);
    expect(result.savedOffline, isFalse);
    expect(result.errorMessage, attendanceOfflineSaveRefusedMessage);
    expect(posts, 0);
  });
}
