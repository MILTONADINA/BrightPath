import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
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
    bool isPresent = true,
    String? status,
    VoidCallback? onToggle,
  }) {
    return MaterialApp(
      home: Scaffold(
        body: AttendanceStudentRow(
          student: s ?? student,
          isPresent: isPresent,
          status: status,
          onToggle: onToggle ?? () {},
        ),
      ),
    );
  }

  group('AttendanceStudentRow', () {
    testWidgets('renders without exception', (tester) async {
      await tester.pumpWidget(buildRow());
      expect(find.byType(AttendanceStudentRow), findsOneWidget);
    });

    testWidgets('displays student name', (tester) async {
      await tester.pumpWidget(buildRow());
      expect(find.text('Alice Mwangi'), findsOneWidget);
    });

    testWidgets('shows check_circle icon when present', (tester) async {
      await tester.pumpWidget(buildRow(isPresent: true));
      expect(find.byIcon(Icons.check_circle), findsOneWidget);
      expect(find.byIcon(Icons.cancel), findsNothing);
    });

    testWidgets('shows cancel icon when absent', (tester) async {
      await tester.pumpWidget(buildRow(isPresent: false));
      expect(find.byIcon(Icons.cancel), findsOneWidget);
      expect(find.byIcon(Icons.check_circle), findsNothing);
    });

    testWidgets('shows ABSENT badge when student is absent', (tester) async {
      await tester.pumpWidget(buildRow(isPresent: false));
      expect(find.text('ABSENT'), findsOneWidget);
    });

    testWidgets('preserves valid non-present attendance statuses',
        (tester) async {
      await tester.pumpWidget(buildRow(isPresent: false, status: 'late'));
      expect(find.text('LATE'), findsOneWidget);
      expect(find.text('ABSENT'), findsNothing);

      await tester.pumpWidget(buildRow(isPresent: false, status: 'excused'));
      expect(find.text('EXCUSED'), findsOneWidget);
      expect(find.text('ABSENT'), findsNothing);
    });

    testWidgets('does not show ABSENT badge when student is present',
        (tester) async {
      await tester.pumpWidget(buildRow(isPresent: true));
      expect(find.text('ABSENT'), findsNothing);
    });

    testWidgets('calls onToggle when row is tapped', (tester) async {
      var toggled = false;
      await tester.pumpWidget(
        buildRow(
          isPresent: true,
          onToggle: () => toggled = true,
        ),
      );
      await tester.tap(find.byType(InkWell).first);
      expect(toggled, isTrue);
    });

    testWidgets('calls onToggle when absent row is tapped', (tester) async {
      var toggled = false;
      await tester.pumpWidget(
        buildRow(
          isPresent: false,
          onToggle: () => toggled = true,
        ),
      );
      await tester.tap(find.byType(InkWell).first);
      expect(toggled, isTrue);
    });

    testWidgets('absent student name has line-through decoration',
        (tester) async {
      await tester.pumpWidget(buildRow(isPresent: false));
      final texts = tester.widgetList<Text>(find.text('Alice Mwangi')).toList();
      expect(texts, isNotEmpty);
      final style = texts.first.style;
      expect(style?.decoration, TextDecoration.lineThrough);
    });

    testWidgets('present student name has no line-through', (tester) async {
      await tester.pumpWidget(buildRow(isPresent: true));
      final texts = tester.widgetList<Text>(find.text('Alice Mwangi')).toList();
      expect(texts, isNotEmpty);
      final style = texts.first.style;
      expect(style?.decoration, isNot(TextDecoration.lineThrough));
    });

    testWidgets('row has fixed height of 56', (tester) async {
      await tester.pumpWidget(buildRow());
      final container = tester.widget<Container>(
        find
            .ancestor(
              of: find.byType(Row),
              matching: find.byType(Container),
            )
            .first,
      );
      expect(container.constraints?.maxHeight, 56.0);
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
