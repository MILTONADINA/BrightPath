import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/features/grades/models/grade_scale.dart';
import 'package:brightpath/features/grades/providers/grade_entry_provider.dart';
import 'package:brightpath/features/grades/providers/grade_save_service.dart';
import 'package:brightpath/features/grades/screens/grade_entry_screen.dart';
import 'package:brightpath/features/grades/widgets/student_grade_row.dart';
import 'package:brightpath/features/grades/widgets/student_grade_row_parts.dart';
import 'package:brightpath/shared/utils/localized_decimal.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

const _tenantScale = <GradeScaleBand>[
  GradeScaleBand(grade: 'A', minScore: 85),
  GradeScaleBand(grade: 'B', minScore: 70),
  GradeScaleBand(grade: 'F', minScore: 0),
];

GradeEntryModel _entry({double? marks, String? letter}) => GradeEntryModel(
      studentId: 'student-1',
      studentName: 'Amina Musa',
      admissionNumber: 'ADM-1',
      marksObtained: marks,
      maxMarks: 100,
      letterGrade: letter,
    );

class _FixedGradeNotifier extends GradeEntryNotifier {
  @override
  GradeEntryState build() => GradeEntryState(
        assessments: const [
          AssessmentInfo(id: 'assessment-1', name: 'Term test', maxMarks: 100),
        ],
        entries: [_entry(marks: 7.5, letter: 'F')],
        selectedClassId: 'class-1',
        selectedAssessmentId: 'assessment-1',
        gradeScale: _tenantScale,
      );
}

class _GradeRowHarness extends StatefulWidget {
  final List<GradeScaleBand> scale;
  final double marks;

  const _GradeRowHarness({required this.scale, required this.marks});

  @override
  State<_GradeRowHarness> createState() => _GradeRowHarnessState();
}

class _GradeRowHarnessState extends State<_GradeRowHarness> {
  late final GradeEntryModel entry;
  late final TextEditingController marksController;
  final remarksController = TextEditingController();

  @override
  void initState() {
    super.initState();
    entry = _entry();
    entry.updateMarks(widget.marks, scale: widget.scale);
    marksController = TextEditingController(text: '${widget.marks}');
  }

  @override
  void dispose() {
    marksController.dispose();
    remarksController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => StudentGradeRow(
        entry: entry,
        maxMarks: 100,
        controller: marksController,
        remarksController: remarksController,
        onMarksChanged: (value) {
          setState(() {
            entry.updateMarks(
              parseLocalizedDecimal(value)?.toDouble(),
              scale: widget.scale,
            );
          });
        },
        onRemarksChanged: (_) {},
        index: 0,
      );
}

Widget _gradeEntryApp() => ProviderScope(
      overrides: [
        gradeEntryProvider.overrideWith(_FixedGradeNotifier.new),
        gradeClassesProvider.overrideWith((_) async => const []),
        connectivityProvider.overrideWith((_) => Stream.value(true)),
        isOnlineProvider.overrideWith((_) => true),
        syncQueueProvider.overrideWith((_) => throw UnimplementedError()),
        syncStateProvider.overrideWith((_) => const SyncState()),
      ],
      child: const MaterialApp(home: GradeEntryScreen()),
    );

void main() {
  group('tenant-authoritative grade scale', () {
    testWidgets('renders the tenant grade instead of the hardcoded A-F ladder',
        (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home:
              Scaffold(body: _GradeRowHarness(scale: _tenantScale, marks: 75)),
        ),
      );

      expect(find.text('B'), findsOneWidget);
      expect(find.text('C'), findsNothing);
    });

    testWidgets('default-scale tenant still renders the default integer grade',
        (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: _GradeRowHarness(scale: defaultGradeScaleBands, marks: 75),
          ),
        ),
      );

      expect(find.text('C'), findsOneWidget);
      expect(find.text('A'), findsNothing);
    });

    test('save payload replaces a stale client letter with the tenant result',
        () {
      final payload = GradeSaveService.buildPayload(
        assessmentId: 'assessment-1',
        tenantId: 'tenant-1',
        filledEntries: [_entry(marks: 75, letter: 'C')],
        classSectionByStudent: const {'student-1': 'section-1'},
        subjectId: 'subject-1',
        termId: 'term-1',
        gradeScale: _tenantScale,
      );

      final row = (payload['grades'] as List).single as Map<String, dynamic>;
      expect(row['letter_grade'], 'B');
    });

    test('a missing authoritative scale never invents a letter', () {
      final entry = _entry();
      entry.updateMarks(75, scale: null);
      expect(entry.letterGrade, isNull);
    });
  });

  group('fractional marks rendered input', () {
    testWidgets('existing 7.5 renders as 7.5 rather than truncated 7',
        (tester) async {
      await tester.pumpWidget(_gradeEntryApp());
      await tester.pumpAndSettle();

      final field = tester.widget<TextField>(
        find.descendant(
          of: find.byType(MarksInputField),
          matching: find.byType(TextField),
        ),
      );
      expect(field.controller!.text, '7.5');
      expect(field.controller!.text, isNot('7'));
    });

    testWidgets('decimal input round-trips as 7.5', (tester) async {
      final controller = TextEditingController(text: '7');
      String? renderedValue;
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: MarksInputField(
              controller: controller,
              maxMarks: 100,
              onChanged: (value) => renderedValue = value,
            ),
          ),
        ),
      );

      await tester.enterText(find.byType(TextField), '7.5');
      expect(controller.text, '7.5');
      expect(renderedValue, '7.5');
    });

    testWidgets('integer input remains accepted', (tester) async {
      final controller = TextEditingController();
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: MarksInputField(
              controller: controller,
              maxMarks: 100,
              onChanged: (_) {},
            ),
          ),
        ),
      );

      await tester.enterText(find.byType(TextField), '75');
      expect(controller.text, '75');
    });

    testWidgets('non-numeric marks remain rejected', (tester) async {
      final controller = TextEditingController(text: '7.5');
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: MarksInputField(
              controller: controller,
              maxMarks: 100,
              onChanged: (_) {},
            ),
          ),
        ),
      );

      await tester.enterText(find.byType(TextField), 'seven');
      expect(controller.text, '7.5');
      expect(parseLocalizedDecimal(controller.text), 7.5);
    });
  });
}
