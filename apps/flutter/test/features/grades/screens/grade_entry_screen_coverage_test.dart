// test/features/grades/screens/grade_entry_screen_coverage_test.dart
//
// Coverage-focused widget tests for GradeEntryScreen.
//
// These complement grade_entry_screen_test.dart by exercising the branches the
// base test does not reach:
//   * AppBar title variants (selected assessment name, class-name fallback)
//   * the save bar visibility gate + _saveGrades() snackbar branches
//     (success online, success offline, failure)
//   * the empty-state copy variants ('Select an assessment', 'No students
//     enrolled')
//   * the back button's context.go('/grades') fallback (canPop == false)
//   * class-dropdown selection driving _onClassSelected (title update)
//
// All Riverpod providers that touch the network or platform channels are
// overridden with in-memory fakes. No Supabase / Firebase / real network.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/features/grades/providers/grade_entry_provider.dart';
import 'package:brightpath/features/grades/screens/grade_entry_screen.dart';

// ---------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------

/// Auth notifier that returns a fixed authenticated state without ever
/// touching Supabase.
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

/// Base grade-entry notifier whose async methods are no-ops so build() never
/// triggers a real network call. Subclasses seed different [GradeEntryState]s.
class _BaseGradeNotifier extends GradeEntryNotifier {
  _BaseGradeNotifier(this._initial);

  final GradeEntryState _initial;
  int loadAssessmentsCalls = 0;
  String? lastLoadedClassId;
  int saveCalls = 0;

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
  Future<bool> saveGrades() async {
    saveCalls++;
    return true;
  }
}

const _assessment = AssessmentInfo(
  id: 'as-1',
  name: 'Mid-Term Exam',
  maxMarks: 50,
  subjectName: 'Maths',
);

GradeEntryModel _entry({double? marks}) => GradeEntryModel(
      studentId: 'st-1',
      studentName: 'Ada Lovelace',
      admissionNumber: 'A001',
      maxMarks: 50,
      marksObtained: marks,
    );

/// Pump the GradeEntryScreen with the given notifier and a real GoRouter so
/// the back button + navigation branches are exercisable.
Widget _buildScreen(
  _BaseGradeNotifier notifier, {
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
  group('GradeEntryScreen AppBar title variants', () {
    testWidgets('uses the selected assessment name as the title',
        (tester) async {
      final notifier = _BaseGradeNotifier(
        const GradeEntryState(
          assessments: [_assessment],
          selectedAssessmentId: 'as-1',
          selectedClassId: 'cls-1',
        ),
      );
      await tester.pumpWidget(_buildScreen(notifier));
      await tester.pumpAndSettle();

      expect(find.text('Mid-Term Exam'), findsOneWidget);
      // The generic fallback title must not be shown.
      expect(find.text('Enter Grades'), findsNothing);
    });

    testWidgets('falls back to generic title with no class or assessment',
        (tester) async {
      final notifier = _BaseGradeNotifier(const GradeEntryState());
      await tester.pumpWidget(_buildScreen(notifier));
      await tester.pumpAndSettle();

      expect(find.text('Enter Grades'), findsOneWidget);
    });
  });

  group('GradeEntryScreen empty-state copy variants', () {
    // NOTE: the empty-state copy in GradeEntryBody is driven by the SCREEN's
    // local `_selectedClassId` field (passed down as `selectedClassId`), not by
    // `gradeState.selectedClassId`. That field only becomes non-null once a
    // class is picked through the dropdown (which calls `_onClassSelected`).
    // So these tests must actually select a class via the UI before asserting
    // the post-class-selection copy, otherwise the body shows the initial
    // 'Select a class and assessment to begin' message instead.
    testWidgets(
        'shows "Select an assessment" when class chosen but no '
        'assessment', (tester) async {
      tester.view.physicalSize = const Size(1200, 2000);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      // No assessments seeded: after a class is picked, the state still has
      // selectedAssessmentId == null and entries empty.
      final notifier = _BaseGradeNotifier(const GradeEntryState());
      await tester.pumpWidget(
        _buildScreen(
          notifier,
          classes: [
            {'id': 'cls-1', 'name': 'Grade 5 Red'},
          ],
        ),
      );
      await tester.pumpAndSettle();

      // Drive _onClassSelected so the local _selectedClassId becomes non-null.
      await tester.tap(find.byType(DropdownButtonFormField<String>).first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Grade 5 Red').last);
      await tester.pumpAndSettle();

      expect(find.text('Select an assessment'), findsOneWidget);
    });

    testWidgets(
        'shows "No students enrolled" when assessment chosen but '
        'no entries', (tester) async {
      tester.view.physicalSize = const Size(1200, 2000);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      // Seed an assessment + selectedAssessmentId. The base loadAssessments()
      // override is a no-op, so picking a class leaves this seeded state intact
      // (selectedAssessmentId == 'as-1', entries empty).
      final notifier = _BaseGradeNotifier(
        const GradeEntryState(
          assessments: [_assessment],
          selectedAssessmentId: 'as-1',
        ),
      );
      await tester.pumpWidget(
        _buildScreen(
          notifier,
          classes: [
            {'id': 'cls-1', 'name': 'Grade 5 Red'},
          ],
        ),
      );
      await tester.pumpAndSettle();

      // Drive _onClassSelected so the local _selectedClassId becomes non-null.
      await tester.tap(find.byType(DropdownButtonFormField<String>).first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Grade 5 Red').last);
      await tester.pumpAndSettle();

      expect(find.text('No students enrolled'), findsOneWidget);
    });
  });

  group('GradeEntryScreen save bar + _saveGrades branches', () {
    testWidgets('save bar appears when entries + assessment are present',
        (tester) async {
      tester.view.physicalSize = const Size(1000, 1600);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final notifier = _BaseGradeNotifier(
        GradeEntryState(
          assessments: const [_assessment],
          selectedClassId: 'cls-1',
          selectedAssessmentId: 'as-1',
          entries: [_entry(marks: 40)],
        ),
      );
      await tester.pumpWidget(_buildScreen(notifier));
      await tester.pumpAndSettle();

      expect(find.text('Save Grades'), findsOneWidget);
      expect(find.text('1 of 1 students graded'), findsOneWidget);
    });

    testWidgets('tapping Save (online success) shows the saved snackbar',
        (tester) async {
      tester.view.physicalSize = const Size(1000, 1600);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final notifier = _SuccessOnlineNotifier(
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
      await tester.pump(); // start save
      await tester.pump(); // snackbar frame

      expect(notifier.saveCalls, 1);
      expect(find.textContaining('Grades saved for'), findsOneWidget);
    });

    testWidgets('tapping Save (offline success) shows the offline snackbar',
        (tester) async {
      tester.view.physicalSize = const Size(1000, 1600);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final notifier = _SuccessOfflineNotifier(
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
      await tester.pump();
      await tester.pump();

      expect(
        find.textContaining('saved offline'),
        findsOneWidget,
      );
    });

    testWidgets('tapping Save (failure) shows the error snackbar',
        (tester) async {
      tester.view.physicalSize = const Size(1000, 1600);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final notifier = _FailureNotifier(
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
      await tester.pump();
      await tester.pump();

      expect(find.text('Failed to save grades'), findsOneWidget);
      expect(find.textContaining('Network exploded'), findsNothing);
    });
  });

  group('GradeEntryScreen navigation + selection', () {
    testWidgets(
        'back button uses /grades fallback when there is nothing to '
        'pop', (tester) async {
      final notifier = _BaseGradeNotifier(const GradeEntryState());
      await tester.pumpWidget(_buildScreen(notifier));
      await tester.pumpAndSettle();

      await tester.tap(find.byIcon(Icons.arrow_back));
      await tester.pumpAndSettle();

      expect(find.text('Grades List Screen'), findsOneWidget);
    });

    testWidgets('selecting a class drives _onClassSelected + updates the title',
        (tester) async {
      final notifier = _BaseGradeNotifier(
        const GradeEntryState(),
      );
      await tester.pumpWidget(
        _buildScreen(
          notifier,
          classes: [
            {'id': 'cls-9', 'name': 'Grade 6 Blue'},
          ],
        ),
      );
      await tester.pumpAndSettle();

      // Open the class dropdown and pick the option.
      await tester.tap(find.byType(DropdownButtonFormField<String>).first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Grade 6 Blue').last);
      await tester.pumpAndSettle();

      // _onClassSelected -> loadAssessments(classId) was invoked.
      expect(notifier.loadAssessmentsCalls, 1);
      expect(notifier.lastLoadedClassId, 'cls-9');
      // Title now reflects the selected class name.
      expect(find.text('Enter Grades — Grade 6 Blue'), findsOneWidget);
    });
  });
}

// ---------------------------------------------------------------------------
// Specialised save notifiers
// ---------------------------------------------------------------------------

class _SuccessOnlineNotifier extends _BaseGradeNotifier {
  _SuccessOnlineNotifier(super.initial);

  @override
  Future<bool> saveGrades() async {
    saveCalls++;
    // filledCount is read from state in _saveGrades; keep entries intact.
    state = state.copyWith(savedOffline: false);
    return true;
  }
}

class _SuccessOfflineNotifier extends _BaseGradeNotifier {
  _SuccessOfflineNotifier(super.initial);

  @override
  Future<bool> saveGrades() async {
    saveCalls++;
    state = state.copyWith(savedOffline: true);
    return true;
  }
}

class _FailureNotifier extends _BaseGradeNotifier {
  _FailureNotifier(super.initial);

  @override
  Future<bool> saveGrades() async {
    saveCalls++;
    state = state.copyWith(error: 'Network exploded');
    return false;
  }
}
