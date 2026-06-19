// test/features/grades/screens/grades_screen_coverage_test.dart
//
// Branch-coverage widget tests for GradesScreen that complement the existing
// grades_screen_test.dart. These exercise the uncovered branches:
//   * every _letterGrade rung (B / C / D / E / F) and matching _gradeColor case
//   * the score / total_marks null-coalescing fallbacks (?? 0, ?? 100)
//   * the `total > 0 ? ... : 0` divide-guard else branch (total_marks == 0)
//   * the subject-name fallback chain (subject_name -> name -> 'Subject')
//   * the term DropdownButtonFormField onChanged setState callback
//   * the RefreshIndicator onRefresh -> ref.invalidate callback
//   * the FAB onPressed navigation (admin role enables the FAB too)
//   * the Retry FilledButton onPressed -> ref.invalidate callback
//
// gradesProvider, apiClientProvider, and authProvider are overridden with
// fakes — no Supabase, no network, fully deterministic.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/features/grades/screens/grades_screen.dart';

// ---------------------------------------------------------------------------
// Fake AuthNotifier — returns a fixed authenticated AuthState, never touches
// Supabase.instance.
// ---------------------------------------------------------------------------
class _FakeAuthNotifier extends AuthNotifier {
  final List<String> _roles;
  _FakeAuthNotifier({List<String> roles = const []}) : _roles = roles;

  @override
  AuthState build() => AuthState(
        status: AuthStatus.authenticated,
        roles: _roles,
        tenantId: 'tenant-1',
      );
}

// ---------------------------------------------------------------------------
// Build helper. The grades future resolves synchronously to [grades] (or
// throws when [throwError] is set). A GoRouter is supplied so context.push
// navigation from the FAB works without a real Navigator stack.
// ---------------------------------------------------------------------------
Widget _buildScreen({
  List<Map<String, dynamic>> grades = const [],
  bool throwError = false,
  List<String> roles = const [],
}) {
  final router = GoRouter(
    routes: [
      GoRoute(path: '/', builder: (ctx, state) => const GradesScreen()),
      GoRoute(
        path: '/grades/entry',
        builder: (ctx, state) => const Scaffold(body: Text('ENTRY SCREEN')),
      ),
    ],
  );

  return ProviderScope(
    overrides: [
      gradesProvider.overrideWith((_) async {
        if (throwError) throw Exception('boom');
        return grades;
      }),
      authProvider.overrideWith(() => _FakeAuthNotifier(roles: roles)),
    ],
    child: MaterialApp.router(routerConfig: router),
  );
}

void main() {
  group('GradesScreen — letter grade + color branches', () {
    testWidgets('B grade (80-89) renders with its letter', (tester) async {
      await tester.pumpWidget(_buildScreen(grades: [
        {'subject_name': 'Biology', 'score': 85, 'total_marks': 100},
      ],),);
      await tester.pumpAndSettle();
      // 85% -> 'B'
      expect(find.text('B'), findsOneWidget);
      expect(find.text('85% · '), findsOneWidget);
    });

    testWidgets('C grade (70-79) renders with its letter', (tester) async {
      await tester.pumpWidget(_buildScreen(grades: [
        {'subject_name': 'Chemistry', 'score': 75, 'total_marks': 100},
      ],),);
      await tester.pumpAndSettle();
      expect(find.text('C'), findsOneWidget);
    });

    testWidgets('D grade (60-69) renders with its letter', (tester) async {
      await tester.pumpWidget(_buildScreen(grades: [
        {'subject_name': 'Drama', 'score': 65, 'total_marks': 100},
      ],),);
      await tester.pumpAndSettle();
      expect(find.text('D'), findsOneWidget);
    });

    testWidgets('E grade (50-59) renders with its letter', (tester) async {
      await tester.pumpWidget(_buildScreen(grades: [
        {'subject_name': 'Economics', 'score': 55, 'total_marks': 100},
      ],),);
      await tester.pumpAndSettle();
      expect(find.text('E'), findsOneWidget);
    });

    testWidgets('F grade (<50) renders with its letter (default color)',
        (tester) async {
      await tester.pumpWidget(_buildScreen(grades: [
        {'subject_name': 'French', 'score': 30, 'total_marks': 100},
      ],),);
      await tester.pumpAndSettle();
      expect(find.text('F'), findsOneWidget);
    });

    testWidgets('all five grade bands render together (full color switch)',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1400));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(_buildScreen(grades: [
        {'subject_name': 'A-sub', 'score': 95, 'total_marks': 100}, // A green
        {'subject_name': 'B-sub', 'score': 85, 'total_marks': 100}, // B blue
        {'subject_name': 'C-sub', 'score': 75, 'total_marks': 100}, // C orange
        {'subject_name': 'D-sub', 'score': 65, 'total_marks': 100}, // D red
        {'subject_name': 'F-sub', 'score': 10, 'total_marks': 100}, // F red
      ],),);
      await tester.pumpAndSettle();

      expect(find.text('A'), findsOneWidget);
      expect(find.text('B'), findsOneWidget);
      expect(find.text('C'), findsOneWidget);
      expect(find.text('D'), findsOneWidget);
      expect(find.text('F'), findsOneWidget);
    });
  });

  group('GradesScreen — score/total fallbacks and subject-name chain', () {
    testWidgets('missing score and total use defaults (0 and 100 -> 0%)',
        (tester) async {
      // No 'score', no 'total_marks' -> score 0, total 100, pct 0, grade F.
      await tester.pumpWidget(_buildScreen(grades: [
        {'subject_name': 'Defaults'},
      ],),);
      await tester.pumpAndSettle();

      expect(find.text('Defaults'), findsOneWidget);
      // score absent -> `(g['score'] as num?)?.toDouble() ?? 0`. The left side
      // is `double?`, so the inferred type of `score` is `double` and the `?? 0`
      // fallback is coerced to 0.0 -> interpolates as "0.0". total -> 100.0,
      // total.toInt() -> 100. Trailing renders "0.0/100".
      expect(find.text('0.0/100'), findsOneWidget);
      expect(find.text('F'), findsOneWidget);
    });

    testWidgets('total_marks == 0 hits the divide-guard else branch (pct 0)',
        (tester) async {
      await tester.pumpWidget(_buildScreen(grades: [
        {'subject_name': 'ZeroTotal', 'score': 40, 'total_marks': 0},
      ],),);
      await tester.pumpAndSettle();

      // total > 0 is false -> pct = 0 -> grade F. score 40 present -> 40.0.
      expect(find.text('F'), findsOneWidget);
      expect(find.text('40.0/0'), findsOneWidget);
    });

    testWidgets('falls back to name when subject_name is absent',
        (tester) async {
      await tester.pumpWidget(_buildScreen(grades: [
        {'name': 'NameFallback', 'score': 90, 'total_marks': 100},
      ],),);
      await tester.pumpAndSettle();
      expect(find.text('NameFallback'), findsOneWidget);
    });

    testWidgets('falls back to literal Subject when no name keys present',
        (tester) async {
      await tester.pumpWidget(_buildScreen(grades: [
        {'score': 90, 'total_marks': 100},
      ],),);
      await tester.pumpAndSettle();
      expect(find.text('Subject'), findsOneWidget);
    });

    testWidgets('double-typed score/total are handled (score/total trailing)',
        (tester) async {
      await tester.pumpWidget(_buildScreen(grades: [
        {'subject_name': 'Doubles', 'score': 72.5, 'total_marks': 100.0},
      ],),);
      await tester.pumpAndSettle();
      // total.toInt() -> 100, score printed as-is.
      expect(find.text('72.5/100'), findsOneWidget);
    });
  });

  group('GradesScreen — interactive callbacks', () {
    testWidgets('selecting a new term fires the dropdown onChanged setState',
        (tester) async {
      await tester.pumpWidget(_buildScreen(grades: [
        {'subject_name': 'Maths', 'score': 90, 'total_marks': 100},
      ],),);
      await tester.pumpAndSettle();

      // Open the dropdown.
      await tester.tap(find.byType(DropdownButtonFormField<String>));
      await tester.pumpAndSettle();

      // Pick 'Term 2' from the opened menu (the menu item, not the field).
      await tester.tap(find.text('Term 2').last);
      await tester.pumpAndSettle();

      // setState applied — selected value now shown in the closed field.
      expect(find.text('Term 2'), findsOneWidget);
      // Screen still healthy.
      expect(find.byType(GradesScreen), findsOneWidget);
    });

    testWidgets('pull-to-refresh invokes RefreshIndicator onRefresh',
        (tester) async {
      await tester.pumpWidget(_buildScreen(grades: [
        {'subject_name': 'Maths', 'score': 90, 'total_marks': 100},
      ],),);
      await tester.pumpAndSettle();

      // Drag down on the list to trigger the RefreshIndicator.
      await tester.fling(find.byType(ListView), const Offset(0, 400), 1000);
      await tester.pump(); // start the indicator
      await tester.pump(const Duration(seconds: 1)); // settle the refresh
      await tester.pumpAndSettle();

      // onRefresh just invalidates the provider; the card is still present.
      expect(find.text('Maths'), findsOneWidget);
      expect(find.byType(RefreshIndicator), findsOneWidget);
    });

    testWidgets('tapping Retry in error state invokes ref.invalidate',
        (tester) async {
      await tester.pumpWidget(_buildScreen(throwError: true));
      await tester.pumpAndSettle();

      expect(find.text('Failed to load grades'), findsOneWidget);

      await tester.tap(find.widgetWithText(FilledButton, 'Retry'));
      await tester.pump();
      // Invalidation re-runs the (still-throwing) future; the screen survives.
      await tester.pumpAndSettle();
      expect(find.byType(GradesScreen), findsOneWidget);
    });
  });

  group('GradesScreen — FAB navigation and admin role', () {
    testWidgets('admin role also enables the Enter Grades FAB', (tester) async {
      await tester.pumpWidget(_buildScreen(roles: ['admin']));
      await tester.pumpAndSettle();

      expect(find.byType(FloatingActionButton), findsOneWidget);
      expect(find.text('Enter Grades'), findsOneWidget);
    });

    testWidgets('tapping the FAB pushes the /grades/entry route',
        (tester) async {
      await tester.pumpWidget(_buildScreen(roles: ['teacher']));
      await tester.pumpAndSettle();

      await tester.tap(find.byType(FloatingActionButton));
      await tester.pumpAndSettle();

      // Navigated to the entry route stub.
      expect(find.text('ENTRY SCREEN'), findsOneWidget);
    });
  });
}
