import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/attendance/screens/attendance_detail_panels.dart';
import 'package:brightpath/core/ux/semantic_status_tokens.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';

Widget _wrap(Widget child) {
  return ProviderScope(
    overrides: [
      isOnlineProvider.overrideWithValue(true),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
    ],
    child: MaterialApp(home: Scaffold(body: child)),
  );
}

void main() {
  group('AttendanceEmptyDetail', () {
    testWidgets('renders without exception', (tester) async {
      await tester.pumpWidget(_wrap(const AttendanceEmptyDetail()));
      expect(find.byType(AttendanceEmptyDetail), findsOneWidget);
    });

    testWidgets('shows instructional text', (tester) async {
      await tester.pumpWidget(_wrap(const AttendanceEmptyDetail()));
      expect(find.text('Select a class to mark attendance'), findsOneWidget);
    });

    testWidgets('shows touch_app_outlined icon', (tester) async {
      await tester.pumpWidget(_wrap(const AttendanceEmptyDetail()));
      expect(find.byIcon(Icons.touch_app_outlined), findsOneWidget);
    });

    testWidgets('widget is centered', (tester) async {
      await tester.pumpWidget(_wrap(const AttendanceEmptyDetail()));
      expect(find.byType(Center), findsWidgets);
    });
  });

  group('AttendanceAlreadyMarkedPanel', () {
    Widget buildPanel(String className) {
      return _wrap(AttendanceAlreadyMarkedPanel(className: className));
    }

    testWidgets('renders without exception', (tester) async {
      await tester.pumpWidget(buildPanel('Grade 5A'));
      expect(find.byType(AttendanceAlreadyMarkedPanel), findsOneWidget);
    });

    testWidgets('shows class name', (tester) async {
      await tester.pumpWidget(buildPanel('Grade 7B'));
      expect(find.text('Grade 7B'), findsOneWidget);
    });

    testWidgets('shows already marked message', (tester) async {
      await tester.pumpWidget(buildPanel('Grade 5A'));
      expect(find.text('Attendance already marked'), findsOneWidget);
    });

    testWidgets('shows check_circle_outline icon in token success colour',
        (tester) async {
      await tester.pumpWidget(buildPanel('Grade 5A'));
      final icon = tester.widget<Icon>(find.byIcon(Icons.check_circle_outline));
      expect(
        icon.color,
        BrightPathStatusTokens.light.tokenFor(SemanticStatus.success).foreground,
      );
    });

    testWidgets('icon has size 56', (tester) async {
      await tester.pumpWidget(buildPanel('Grade 5A'));
      final icon = tester.widget<Icon>(find.byIcon(Icons.check_circle_outline));
      expect(icon.size, 56);
    });

    testWidgets('different class names render correctly', (tester) async {
      await tester.pumpWidget(buildPanel('Pre-Primary A'));
      expect(find.text('Pre-Primary A'), findsOneWidget);
    });
  });

  // MarkAttendanceScreen embeds AttendanceMarkingBody which fires a live Dio
  // request in initState. Those integration-style tests live in
  // attendance_marking_body_test.dart to keep this file timer-clean.
  group('MarkAttendancePanel', () {
    testWidgets('MarkAttendancePanel is a ConsumerWidget', (tester) async {
      // Smoke-test: simply verify the widget type is exported and can be
      // instantiated (rendering it would fire the API request).
      expect(
        const MarkAttendancePanel(
          classId: 'cls-1',
          className: 'Grade 5A',
          studentCount: 30,
        ),
        isA<MarkAttendancePanel>(),
      );
    });
  });
}
