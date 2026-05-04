import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/features/dashboard/screens/parent_home_screen.dart';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

Widget _buildScreen() {
  final router = GoRouter(
    routes: [
      GoRoute(
        path: '/',
        builder: (_, __) => const ParentHomeScreen(),
      ),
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
    child: MaterialApp.router(routerConfig: router),
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

void main() {
  group('ParentHomeScreen — layout', () {
    testWidgets('renders without error', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.byType(ParentHomeScreen), findsOneWidget);
    });

    testWidgets('shows BrightPath in AppBar', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('BrightPath'), findsOneWidget);
    });

    testWidgets('shows notifications icon button in AppBar', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.byIcon(Icons.notifications_outlined), findsOneWidget);
    });
  });

  group('ParentHomeScreen — child progress section', () {
    testWidgets("shows child's name in progress heading", (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.textContaining('Amina'), findsWidgets);
    });

    testWidgets('shows class and term information', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('Class 3A · Term 2, 2026'), findsOneWidget);
    });
  });

  group('ParentHomeScreen — grades card', () {
    testWidgets('shows Recent Grades section title', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('Recent Grades'), findsOneWidget);
    });

    testWidgets('shows View All button for grades', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('View All'), findsOneWidget);
    });

    testWidgets('shows Mathematics subject', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('Mathematics'), findsOneWidget);
    });

    testWidgets('shows English subject', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('English'), findsOneWidget);
    });

    testWidgets('shows Science subject', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('Science'), findsOneWidget);
    });

    testWidgets('shows grade letters A, B+, A-', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('A'), findsWidgets);
      expect(find.text('B+'), findsOneWidget);
      expect(find.text('A-'), findsOneWidget);
    });

    testWidgets('shows percentage values', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('85%'), findsOneWidget);
      expect(find.text('78%'), findsOneWidget);
      expect(find.text('82%'), findsOneWidget);
    });
  });

  group('ParentHomeScreen — attendance card', () {
    testWidgets('shows Attendance section title', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('Attendance'), findsOneWidget);
    });

    testWidgets('shows Details link button', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('Details'), findsOneWidget);
    });

    testWidgets('shows 94% attendance rate', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('94%'), findsOneWidget);
    });

    testWidgets('shows absent days count', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('Absent: 3 days'), findsOneWidget);
    });

    testWidgets('shows This term label', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('This term'), findsOneWidget);
    });

    testWidgets('shows LinearProgressIndicator for attendance', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.byType(LinearProgressIndicator), findsOneWidget);
    });
  });

  group('ParentHomeScreen — fees card', () {
    testWidgets('shows Fees section title', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('Fees'), findsOneWidget);
    });

    testWidgets('shows Balance label', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('Balance'), findsOneWidget);
    });

    testWidgets('shows outstanding balance amount', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('KES 12,500'), findsOneWidget);
    });

    testWidgets('shows due date', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.textContaining('April 15, 2026'), findsOneWidget);
    });

    testWidgets('shows Pay via M-Pesa button', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('Pay via M-Pesa'), findsOneWidget);
    });

    testWidgets('Pay via M-Pesa button is enabled', (tester) async {
      await tester.pumpWidget(_buildScreen());
      final btn = tester.widget<FilledButton>(find.byType(FilledButton));
      expect(btn.onPressed, isNotNull);
    });

    testWidgets('shows phone_android icon on pay button', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.byIcon(Icons.phone_android), findsOneWidget);
    });
  });

  group('ParentHomeScreen — Cards', () {
    testWidgets('renders 3 section cards', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.byType(Card), findsNWidgets(3));
    });
  });
}
