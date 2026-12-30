import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/grades/screens/grade_entry_body.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/features/grades/providers/grade_entry_provider.dart';
import 'package:brightpath/features/grades/widgets/student_grade_row.dart';

// GradeEntryBody is a pure StatelessWidget that renders directly from the
// supplied GradeEntryState — no provider scope or API fetch happens inside it,
// so every branch can be driven deterministically by constructing state.

GradeEntryModel _entry({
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

Widget _build({
  required GradeEntryState gradeState,
  String? selectedClassId,
  VoidCallback? onRetry,
  void Function(String, String, double)? onMarksChanged,
  void Function(String, String)? onRemarksChanged,
}) {
  return MaterialApp(
    home: Scaffold(
      body: GradeEntryBody(
        gradeState: gradeState,
        selectedClassId: selectedClassId,
        controllerFor: (entry) => TextEditingController(),
        remarksControllerFor: (entry) => TextEditingController(),
        onMarksChanged: onMarksChanged ?? (_, __, ___) {},
        onRemarksChanged: onRemarksChanged ?? (_, __) {},
        onRetry: onRetry ?? () {},
      ),
    ),
  );
}

void main() {
  group('GradeEntryBody', () {
    testWidgets('shows loading spinner when isLoadingStudents is true',
        (tester) async {
      await tester.pumpWidget(
        _build(gradeState: const GradeEntryState(isLoadingStudents: true)),
      );
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });

    testWidgets('shows error state with message, icon and Retry button',
        (tester) async {
      await tester.pumpWidget(
        _build(
          gradeState: const GradeEntryState(error: 'Failed to load students'),
        ),
      );
      expect(find.text('Failed to load students'), findsOneWidget);
      expect(find.byIcon(Icons.error_outline), findsOneWidget);
      expect(find.byType(FilledButton), findsOneWidget);
      expect(find.text('Retry'), findsOneWidget);
    });

    testWidgets('tapping Retry invokes onRetry callback', (tester) async {
      var retried = false;
      await tester.pumpWidget(
        _build(
          gradeState: const GradeEntryState(error: 'boom'),
          onRetry: () => retried = true,
        ),
      );
      await tester.tap(find.text('Retry'));
      await tester.pump();
      expect(retried, isTrue);
    });

    testWidgets(
        'loading takes precedence over error when both flags are present',
        (tester) async {
      await tester.pumpWidget(
        _build(
          gradeState:
              const GradeEntryState(isLoadingStudents: true, error: 'boom'),
        ),
      );
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
      expect(find.text('boom'), findsNothing);
    });

    testWidgets(
        'empty + no selected class shows the select-a-class prompt',
        (tester) async {
      await tester.pumpWidget(
        _build(gradeState: const GradeEntryState()),
      );
      expect(
        find.text('Select a class and assessment to begin'),
        findsOneWidget,
      );
      expect(find.byIcon(Icons.edit_note), findsOneWidget);
    });

    testWidgets(
        'empty + class selected + no assessment shows select-assessment prompt',
        (tester) async {
      await tester.pumpWidget(
        _build(
          selectedClassId: 'cls-1',
          gradeState: const GradeEntryState(selectedClassId: 'cls-1'),
        ),
      );
      expect(find.text('Select an assessment'), findsOneWidget);
    });

    testWidgets(
        'empty + class + assessment selected shows no-students-enrolled prompt',
        (tester) async {
      await tester.pumpWidget(
        _build(
          selectedClassId: 'cls-1',
          gradeState: const GradeEntryState(
            selectedClassId: 'cls-1',
            selectedAssessmentId: 'asm-1',
          ),
        ),
      );
      expect(find.text('No students enrolled'), findsOneWidget);
    });

    testWidgets('error with non-empty entries falls through to the list',
        (tester) async {
      // error != null but entries not empty: the error branch is skipped and
      // the ListView is rendered instead.
      await tester.pumpWidget(
        _build(
          selectedClassId: 'cls-1',
          gradeState: GradeEntryState(
            error: 'stale error',
            selectedClassId: 'cls-1',
            entries: [_entry()],
          ),
        ),
      );
      expect(find.byType(ListView), findsOneWidget);
      expect(find.text('stale error'), findsNothing);
    });

    testWidgets('renders a StudentGradeRow per entry when data is present',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(
        _build(
          selectedClassId: 'cls-1',
          gradeState: GradeEntryState(
            selectedClassId: 'cls-1',
            selectedAssessmentId: 'asm-1',
            entries: [
              _entry(studentId: 's1', studentName: 'Alice Mwangi'),
              _entry(studentId: 's2', studentName: 'Bob Kamau'),
            ],
          ),
        ),
      );
      expect(find.byType(ListView), findsOneWidget);
      expect(find.byType(StudentGradeRow), findsNWidgets(2));
      expect(find.text('Alice Mwangi'), findsOneWidget);
      expect(find.text('Bob Kamau'), findsOneWidget);
    });

    testWidgets(
        'uses selectedAssessment.maxMarks for rows when an assessment is set',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(
        _build(
          selectedClassId: 'cls-1',
          gradeState: GradeEntryState(
            selectedClassId: 'cls-1',
            selectedAssessmentId: 'asm-1',
            assessments: const [
              AssessmentInfo(id: 'asm-1', name: 'Midterm', maxMarks: 50),
            ],
            entries: [_entry(maxMarks: 50)],
          ),
        ),
      );
      // MarksInputField renders the "/<maxMarks>" hint from the assessment.
      expect(find.text('/50'), findsOneWidget);
    });

    testWidgets('uses the entry authority when assessment metadata is missing',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      double? changedMax;
      await tester.pumpWidget(
        _build(
          selectedClassId: 'cls-1',
          gradeState: GradeEntryState(
            selectedClassId: 'cls-1',
            selectedAssessmentId: 'missing-assessment',
            entries: [_entry(maxMarks: 37)],
          ),
          onMarksChanged: (_, __, max) => changedMax = max,
        ),
      );

      expect(find.text('/37'), findsOneWidget);
      await tester.enterText(find.byType(TextField).first, '35');
      await tester.pump();
      expect(changedMax, 37);
    });

    testWidgets(
        'forwards marks changes to onMarksChanged with student id and max marks',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      String? changedStudent;
      String? changedValue;
      double? changedMax;

      await tester.pumpWidget(
        _build(
          selectedClassId: 'cls-1',
          gradeState: GradeEntryState(
            selectedClassId: 'cls-1',
            selectedAssessmentId: 'asm-1',
            assessments: const [
              AssessmentInfo(id: 'asm-1', name: 'Midterm', maxMarks: 80),
            ],
            entries: [_entry(studentId: 's-42', maxMarks: 80)],
          ),
          onMarksChanged: (id, value, max) {
            changedStudent = id;
            changedValue = value;
            changedMax = max;
          },
        ),
      );

      await tester.enterText(find.byType(TextField).first, '73');
      await tester.pump();

      expect(changedStudent, 's-42');
      expect(changedValue, '73');
      expect(changedMax, 80);
    });
  });
}
