// AttendanceStudentRow after feature 01 FR-002 (deliberate per-learner
// capture) and feature 40 FR-018 (semantic status badge): only a status chip
// marks, the clear button reverts to unmarked, and the current status is shown
// as icon plus text, never by colour or text styling alone.
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/ux/semantic_status_badge.dart';
import 'package:brightpath/features/attendance/screens/attendance_student_row.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';

void main() {
  const student = AttendanceStudent(
    id: 'stu-1',
    name: 'Alice Mwangi',
    admissionNumber: 'ADM-001',
  );

  Widget buildRow({
    AttendanceStudent? s,
    String status = 'present',
    ValueChanged<String>? onStatusSelected,
  }) {
    return MaterialApp(
      home: Scaffold(
        body: AttendanceStudentRow(
          student: s ?? student,
          status: status,
          enabledStatuses: const ['present', 'absent', 'excused'],
          onStatusSelected: onStatusSelected ?? (_) {},
        ),
      ),
    );
  }

  Finder badge(String label) => find.widgetWithText(SemanticStatusBadge, label);

  group('AttendanceStudentRow', () {
    testWidgets('renders without exception', (tester) async {
      await tester.pumpWidget(buildRow());
      expect(find.byType(AttendanceStudentRow), findsOneWidget);
    });

    testWidgets('displays student name', (tester) async {
      await tester.pumpWidget(buildRow());
      expect(find.text('Alice Mwangi'), findsOneWidget);
    });

    testWidgets('shows a Present badge when present', (tester) async {
      await tester.pumpWidget(buildRow(status: 'present'));
      expect(badge('Present'), findsOneWidget);
      expect(badge('Absent'), findsNothing);
    });

    testWidgets('shows an Absent badge when absent', (tester) async {
      await tester.pumpWidget(buildRow(status: 'absent'));
      expect(badge('Absent'), findsOneWidget);
      expect(badge('Present'), findsNothing);
    });

    testWidgets('preserves valid non-present attendance statuses',
        (tester) async {
      await tester.pumpWidget(buildRow(status: 'late'));
      expect(badge('Late'), findsOneWidget);
      expect(badge('Absent'), findsNothing);

      await tester.pumpWidget(buildRow(status: 'excused'));
      expect(badge('Excused'), findsOneWidget);
      expect(badge('Absent'), findsNothing);
    });

    testWidgets('an unmarked learner shows Not marked and no clear button',
        (tester) async {
      await tester.pumpWidget(buildRow(status: attendanceUnmarked));
      expect(badge(attendanceNotMarkedLabel), findsOneWidget);
      expect(find.byTooltip('Clear mark for Alice Mwangi'), findsNothing);
    });

    testWidgets('a tap on the row marks nothing', (tester) async {
      final selected = <String>[];
      await tester.pumpWidget(
        buildRow(status: attendanceUnmarked, onStatusSelected: selected.add),
      );
      await tester.tap(find.text('Alice Mwangi'));
      expect(selected, isEmpty);
    });

    testWidgets('selecting a status chip marks that status', (tester) async {
      final selected = <String>[];
      await tester.pumpWidget(
        buildRow(status: 'present', onStatusSelected: selected.add),
      );
      await tester.tap(find.widgetWithText(ChoiceChip, 'Absent'));
      expect(selected, ['absent']);
    });

    testWidgets('the clear button reverts the learner to unmarked',
        (tester) async {
      final selected = <String>[];
      await tester.pumpWidget(
        buildRow(status: 'absent', onStatusSelected: selected.add),
      );
      await tester.tap(find.byTooltip('Clear mark for Alice Mwangi'));
      expect(selected, [attendanceUnmarked]);
    });

    testWidgets('absence is shown by the badge, not by name styling alone',
        (tester) async {
      await tester.pumpWidget(buildRow(status: 'absent'));
      final texts = tester.widgetList<Text>(find.text('Alice Mwangi')).toList();
      expect(texts, isNotEmpty);
      expect(texts.first.style?.decoration, isNot(TextDecoration.lineThrough));
      expect(badge('Absent'), findsOneWidget);
    });

    testWidgets('row is at least 56 dp tall', (tester) async {
      await tester.pumpWidget(buildRow());
      final container = tester.widget<Container>(
        find
            .descendant(
              of: find.byType(AttendanceStudentRow),
              matching: find.byType(Container),
            )
            .first,
      );
      expect(
        container.constraints?.minHeight,
        AttendanceStudentRow.minRowHeight,
      );
      expect(AttendanceStudentRow.minRowHeight, 56.0);
    });

    testWidgets('renders different student names correctly', (tester) async {
      const other = AttendanceStudent(
        id: 'stu-2',
        name: 'Bob Odhiambo',
        admissionNumber: 'ADM-002',
      );
      await tester.pumpWidget(buildRow(s: other));
      expect(find.text('Bob Odhiambo'), findsOneWidget);
    });
  });
}
