import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/grades/widgets/student_grade_row.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';

void main() {
  GradeEntryModel _makeEntry({
    String studentId = 's1',
    String studentName = 'Alice Mwangi',
    String admissionNumber = 'ADM-001',
    double maxMarks = 100,
    double? marksObtained,
    String? letterGrade,
    String? remarks,
  }) {
    return GradeEntryModel(
      studentId: studentId,
      studentName: studentName,
      admissionNumber: admissionNumber,
      maxMarks: maxMarks,
      marksObtained: marksObtained,
      letterGrade: letterGrade,
      remarks: remarks,
    );
  }

  Widget _buildWidget(
    GradeEntryModel entry, {
    int index = 0,
    TextEditingController? controller,
    TextEditingController? remarksController,
    ValueChanged<String>? onMarksChanged,
    ValueChanged<String>? onRemarksChanged,
  }) {
    return MaterialApp(
      home: Scaffold(
        body: StudentGradeRow(
          entry: entry,
          maxMarks: entry.maxMarks,
          controller: controller ?? TextEditingController(),
          remarksController: remarksController ?? TextEditingController(),
          onMarksChanged: onMarksChanged ?? (_) {},
          onRemarksChanged: onRemarksChanged ?? (_) {},
          index: index,
        ),
      ),
    );
  }

  testWidgets('StudentGradeRow renders', (tester) async {
    await tester.pumpWidget(_buildWidget(_makeEntry()));
    expect(find.byType(StudentGradeRow), findsOneWidget);
  });

  testWidgets('shows student name', (tester) async {
    await tester.pumpWidget(_buildWidget(_makeEntry(studentName: 'Bob Kamau')));
    expect(find.text('Bob Kamau'), findsOneWidget);
  });

  testWidgets('shows admission number when non-empty', (tester) async {
    await tester.pumpWidget(
        _buildWidget(_makeEntry(admissionNumber: 'BP-2024-099')));
    expect(find.text('BP-2024-099'), findsOneWidget);
  });

  testWidgets('does not show admission number text widget when empty',
      (tester) async {
    await tester.pumpWidget(
        _buildWidget(_makeEntry(admissionNumber: '')));
    // The admission number Text widget is conditionally rendered — when empty
    // no Text widget for it should be visible in the column
    final nameWidget = find.text('Alice Mwangi');
    expect(nameWidget, findsOneWidget);
    // Verify the SizedBox.shrink is used (no admissionNumber Text rendered)
    // by checking there's no Text widget with the admission number content
    expect(find.text('ADM-001'), findsNothing);
  });

  testWidgets('shows row index + 1 as number', (tester) async {
    await tester.pumpWidget(_buildWidget(_makeEntry(), index: 4));
    expect(find.text('5'), findsOneWidget);
  });

  testWidgets('shows letter grade chip when marks and grade are set',
      (tester) async {
    final entry = _makeEntry(marksObtained: 85, letterGrade: 'B');
    await tester.pumpWidget(_buildWidget(entry));
    expect(find.text('B'), findsOneWidget);
    expect(find.byType(CircleAvatar), findsOneWidget);
  });

  testWidgets('does not show letter grade chip when no marks', (tester) async {
    await tester.pumpWidget(_buildWidget(_makeEntry()));
    expect(find.byType(CircleAvatar), findsNothing);
  });

  testWidgets('shows remarks TextField after tapping comment icon',
      (tester) async {
    await tester.pumpWidget(_buildWidget(_makeEntry()));

    // Remarks field is hidden initially
    expect(find.byTooltip('Add remarks'), findsOneWidget);
    expect(
        find.widgetWithText(TextField, 'Optional remarks...'), findsNothing);

    // Tap the comment icon
    await tester.tap(find.byIcon(Icons.comment_outlined));
    await tester.pump();

    expect(
        find.widgetWithText(TextField, 'Optional remarks...'), findsOneWidget);
  });

  testWidgets('shows remarks field initially when entry has existing remarks',
      (tester) async {
    final entry = _makeEntry(remarks: 'Needs improvement');
    await tester.pumpWidget(_buildWidget(entry));
    expect(
        find.widgetWithText(TextField, 'Optional remarks...'), findsOneWidget);
  });

  testWidgets('marks TextField has correct hint text', (tester) async {
    final entry = _makeEntry(maxMarks: 50);
    await tester.pumpWidget(_buildWidget(entry));
    expect(find.text('/50'), findsOneWidget);
  });
}
