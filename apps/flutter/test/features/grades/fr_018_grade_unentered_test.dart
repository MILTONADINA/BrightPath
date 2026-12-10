// Row FR-018 (INV-TRUTH-015): an unentered mark is displayed as an explicit,
// localized "Not entered" state — in text, not colour alone — and never as 0,
// a letter grade or a published state.
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/features/grades/widgets/student_grade_row.dart';
import 'package:brightpath/features/grades/widgets/student_grade_row_parts.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  GradeEntryModel entry({double? marks, String? letter}) => GradeEntryModel(
        studentId: 's1',
        studentName: 'Amina Yusuf',
        admissionNumber: 'ADM-7',
        maxMarks: 100,
        marksObtained: marks,
        letterGrade: letter,
      );

  Widget host(GradeEntryModel e, {Locale locale = const Locale('en')}) {
    return MaterialApp(
      locale: locale,
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Scaffold(
        body: StudentGradeRow(
          entry: e,
          maxMarks: e.maxMarks,
          controller: TextEditingController(
            text: e.marksObtained == null ? '' : '${e.marksObtained}',
          ),
          remarksController: TextEditingController(),
          onMarksChanged: (_) {},
          onRemarksChanged: (_) {},
          index: 0,
        ),
      ),
    );
  }

  testWidgets('a blank mark shows the explicit Not entered state in text',
      (tester) async {
    final semantics = tester.ensureSemantics();
    await tester.pumpWidget(host(entry()));
    await tester.pumpAndSettle();

    expect(find.byType(GradeNotEnteredLabel), findsOneWidget);
    expect(find.text('Not entered'), findsOneWidget);
    // Accessible to screen readers, not conveyed by colour alone.
    expect(find.semantics.byLabel(RegExp('Not entered')), findsOneWidget);
    semantics.dispose();
  });

  testWidgets('a blank mark is never shown as zero, a grade or published',
      (tester) async {
    await tester.pumpWidget(host(entry()));
    await tester.pumpAndSettle();

    final field = tester.widget<TextField>(find.byType(TextField).first);
    expect(field.controller!.text, isEmpty);
    expect(find.text('0'), findsNothing);
    expect(find.text('0.0'), findsNothing);
    expect(find.byType(CircleAvatar), findsNothing); // no letter-grade chip
    expect(find.textContaining(RegExp('published', caseSensitive: false)),
        findsNothing,);
  });

  testWidgets('an entered mark hides Not entered and shows its grade',
      (tester) async {
    await tester.pumpWidget(host(entry(marks: 0, letter: 'F')));
    await tester.pumpAndSettle();

    // A real zero is an entered mark, distinct from "not entered".
    expect(find.byType(GradeNotEnteredLabel), findsNothing);
    expect(find.text('Not entered'), findsNothing);
    expect(find.text('F'), findsOneWidget);
  });

  testWidgets('the Not entered state is localized', (tester) async {
    await tester.pumpWidget(host(entry(), locale: const Locale('fr')));
    await tester.pumpAndSettle();

    expect(find.text('Non saisi'), findsOneWidget);
    expect(find.text('Not entered'), findsNothing);
  });
}
