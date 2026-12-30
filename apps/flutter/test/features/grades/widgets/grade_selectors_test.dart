import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/grades/widgets/grade_selectors.dart';
import 'package:brightpath/features/grades/providers/grade_entry_provider.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';

void main() {
  const baseState = GradeEntryState();

  Widget buildWidget({
    String? selectedClassId,
    AsyncValue<List<Map<String, dynamic>>>? classesAsync,
    GradeEntryState? gradeState,
    void Function(String, String)? onClassSelected,
    void Function(String)? onAssessmentSelected,
  }) {
    return ProviderScope(
      child: MaterialApp(
        home: Scaffold(
          body: GradeSelectors(
            selectedClassId: selectedClassId,
            classesAsync: classesAsync ??
                const AsyncValue.data([]),
            gradeState: gradeState ?? baseState,
            onClassSelected: onClassSelected ?? (_, __) {},
            onAssessmentSelected: onAssessmentSelected ?? (_) {},
          ),
        ),
      ),
    );
  }

  testWidgets('GradeSelectors renders without error', (tester) async {
    await tester.pumpWidget(buildWidget());
    expect(find.byType(GradeSelectors), findsOneWidget);
  });

  testWidgets('shows LinearProgressIndicator while classes are loading',
      (tester) async {
    await tester.pumpWidget(buildWidget(
      classesAsync: const AsyncValue.loading(),
    ),);
    expect(find.byType(LinearProgressIndicator), findsOneWidget);
  });

  testWidgets('shows error text when classes fail to load', (tester) async {
    await tester.pumpWidget(buildWidget(
      classesAsync: const AsyncValue.error('network error', StackTrace.empty),
    ),);
    expect(find.text('Failed to load classes'), findsOneWidget);
  });

  testWidgets('shows class dropdown when classes data is available',
      (tester) async {
    final classes = [
      {'id': 'c1', 'name': 'Grade 5A'},
      {'id': 'c2', 'name': 'Grade 6B'},
    ];
    await tester.pumpWidget(buildWidget(
      classesAsync: AsyncValue.data(classes),
    ),);
    expect(find.byType(DropdownButtonFormField<String>), findsOneWidget);
    expect(find.text('Select Class'), findsOneWidget);
  });

  testWidgets('shows assessment spinner while loading assessments',
      (tester) async {
    final state = baseState.copyWith(isLoadingAssessments: true);
    await tester.pumpWidget(buildWidget(
      classesAsync: const AsyncValue.data([]),
      gradeState: state,
    ),);
    expect(find.byType(LinearProgressIndicator), findsOneWidget);
  });

  testWidgets('shows assessment dropdown when assessments are available',
      (tester) async {
    final assessments = [
      const AssessmentInfo(id: 'a1', name: 'Mid-Term', maxMarks: 100),
    ];
    final state = GradeEntryState(assessments: assessments);
    await tester.pumpWidget(buildWidget(
      gradeState: state,
    ),);
    expect(find.text('Select Assessment'), findsOneWidget);
  });

  testWidgets('shows no-assessments text when class selected but empty list',
      (tester) async {
    await tester.pumpWidget(buildWidget(
      selectedClassId: 'c1',
      classesAsync: const AsyncValue.data([]),
      gradeState: const GradeEntryState(
        selectedClassId: 'c1',
        assessments: [],
        isLoadingAssessments: false,
      ),
    ),);
    expect(find.text('No assessments found for this class'), findsOneWidget);
  });
}
