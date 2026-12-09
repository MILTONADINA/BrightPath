import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/dashboard/screens/home_screen.dart';

import 'home_screen_test_helpers.dart';

void main() {
  group('HomeScreen — data state', () {
    testWidgets('renders without error with stats', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          statsAsync: AsyncValue.data(fullStats()),
        ),
      );
      await tester.pump();
      await tester.pump();

      expect(find.byType(HomeScreen), findsOneWidget);
    });

    testWidgets('shows BrightPath AppBar title', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          statsAsync: const AsyncValue.data({}),
        ),
      );
      await tester.pump();
      await tester.pump();

      expect(find.text('BrightPath'), findsOneWidget);
    });

    testWidgets('shows Welcome to BrightPath heading', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          statsAsync: const AsyncValue.data({}),
        ),
      );
      await tester.pump();
      await tester.pump();

      expect(find.text('Welcome to BrightPath'), findsOneWidget);
    });

    testWidgets('shows daily dashboard subtitle', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          statsAsync: const AsyncValue.data({}),
        ),
      );
      await tester.pump();
      await tester.pump();

      expect(find.text('Your daily dashboard'), findsOneWidget);
    });

    testWidgets('shows stat card titles', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          statsAsync: AsyncValue.data(fullStats()),
        ),
      );
      await tester.pump();
      await tester.pump();

      expect(find.text('Students'), findsOneWidget);
      expect(find.text('Staff'), findsOneWidget);
      expect(find.text('Attendance'), findsOneWidget);
    });

    testWidgets('shows stat values from API response', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          statsAsync: AsyncValue.data(fullStats()),
        ),
      );
      await tester.pump();
      await tester.pump();

      expect(find.text('1250'), findsOneWidget);
      expect(find.text('42'), findsOneWidget);
      expect(find.text('68'), findsOneWidget);
    });

    testWidgets('shows 7 stat cards for full stats response', (tester) async {
      // 7 stat cards: Students, Active, Classes, Staff, Attendance, Collection, Invites
      await tester.pumpWidget(
        buildScreen(
          statsAsync: AsyncValue.data(fullStats()),
        ),
      );
      await tester.pump();
      await tester.pump();

      expect(find.byType(Card), findsNWidgets(7));
    });

    testWidgets(
        'hides the Collection tile when the backend omits collectionRate '
        '(non-finance roles)', (tester) async {
      // GET /analytics/dashboard/stats only includes collectionRate for
      // finance-capable roles — rendering "0%" for everyone else looked like
      // a real (alarming) figure.
      final stats = fullStats()..remove('collectionRate');
      await tester.pumpWidget(
        buildScreen(statsAsync: AsyncValue.data(stats)),
      );
      await tester.pump();
      await tester.pump();

      expect(find.text('Collection'), findsNothing);
      expect(find.byType(Card), findsNWidgets(6));
      // The finance shape keeps showing the real value.
      expect(find.text('Attendance'), findsOneWidget);
    });

    testWidgets('shows zero values gracefully when stats are empty',
        (tester) async {
      await tester.pumpWidget(
        buildScreen(
          statsAsync: const AsyncValue.data({}),
        ),
      );
      await tester.pump();
      await tester.pump();

      // All stats default to 0 when absent
      expect(find.text('0'), findsWidgets);
    });

    testWidgets('shows school icon in header', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          statsAsync: const AsyncValue.data({}),
        ),
      );
      await tester.pump();
      await tester.pump();

      expect(find.byIcon(Icons.school), findsOneWidget);
    });

    testWidgets('attendance rate shown with % suffix', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          statsAsync: const AsyncValue.data({'attendanceRate': 94}),
        ),
      );
      await tester.pump();
      await tester.pump();

      expect(find.text('94%'), findsOneWidget);
    });

    testWidgets('collection rate shown with % suffix', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          statsAsync: const AsyncValue.data({'collectionRate': 87}),
        ),
      );
      await tester.pump();
      await tester.pump();

      expect(find.text('87%'), findsOneWidget);
    });
  });

  group('HomeScreen — GridView layout', () {
    testWidgets('renders GridView for stats', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          statsAsync: AsyncValue.data(fullStats()),
        ),
      );
      await tester.pump();
      await tester.pump();

      expect(find.byType(GridView), findsOneWidget);
    });
  });
}
