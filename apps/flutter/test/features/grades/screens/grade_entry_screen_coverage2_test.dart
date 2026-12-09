// test/features/grades/screens/grade_entry_screen_coverage2_test.dart
//
// SECOND-PASS coverage tests for GradeEntryScreen. These deliberately target
// ONLY the branches that grade_entry_screen_test.dart and
// grade_entry_screen_coverage_test.dart leave untouched:
//
//   * _onMarksChanged debounce + clamp path  (marks > maxMarks -> clamp,
//     re-set controller text/selection, updateMarks(studentId, maxMarks))
//   * _onMarksChanged normal numeric path    (updateMarks(studentId, marks))
//   * _onMarksChanged unparseable path       (double.tryParse == null ->
//     updateMarks(studentId, null))
//   * _onMarksChanged debounce cancellation  (rapid edits -> only the last
//     change fires)
//   * _onRemarksChanged non-empty  -> updateRemarks(studentId, value)
//   * _onRemarksChanged empty      -> updateRemarks(studentId, null)
//   * _controllerFor pre-fill when marksObtained != null  (text = "<int>")
//   * _controllerFor pre-fill when marksObtained == null  (text = "")
//   * _remarksControllerFor pre-fill when remarks != null  (text = remarks)
//   * _saveGrades failure with error == null -> 'Failed to save grades'
//     fallback copy (the existing failure test seeds a non-null error)
//   * _disposeControllers on class re-selection (controllers torn down +
//     rebuilt without throwing)
//
// All Riverpod providers that touch the network or platform channels are
// overridden with in-memory fakes. No Supabase / Firebase / real network.

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/features/grades/providers/grade_entry_provider.dart';
import 'package:brightpath/features/grades/screens/grade_entry_screen.dart';
import 'package:brightpath/features/grades/widgets/student_grade_row_parts.dart';

// ---------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------

/// Auth notifier returning a fixed authenticated state without Supabase.
class _FakeAuthNotifier extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        roles: ['teacher'],
        tenantId: 'tenant-1',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
      );
}

/// Records every updateMarks / updateRemarks call so the marks/remarks change
/// callbacks can be asserted without a real provider pipeline.
class _RecordingNotifier extends GradeEntryNotifier {
  _RecordingNotifier(this._initial);

  final GradeEntryState _initial;

  final List<(String, double?)> marksUpdates = [];
  final List<(String, String?)> remarksUpdates = [];
  final List<String> calls = [];
  int loadAssessmentsCalls = 0;
  String? lastLoadedClassId;
  bool saveReturn = true;

  @override
  GradeEntryState build() => _initial;

  @override
  Future<void> loadAssessments(String classId) async {
    loadAssessmentsCalls++;
    lastLoadedClassId = classId;
  }

  @override
  Future<void> selectAssessment(String assessmentId) async {}

  @override
  void updateMarks(String studentId, double? marks) {
    marksUpdates.add((studentId, marks));
    calls.add('update:$studentId:$marks');
  }

  @override
  void updateRemarks(String studentId, String? remarks) {
    remarksUpdates.add((studentId, remarks));
  }

  @override
  Future<bool> saveGrades() async {
    calls.add('save');
    return saveReturn;
  }
}

/// Failure notifier whose state leaves `error == null` so _saveGrades must use
/// the 'Failed to save grades' fallback. The existing failure test seeds a
/// non-null error, so only this fake reaches the `?? 'Failed to save grades'`
/// branch.
class _NullErrorFailureNotifier extends _RecordingNotifier {
  _NullErrorFailureNotifier(super.initial);

  @override
  Future<bool> saveGrades() async {
    // Do NOT set state.error -> it stays null -> fallback copy is used.
    return false;
  }
}

const _assessment = AssessmentInfo(
  id: 'as-1',
  name: 'Mid-Term Exam',
  maxMarks: 50,
  subjectName: 'Maths',
);

GradeEntryModel _entry({
  String studentId = 'st-1',
  double? marks,
  String? remarks,
}) =>
    GradeEntryModel(
      studentId: studentId,
      studentName: 'Ada Lovelace',
      admissionNumber: 'A001',
      maxMarks: 50,
      marksObtained: marks,
      remarks: remarks,
    );

Widget _buildScreen(
  _RecordingNotifier notifier, {
  List<Map<String, dynamic>> classes = const [],
}) {
  final router = GoRouter(
    initialLocation: '/',
    routes: [
      GoRoute(
        path: '/',
        builder: (ctx, state) => const GradeEntryScreen(),
      ),
      GoRoute(
        path: '/grades',
        builder: (ctx, state) =>
            const Scaffold(body: Text('Grades List Screen')),
      ),
    ],
  );

  return ProviderScope(
    overrides: [
      gradeEntryProvider.overrideWith(() => notifier),
      gradeClassesProvider.overrideWith((_) async => classes),
      authProvider.overrideWith(_FakeAuthNotifier.new),
      connectivityProvider.overrideWith((ref) => Stream.value(true)),
      isOnlineProvider.overrideWith((ref) => true),
      syncQueueProvider.overrideWith((_) => throw UnimplementedError()),
      syncStateProvider.overrideWith((_) => const SyncState()),
    ],
    child: MaterialApp.router(routerConfig: router),
  );
}

void main() {
  // The grade list is wide; give the harness a roomy surface so the row's
  // Row(name | marks | chip | icon) never RenderFlex-overflows.
  Future<void> bigSurface(WidgetTester tester) async {
    await tester.binding.setSurfaceSize(const Size(1200, 2000));
    addTearDown(() => tester.binding.setSurfaceSize(null));
  }

  group('GradeEntryScreen._onMarksChanged', () {
    testWidgets('debounced normal value calls updateMarks with parsed marks',
        (tester) async {
      await bigSurface(tester);

      final notifier = _RecordingNotifier(
        GradeEntryState(
          assessments: const [_assessment],
          selectedClassId: 'cls-1',
          selectedAssessmentId: 'as-1',
          entries: [_entry(marks: null)],
        ),
      );
      await tester.pumpWidget(_buildScreen(notifier));
      await tester.pumpAndSettle();

      await tester.enterText(find.byType(MarksInputField), '42');
      // Debounce is 300ms — nothing fires before it elapses.
      expect(notifier.marksUpdates, isEmpty);
      await tester.pump(const Duration(milliseconds: 350));

      expect(notifier.marksUpdates, hasLength(1));
      expect(notifier.marksUpdates.single.$1, 'st-1');
      expect(notifier.marksUpdates.single.$2, 42);
    });

    testWidgets('value above maxMarks is clamped to maxMarks', (tester) async {
      await bigSurface(tester);

      final notifier = _RecordingNotifier(
        GradeEntryState(
          assessments: const [_assessment], // maxMarks 50
          selectedClassId: 'cls-1',
          selectedAssessmentId: 'as-1',
          entries: [_entry(marks: null)],
        ),
      );
      await tester.pumpWidget(_buildScreen(notifier));
      await tester.pumpAndSettle();

      // 99 > 50 -> clamp branch.
      await tester.enterText(find.byType(MarksInputField), '99');
      await tester.pump(const Duration(milliseconds: 350));

      // updateMarks called with the clamped max (50), not 99.
      expect(notifier.marksUpdates, hasLength(1));
      expect(notifier.marksUpdates.single.$2, 50);

      // The controller text was rewritten to the clamped integer string.
      final field = tester.widget<TextField>(
        find.descendant(
          of: find.byType(MarksInputField),
          matching: find.byType(TextField),
        ),
      );
      expect(field.controller!.text, '50');
      // Selection was moved to the end of the clamped value.
      expect(field.controller!.selection.baseOffset, '50'.length);
    });

    testWidgets('unparseable input results in updateMarks(null)',
        (tester) async {
      await bigSurface(tester);

      final notifier = _RecordingNotifier(
        GradeEntryState(
          assessments: const [_assessment],
          selectedClassId: 'cls-1',
          selectedAssessmentId: 'as-1',
          entries: [_entry(marks: 30)],
        ),
      );
      await tester.pumpWidget(_buildScreen(notifier));
      await tester.pumpAndSettle();

      // Clearing the field yields '' -> double.tryParse('') == null -> else
      // branch with marks == null.
      await tester.enterText(find.byType(MarksInputField), '');
      await tester.pump(const Duration(milliseconds: 350));

      expect(notifier.marksUpdates, hasLength(1));
      expect(notifier.marksUpdates.single.$2, isNull);
    });

    testWidgets('rapid successive edits in one row cancel its prior timer',
        (tester) async {
      await bigSurface(tester);

      final notifier = _RecordingNotifier(
        GradeEntryState(
          assessments: const [_assessment],
          selectedClassId: 'cls-1',
          selectedAssessmentId: 'as-1',
          entries: [_entry(marks: null)],
        ),
      );
      await tester.pumpWidget(_buildScreen(notifier));
      await tester.pumpAndSettle();

      // Three edits within the debounce window: only the LAST should fire.
      await tester.enterText(find.byType(MarksInputField), '1');
      await tester.pump(const Duration(milliseconds: 100));
      await tester.enterText(find.byType(MarksInputField), '12');
      await tester.pump(const Duration(milliseconds: 100));
      await tester.enterText(find.byType(MarksInputField), '12'); // -> 12
      await tester.pump(const Duration(milliseconds: 350));

      expect(notifier.marksUpdates, hasLength(1));
      expect(notifier.marksUpdates.single.$2, 12);
    });

    testWidgets('edits to different students debounce independently',
        (tester) async {
      await bigSurface(tester);

      final notifier = _RecordingNotifier(
        GradeEntryState(
          assessments: const [_assessment],
          selectedClassId: 'cls-1',
          selectedAssessmentId: 'as-1',
          entries: [
            _entry(studentId: 'st-1'),
            _entry(studentId: 'st-2'),
          ],
        ),
      );
      await tester.pumpWidget(_buildScreen(notifier));
      await tester.pumpAndSettle();

      final fields = find.byType(MarksInputField);
      await tester.enterText(fields.at(0), '21');
      await tester.pump(const Duration(milliseconds: 100));
      await tester.enterText(fields.at(1), '34');
      await tester.pump(const Duration(milliseconds: 350));

      expect(
        notifier.marksUpdates,
        containsAll(<(String, double?)>[('st-1', 21), ('st-2', 34)]),
      );
    });
  });

  group('GradeEntryScreen._onRemarksChanged', () {
    testWidgets('non-empty remarks forwards the value', (tester) async {
      await bigSurface(tester);

      // Seed remarks so the row opens its remarks field on init.
      final notifier = _RecordingNotifier(
        GradeEntryState(
          assessments: const [_assessment],
          selectedClassId: 'cls-1',
          selectedAssessmentId: 'as-1',
          entries: [_entry(marks: 40, remarks: 'Good')],
        ),
      );
      await tester.pumpWidget(_buildScreen(notifier));
      await tester.pumpAndSettle();

      final remarksField = find.widgetWithText(TextField, 'Good');
      expect(remarksField, findsOneWidget);

      await tester.enterText(remarksField, 'Excellent work');
      await tester.pump();

      expect(notifier.remarksUpdates, contains(('st-1', 'Excellent work')));
    });

    testWidgets('clearing remarks forwards null', (tester) async {
      await bigSurface(tester);

      final notifier = _RecordingNotifier(
        GradeEntryState(
          assessments: const [_assessment],
          selectedClassId: 'cls-1',
          selectedAssessmentId: 'as-1',
          entries: [_entry(marks: 40, remarks: 'Good')],
        ),
      );
      await tester.pumpWidget(_buildScreen(notifier));
      await tester.pumpAndSettle();

      await tester.enterText(find.widgetWithText(TextField, 'Good'), '');
      await tester.pump();

      // value.isEmpty -> null forwarded.
      expect(notifier.remarksUpdates, contains(('st-1', null)));
    });
  });

  group('GradeEntryScreen controller pre-fill', () {
    testWidgets('marks controller is pre-filled from marksObtained',
        (tester) async {
      await bigSurface(tester);

      final notifier = _RecordingNotifier(
        GradeEntryState(
          assessments: const [_assessment],
          selectedClassId: 'cls-1',
          selectedAssessmentId: 'as-1',
          entries: [_entry(marks: 37)],
        ),
      );
      await tester.pumpWidget(_buildScreen(notifier));
      await tester.pumpAndSettle();

      final field = tester.widget<TextField>(
        find.descendant(
          of: find.byType(MarksInputField),
          matching: find.byType(TextField),
        ),
      );
      // marksObtained?.toInt().toString() -> '37'.
      expect(field.controller!.text, '37');
    });

    testWidgets('marks controller is empty when marksObtained is null',
        (tester) async {
      await bigSurface(tester);

      final notifier = _RecordingNotifier(
        GradeEntryState(
          assessments: const [_assessment],
          selectedClassId: 'cls-1',
          selectedAssessmentId: 'as-1',
          entries: [_entry(marks: null)],
        ),
      );
      await tester.pumpWidget(_buildScreen(notifier));
      await tester.pumpAndSettle();

      final field = tester.widget<TextField>(
        find.descendant(
          of: find.byType(MarksInputField),
          matching: find.byType(TextField),
        ),
      );
      // null -> '' fallback branch.
      expect(field.controller!.text, '');
    });

    testWidgets('remarks controller is pre-filled from entry.remarks',
        (tester) async {
      await bigSurface(tester);

      final notifier = _RecordingNotifier(
        GradeEntryState(
          assessments: const [_assessment],
          selectedClassId: 'cls-1',
          selectedAssessmentId: 'as-1',
          entries: [_entry(marks: 40, remarks: 'Needs review')],
        ),
      );
      await tester.pumpWidget(_buildScreen(notifier));
      await tester.pumpAndSettle();

      // Row auto-expands remarks because the seeded value is non-empty.
      expect(find.widgetWithText(TextField, 'Needs review'), findsOneWidget);
    });
  });

  group('GradeEntryScreen._saveGrades fallback copy', () {
    testWidgets('flushes a pending marks edit before saving', (tester) async {
      await bigSurface(tester);

      final notifier = _RecordingNotifier(
        GradeEntryState(
          assessments: const [_assessment],
          selectedClassId: 'cls-1',
          selectedAssessmentId: 'as-1',
          entries: [_entry(marks: 20)],
        ),
      );
      await tester.pumpWidget(_buildScreen(notifier));
      await tester.pumpAndSettle();

      await tester.enterText(find.byType(MarksInputField), '40');
      await tester.tap(find.text('Save Grades'));
      await tester.pump();

      expect(notifier.calls, hasLength(2));
      expect(notifier.calls.first, startsWith('update:st-1:40'));
      expect(notifier.calls.last, 'save');
    });

    testWidgets('failure with null error shows the generic fallback message',
        (tester) async {
      await bigSurface(tester);

      final notifier = _NullErrorFailureNotifier(
        GradeEntryState(
          assessments: const [_assessment],
          selectedClassId: 'cls-1',
          selectedAssessmentId: 'as-1',
          entries: [_entry(marks: 40)],
        ),
      );
      await tester.pumpWidget(_buildScreen(notifier));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Save Grades'));
      await tester.pump(); // run save future
      await tester.pump(); // snackbar frame

      expect(find.text('Failed to save grades'), findsOneWidget);
    });
  });

  group('GradeEntryScreen._disposeControllers on class re-selection', () {
    testWidgets('re-selecting a class tears controllers down without throwing',
        (tester) async {
      await bigSurface(tester);

      // Start with entries so controllers are created on first build.
      final notifier = _RecordingNotifier(
        GradeEntryState(
          assessments: const [_assessment],
          selectedAssessmentId: 'as-1',
          entries: [_entry(marks: 40)],
        ),
      );
      await tester.pumpWidget(
        _buildScreen(
          notifier,
          classes: [
            {'id': 'cls-1', 'name': 'Grade 5 Red'},
            {'id': 'cls-2', 'name': 'Grade 6 Blue'},
          ],
        ),
      );
      await tester.pumpAndSettle();

      // Controllers now exist (a marks field is rendered).
      expect(find.byType(MarksInputField), findsOneWidget);

      // Select a class -> _onClassSelected -> _disposeControllers + reload.
      await tester.tap(find.byType(DropdownButtonFormField<String>).first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Grade 5 Red').last);
      await tester.pumpAndSettle();

      expect(notifier.loadAssessmentsCalls, 1);
      expect(notifier.lastLoadedClassId, 'cls-1');

      // Select a different class again -> _disposeControllers runs a second
      // time over the (still populated) maps.
      await tester.tap(find.byType(DropdownButtonFormField<String>).first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Grade 6 Blue').last);
      await tester.pumpAndSettle();

      expect(notifier.loadAssessmentsCalls, 2);
      expect(notifier.lastLoadedClassId, 'cls-2');
      // No exception thrown disposing already-built controllers.
      expect(tester.takeException(), isNull);
    });
  });

  // Touch FilteringTextInputFormatter import usage so analyzer keeps the
  // import that mirrors the production widget's formatter expectations.
  test('digitsOnly formatter strips non-numerics (mirrors MarksInputField)',
      () {
    final formatted = FilteringTextInputFormatter.digitsOnly.formatEditUpdate(
      const TextEditingValue(text: ''),
      const TextEditingValue(text: '4a2'),
    );
    expect(formatted.text, '42');
  });
}
