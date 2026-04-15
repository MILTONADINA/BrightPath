import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/grades/widgets/grade_save_bar.dart';
import 'package:brightpath/features/grades/providers/grade_entry_provider.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';

void main() {
  GradeEntryState _stateWith({
    List<GradeEntryModel>? entries,
    bool isSaving = false,
  }) {
    return GradeEntryState(
      entries: entries ?? [],
      isSaving: isSaving,
    );
  }

  Widget _buildWidget(GradeEntryState state, {VoidCallback? onSave}) {
    return MaterialApp(
      home: Scaffold(
        body: GradeSaveBar(
          gradeState: state,
          onSave: onSave ?? () {},
        ),
      ),
    );
  }

  testWidgets('GradeSaveBar renders', (tester) async {
    await tester.pumpWidget(_buildWidget(_stateWith()));
    expect(find.byType(GradeSaveBar), findsOneWidget);
  });

  testWidgets('shows filled count out of total students', (tester) async {
    final entries = [
      GradeEntryModel(studentId: 's1', studentName: 'Alice', maxMarks: 100,
          marksObtained: 80),
      GradeEntryModel(studentId: 's2', studentName: 'Bob', maxMarks: 100),
      GradeEntryModel(studentId: 's3', studentName: 'Carol', maxMarks: 100,
          marksObtained: 60),
    ];
    await tester.pumpWidget(_buildWidget(_stateWith(entries: entries)));
    expect(find.text('2 of 3 students graded'), findsOneWidget);
  });

  testWidgets('shows Save Grades button when not saving', (tester) async {
    final entries = [
      GradeEntryModel(studentId: 's1', studentName: 'Alice', maxMarks: 100,
          marksObtained: 75),
    ];
    await tester.pumpWidget(_buildWidget(_stateWith(entries: entries)));
    expect(find.text('Save Grades'), findsOneWidget);
  });

  testWidgets('button is disabled when no marks entered', (tester) async {
    final entries = [
      GradeEntryModel(studentId: 's1', studentName: 'Alice', maxMarks: 100),
    ];
    bool tapped = false;
    await tester.pumpWidget(_buildWidget(
      _stateWith(entries: entries),
      onSave: () => tapped = true,
    ));
    await tester.tap(find.byType(FilledButton));
    await tester.pump();
    expect(tapped, isFalse);
  });

  testWidgets('button is enabled when at least one mark is entered',
      (tester) async {
    final entries = [
      GradeEntryModel(studentId: 's1', studentName: 'Alice', maxMarks: 100,
          marksObtained: 90),
    ];
    bool tapped = false;
    await tester.pumpWidget(_buildWidget(
      _stateWith(entries: entries),
      onSave: () => tapped = true,
    ));
    await tester.tap(find.byType(FilledButton));
    await tester.pump();
    expect(tapped, isTrue);
  });

  testWidgets('shows Saving... text and spinner when isSaving is true',
      (tester) async {
    final entries = [
      GradeEntryModel(studentId: 's1', studentName: 'Alice', maxMarks: 100,
          marksObtained: 85),
    ];
    await tester.pumpWidget(
        _buildWidget(_stateWith(entries: entries, isSaving: true)));
    expect(find.text('Saving...'), findsOneWidget);
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('shows 0 of 0 when entries list is empty', (tester) async {
    await tester.pumpWidget(_buildWidget(_stateWith()));
    expect(find.text('0 of 0 students graded'), findsOneWidget);
  });
}
