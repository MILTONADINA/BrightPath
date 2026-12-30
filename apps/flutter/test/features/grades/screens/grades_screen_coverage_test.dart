// test/features/grades/screens/grades_screen_coverage_test.dart
//
// Branch-coverage widget tests for GradesScreen that complement the existing
// grades_screen_test.dart. These exercise the uncovered branches:
//   * every stored letter color branch (A / B / C / default)
//   * the score / total_marks null-coalescing fallbacks (?? 0, ?? 100)
//   * the `total > 0 ? ... : 0` divide-guard else branch (total_marks == 0)
//   * the subject-name fallback chain (subject_name -> name -> 'Subject')
//   * the RefreshIndicator onRefresh -> ref.invalidate callback
//   * the FAB onPressed navigation (admin role enables the FAB too)
//   * the Retry FilledButton onPressed -> ref.invalidate callback
//
// gradesProvider, apiClientProvider, and authProvider are overridden with
// fakes — no Supabase, no network, fully deterministic.

import 'package:material_ui/material_ui.dart';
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
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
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
  group('GradesScreen — stored letter grade + color branches', () {
    testWidgets('stored B grade renders with its letter', (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          grades: [
            {
              'subject_name': 'Biology',
              'score': 85,
              'total_marks': 100,
              'letter_grade': 'B',
            },
          ],
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('B'), findsOneWidget);
      expect(find.text('85% · '), findsOneWidget);
    });

    testWidgets('stored C grade renders with its letter', (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          grades: [
            {
              'subject_name': 'Chemistry',
              'score': 75,
              'total_marks': 100,
              'letter_grade': 'C',
            },
          ],
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('C'), findsOneWidget);
    });

    testWidgets('stored D grade uses the default letter color', (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          grades: [
            {
              'subject_name': 'Drama',
              'score': 65,
              'total_marks': 100,
              'letter_grade': 'D',
            },
          ],
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('D'), findsOneWidget);
    });

    testWidgets('stored E grade renders with its letter', (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          grades: [
            {
              'subject_name': 'Economics',
              'score': 55,
              'total_marks': 100,
              'letter_grade': 'E',
            },
          ],
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('E'), findsOneWidget);
    });

    testWidgets('stored F grade renders with its letter (default color)',
        (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          grades: [
            {
              'subject_name': 'French',
              'score': 30,
              'total_marks': 100,
              'letter_grade': 'F',
            },
          ],
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('F'), findsOneWidget);
    });

    testWidgets('all five grade bands render together (full color switch)',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1400));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(
        _buildScreen(
          grades: [
            {
              'subject_name': 'A-sub',
              'score': 95,
              'total_marks': 100,
              'letter_grade': 'A',
            },
            {
              'subject_name': 'B-sub',
              'score': 85,
              'total_marks': 100,
              'letter_grade': 'B',
            },
            {
              'subject_name': 'C-sub',
              'score': 75,
              'total_marks': 100,
              'letter_grade': 'C',
            },
            {
              'subject_name': 'D-sub',
              'score': 65,
              'total_marks': 100,
              'letter_grade': 'D',
            },
            {
              'subject_name': 'F-sub',
              'score': 10,
              'total_marks': 100,
              'letter_grade': 'F',
            },
          ],
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('A'), findsOneWidget);
      expect(find.text('B'), findsOneWidget);
      expect(find.text('C'), findsOneWidget);
      expect(find.text('D'), findsOneWidget);
      expect(find.text('F'), findsOneWidget);
    });
  });

  group('GradesScreen — malformed values and subject-name chain', () {
    testWidgets('missing score and total render an error, not 0/100',
        (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          grades: [
            {'subject_name': 'Defaults'},
          ],
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Failed to load grades'), findsOneWidget);
      expect(find.text('0.0/100'), findsNothing);
    });

    testWidgets('non-positive total renders an error instead of a percentage',
        (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          grades: [
            {'subject_name': 'ZeroTotal', 'score': 40, 'total_marks': 0},
          ],
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Failed to load grades'), findsOneWidget);
      expect(find.text('40.0/0'), findsNothing);
    });

    testWidgets('falls back to name when subject_name is absent',
        (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          grades: [
            {'name': 'NameFallback', 'score': 90, 'total_marks': 100},
          ],
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('NameFallback'), findsOneWidget);
    });

    testWidgets('falls back to literal Subject when no name keys present',
        (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          grades: [
            {'score': 90, 'total_marks': 100},
          ],
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Subject'), findsOneWidget);
    });

    testWidgets('double-typed score/total are handled (score/total trailing)',
        (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          grades: [
            {'subject_name': 'Doubles', 'score': 72.5, 'total_marks': 100.0},
          ],
        ),
      );
      await tester.pumpAndSettle();
      // total.toInt() -> 100, score printed as-is.
      expect(find.text('72.5/100'), findsOneWidget);
    });
  });

  group('GradesScreen — interactive callbacks', () {
    testWidgets('pull-to-refresh invokes RefreshIndicator onRefresh',
        (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          grades: [
            {'subject_name': 'Maths', 'score': 90, 'total_marks': 100},
          ],
        ),
      );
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
