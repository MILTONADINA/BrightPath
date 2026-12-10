import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/features/dashboard/screens/parent_home_screen.dart';
import 'package:brightpath/features/dashboard/providers/dashboard_profile_provider.dart';
import 'package:brightpath/features/dashboard/providers/parent_dashboard_provider.dart';
import 'package:brightpath/features/grades/screens/grades_screen.dart';

import '../../../helpers/fake_auth_notifier.dart';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

Widget _buildScreen({
  DashboardProfile profile = const DashboardProfile(fullName: 'Mary Achieng'),
  List<ParentGrade> grades = const [],
}) {
  final router = GoRouter(
    routes: [
      GoRoute(path: '/', builder: (_, __) => const ParentHomeScreen()),
      GoRoute(
        path: '/messages',
        builder: (_, __) => const Scaffold(body: Text('Messages')),
      ),
      GoRoute(
        path: '/grades',
        builder: (_, __) => const Scaffold(body: Text('Grades')),
      ),
      GoRoute(
        path: '/home',
        builder: (_, __) => const Scaffold(body: Text('Home')),
      ),
      GoRoute(
        path: '/payments/fees/:studentId',
        builder: (_, __) => const Scaffold(body: Text('Fees')),
      ),
    ],
  );

  return ProviderScope(
    overrides: [
      // Signed-in parent dashboard: the greeting and "today" come from
      // `tenantClockProvider`, which reads the tenant timezone off the
      // authenticated identity. Without a fake identity the real notifier
      // reaches Supabase.instance, which is never initialised in a widget
      // test, and the whole provider graph errors.
      authProvider.overrideWith(
        () => FakeAuthNotifier(fakeRoles: const ['parent']),
      ),
      dashboardProfileProvider.overrideWith((ref) async => profile),
      parentRecentGradesProvider.overrideWith((ref) async => grades),
    ],
    child: MaterialApp.router(routerConfig: router),
  );
}

const _grades = [
  ParentGrade(
    subject: 'Mathematics',
    percentage: 85,
    authoritativeLetter: 'B',
  ),
  ParentGrade(
    subject: 'English',
    percentage: 72,
    authoritativeLetter: 'C',
  ),
];

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

void main() {
  test('parent grade summary preserves the authoritative letter grade',
      () async {
    final container = ProviderContainer(
      overrides: [
        gradesProvider.overrideWith(
          (ref) async => [
            {
              'subject_name': 'Mathematics',
              'score': 85,
              'total_marks': 100,
              'letter_grade': 'B+',
            },
          ],
        ),
      ],
    );
    addTearDown(container.dispose);

    final grades = await container.read(parentRecentGradesProvider.future);

    expect(grades.single.letter, 'B+');
  });

  test('parent grade summary does not invent a missing letter', () {
    const grade = ParentGrade(subject: 'Mathematics', percentage: 85);

    expect(grade.letter, isNull);
  });

  group('ParentHomeScreen — layout', () {
    testWidgets('renders without error', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();
      expect(find.byType(ParentHomeScreen), findsOneWidget);
    });

    testWidgets('shows BrightPath in AppBar', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();
      expect(find.text('BrightPath'), findsOneWidget);
    });

    testWidgets('shows notifications icon button in AppBar', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();
      expect(find.byIcon(Icons.notifications_outlined), findsOneWidget);
    });
  });

  group('ParentHomeScreen — greeting', () {
    testWidgets('greets the real parent name from the profile provider',
        (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();
      expect(find.textContaining('Mary Achieng'), findsOneWidget);
      expect(find.textContaining('Amina'), findsNothing);
    });

    testWidgets('falls back to a plain greeting with no name', (tester) async {
      await tester.pumpWidget(_buildScreen(profile: const DashboardProfile()));
      await tester.pumpAndSettle();
      expect(find.textContaining('Good '), findsOneWidget);
    });
  });

  group('ParentHomeScreen — sections present', () {
    testWidgets('shows Recent Grades, Attendance, Fees sections',
        (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();
      expect(find.text('Recent Grades'), findsOneWidget);
      expect(find.text('Attendance'), findsOneWidget);
      expect(find.text('Fees'), findsOneWidget);
    });

    testWidgets('shows View All button for grades', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();
      expect(find.text('View All'), findsOneWidget);
    });

    testWidgets('shows the fees CTA into the payment flow', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();
      expect(find.text('View fees'), findsOneWidget);
      expect(find.byIcon(Icons.phone_android), findsOneWidget);
    });
  });

  group('ParentHomeScreen — grades card data', () {
    testWidgets('renders subjects from the grades provider', (tester) async {
      await tester.pumpWidget(_buildScreen(grades: _grades));
      await tester.pumpAndSettle();
      expect(find.text('Mathematics'), findsOneWidget);
      expect(find.text('English'), findsOneWidget);
      expect(find.text('85%'), findsOneWidget);
      expect(find.text('72%'), findsOneWidget);
    });

    testWidgets('shows only stored authoritative letter grades',
        (tester) async {
      await tester.pumpWidget(_buildScreen(grades: _grades));
      await tester.pumpAndSettle();
      expect(find.text('B'), findsOneWidget);
      expect(find.text('C'), findsOneWidget);
    });
  });

  group('ParentHomeScreen — empty states', () {
    testWidgets('shows empty grades message when none published',
        (tester) async {
      await tester.pumpWidget(_buildScreen(grades: const []));
      await tester.pumpAndSettle();
      expect(find.text('No grades published yet'), findsOneWidget);
      // No fabricated grade letters or percentages.
      expect(find.textContaining('%'), findsNothing);
    });

    testWidgets('shows attendance placeholder (no fabricated rate)',
        (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();
      expect(
        find.text('Attendance summary will appear here once recorded'),
        findsOneWidget,
      );
      expect(find.text('94%'), findsNothing);
    });
  });

  group('ParentHomeScreen — Cards', () {
    testWidgets('renders three section cards', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();
      expect(find.byType(Card), findsNWidgets(3));
    });
  });
}
