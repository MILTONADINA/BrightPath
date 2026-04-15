import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/dashboard/screens/home_screen.dart';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

Widget _buildScreen({
  AsyncValue<Map<String, dynamic>> statsAsync =
      const AsyncValue.data({}),
}) {
  return ProviderScope(
    overrides: [
      dashboardStatsProvider.overrideWith((ref) {
        return statsAsync.when(
          data: (d) => Future.value(d),
          loading: () => Completer<Map<String, dynamic>>().future,
          error: (e, _) => Future.error(e),
        );
      }),
    ],
    child: const MaterialApp(home: HomeScreen()),
  );
}

Map<String, dynamic> _fullStats() => {
      'totalStudents': 1250,
      'activeStudents': 1180,
      'totalClasses': 42,
      'totalStaff': 68,
      'attendanceRate': 94,
      'collectionRate': 87,
      'pendingInvites': 12,
    };

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

void main() {
  group('HomeScreen — loading state', () {
    testWidgets('shows CircularProgressIndicator while loading', (tester) async {
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            dashboardStatsProvider.overrideWith(
              (_) => Completer<Map<String, dynamic>>().future,
            ),
          ],
          child: const MaterialApp(home: HomeScreen()),
        ),
      );
      await tester.pump();
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });
  });

  group('HomeScreen — error state', () {
    testWidgets('shows error icon and message on failure', (tester) async {
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            dashboardStatsProvider.overrideWith(
              (_) => Future.error(Exception('API down')),
            ),
          ],
          child: const MaterialApp(home: HomeScreen()),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byIcon(Icons.error_outline), findsOneWidget);
      expect(find.text('Failed to load dashboard'), findsOneWidget);
    });

    testWidgets('shows Retry button on error', (tester) async {
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            dashboardStatsProvider.overrideWith(
              (_) => Future.error(Exception('timeout')),
            ),
          ],
          child: const MaterialApp(home: HomeScreen()),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Retry'), findsOneWidget);
    });
  });

  group('HomeScreen — data state', () {
    testWidgets('renders without error with stats', (tester) async {
      await tester.pumpWidget(_buildScreen(
        statsAsync: AsyncValue.data(_fullStats()),
      ));
      await tester.pump();
      await tester.pump();

      expect(find.byType(HomeScreen), findsOneWidget);
    });

    testWidgets('shows BrightPath AppBar title', (tester) async {
      await tester.pumpWidget(_buildScreen(
        statsAsync: const AsyncValue.data({}),
      ));
      await tester.pump();
      await tester.pump();

      expect(find.text('BrightPath'), findsOneWidget);
    });

    testWidgets('shows Welcome to BrightPath heading', (tester) async {
      await tester.pumpWidget(_buildScreen(
        statsAsync: const AsyncValue.data({}),
      ));
      await tester.pump();
      await tester.pump();

      expect(find.text('Welcome to BrightPath'), findsOneWidget);
    });

    testWidgets('shows daily dashboard subtitle', (tester) async {
      await tester.pumpWidget(_buildScreen(
        statsAsync: const AsyncValue.data({}),
      ));
      await tester.pump();
      await tester.pump();

      expect(find.text('Your daily dashboard'), findsOneWidget);
    });

    testWidgets('shows stat card titles', (tester) async {
      await tester.pumpWidget(_buildScreen(
        statsAsync: AsyncValue.data(_fullStats()),
      ));
      await tester.pump();
      await tester.pump();

      expect(find.text('Students'), findsOneWidget);
      expect(find.text('Staff'), findsOneWidget);
      expect(find.text('Attendance'), findsOneWidget);
    });

    testWidgets('shows stat values from API response', (tester) async {
      await tester.pumpWidget(_buildScreen(
        statsAsync: AsyncValue.data(_fullStats()),
      ));
      await tester.pump();
      await tester.pump();

      expect(find.text('1250'), findsOneWidget);
      expect(find.text('42'), findsOneWidget);
      expect(find.text('68'), findsOneWidget);
    });

    testWidgets('shows 7 stat cards for full stats response', (tester) async {
      // 7 stat cards: Students, Active, Classes, Staff, Attendance, Collection, Invites
      await tester.pumpWidget(_buildScreen(
        statsAsync: AsyncValue.data(_fullStats()),
      ));
      await tester.pump();
      await tester.pump();

      expect(find.byType(Card), findsNWidgets(7));
    });

    testWidgets('shows zero values gracefully when stats are empty',
        (tester) async {
      await tester.pumpWidget(_buildScreen(
        statsAsync: const AsyncValue.data({}),
      ));
      await tester.pump();
      await tester.pump();

      // All stats default to 0 when absent
      expect(find.text('0'), findsWidgets);
    });

    testWidgets('shows school icon in header', (tester) async {
      await tester.pumpWidget(_buildScreen(
        statsAsync: const AsyncValue.data({}),
      ));
      await tester.pump();
      await tester.pump();

      expect(find.byIcon(Icons.school), findsOneWidget);
    });

    testWidgets('attendance rate shown with % suffix', (tester) async {
      await tester.pumpWidget(_buildScreen(
        statsAsync: AsyncValue.data({'attendanceRate': 94}),
      ));
      await tester.pump();
      await tester.pump();

      expect(find.text('94%'), findsOneWidget);
    });

    testWidgets('collection rate shown with % suffix', (tester) async {
      await tester.pumpWidget(_buildScreen(
        statsAsync: AsyncValue.data({'collectionRate': 87}),
      ));
      await tester.pump();
      await tester.pump();

      expect(find.text('87%'), findsOneWidget);
    });
  });

  group('HomeScreen — GridView layout', () {
    testWidgets('renders GridView for stats', (tester) async {
      await tester.pumpWidget(_buildScreen(
        statsAsync: AsyncValue.data(_fullStats()),
      ));
      await tester.pump();
      await tester.pump();

      expect(find.byType(GridView), findsOneWidget);
    });
  });
}
