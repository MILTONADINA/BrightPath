// test/features/grades/screens/grades_screen_test.dart
//
// Widget tests for GradesScreen.
// gradesProvider, apiClientProvider, and authProvider are overridden with fakes.

import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/features/grades/screens/grades_screen.dart';

// ---------------------------------------------------------------------------
// Fake AuthNotifier
// ---------------------------------------------------------------------------
class FakeAuthNotifier extends AuthNotifier {
  final List<String> _roles;
  FakeAuthNotifier({List<String> roles = const []}) : _roles = roles;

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
// Build helper
// ---------------------------------------------------------------------------
Widget _buildScreen({
  AsyncValue<List<Map<String, dynamic>>> gradesValue =
      const AsyncValue.data([]),
  List<String> roles = const [],
}) {
  final router = GoRouter(
    routes: [
      GoRoute(
        path: '/',
        builder: (ctx, state) => const GradesScreen(),
      ),
      GoRoute(
        path: '/grades/entry',
        builder: (ctx, state) => const Scaffold(body: Text('Entry')),
      ),
    ],
  );

  return ProviderScope(
    overrides: [
      gradesProvider.overrideWith((_) async {
        if (gradesValue is AsyncError<List<Map<String, dynamic>>>) {
          throw gradesValue.error;
        }
        if (gradesValue is AsyncLoading<List<Map<String, dynamic>>>) {
          await Future<void>.delayed(const Duration(hours: 1));
        }
        return (gradesValue as AsyncData<List<Map<String, dynamic>>>).value;
      }),
      authProvider.overrideWith(() => FakeAuthNotifier(roles: roles)),
    ],
    child: MaterialApp.router(routerConfig: router),
  );
}

void main() {
  group('GradesScreen', () {
    testWidgets('renders AppBar with Grades title', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();

      expect(find.text('Grades'), findsOneWidget);
    });

    testWidgets('shows loading indicator while fetching', (tester) async {
      // Use a Completer so the future never completes during the test — no pending timer.
      final completer = Completer<List<Map<String, dynamic>>>();
      addTearDown(() {
        if (!completer.isCompleted) completer.complete([]);
      });

      final router = GoRouter(
        routes: [
          GoRoute(
            path: '/',
            builder: (ctx, state) => const GradesScreen(),
          ),
          GoRoute(
            path: '/grades/entry',
            builder: (ctx, state) => const Scaffold(),
          ),
        ],
      );

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            gradesProvider.overrideWith((_) => completer.future),
            authProvider.overrideWith(() => FakeAuthNotifier()),
          ],
          child: MaterialApp.router(routerConfig: router),
        ),
      );
      await tester.pump(); // one frame — still loading

      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });

    testWidgets('shows empty state when no grades', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();

      expect(find.text('No grades available yet'), findsOneWidget);
    });

    testWidgets('shows error state with retry button', (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          gradesValue: AsyncValue.error(Exception('fail'), StackTrace.empty),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Failed to load grades'), findsOneWidget);
      expect(find.widgetWithText(FilledButton, 'Retry'), findsOneWidget);
    });

    testWidgets('shows grade cards when data is available', (tester) async {
      final grades = [
        {
          'subject_name': 'Mathematics',
          'score': 85,
          'total_marks': 100,
          'letter_grade': 'B',
          'teacher_name': 'Mr. Ochieng',
        },
        {
          'subject_name': 'English',
          'score': 70,
          'total_marks': 100,
          'letter_grade': 'C',
          'teacher_name': 'Ms. Wanjiru',
        },
      ];

      await tester.pumpWidget(
        _buildScreen(
          gradesValue: AsyncData(grades),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Mathematics'), findsOneWidget);
      expect(find.text('English'), findsOneWidget);
    });

    testWidgets('shows FAB for teacher role', (tester) async {
      await tester.pumpWidget(_buildScreen(roles: ['teacher']));
      await tester.pumpAndSettle();

      expect(find.byType(FloatingActionButton), findsOneWidget);
      expect(find.text('Enter Grades'), findsOneWidget);
    });

    testWidgets('does not show FAB for student role', (tester) async {
      await tester.pumpWidget(_buildScreen(roles: ['student']));
      await tester.pumpAndSettle();

      expect(find.byType(FloatingActionButton), findsNothing);
    });

    testWidgets('does not render a non-functional term filter', (tester) async {
      // The term dropdown was a no-op (it never re-derived the grades), so it
      // was removed. Guard against it being reintroduced unwired.
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();

      expect(find.byType(DropdownButtonFormField<String>), findsNothing);
    });

    testWidgets('stored letter grade is displayed in CircleAvatar',
        (tester) async {
      final grades = [
        {
          'subject_name': 'Maths',
          'score': 95,
          'total_marks': 100,
          'letter_grade': 'A',
        },
      ];

      await tester.pumpWidget(_buildScreen(gradesValue: AsyncData(grades)));
      await tester.pumpAndSettle();

      expect(find.text('A'), findsOneWidget);
    });

    testWidgets('missing letter stays unassigned instead of using a ladder',
        (tester) async {
      final grades = [
        {'subject_name': 'Maths', 'score': 85, 'total_marks': 100},
      ];

      await tester.pumpWidget(_buildScreen(gradesValue: AsyncData(grades)));
      await tester.pumpAndSettle();

      expect(find.text('—'), findsOneWidget);
      expect(find.text('B'), findsNothing);
    });

    testWidgets('displays the authoritative letter grade from the feed',
        (tester) async {
      final grades = [
        {
          'subject_name': 'Maths',
          'score': 85,
          'total_marks': 100,
          'letter_grade': 'B+',
        },
      ];

      await tester.pumpWidget(_buildScreen(gradesValue: AsyncData(grades)));
      await tester.pumpAndSettle();

      expect(find.text('B+'), findsOneWidget);
      expect(find.text('B'), findsNothing);
    });
  });
}
