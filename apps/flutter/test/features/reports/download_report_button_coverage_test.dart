import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/reports/download_report_button.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';

// Coverage-focused widget tests for DownloadReportButton.
//
// DownloadReportButton is a ConsumerStatefulWidget that renders synchronously
// (no fetch-on-build). The interesting branches are inside _download():
//   * the loading UI (spinner + "Downloading..." label, disabled button)
//   * the SnackBar error branches after the real Dio call fails.
//
// In the test environment there is no server, so the real ApiClient's Dio
// raises a DioException (connection error). That drives the
// `on DioException` branch which shows the red "Failed to download report"
// SnackBar. No Supabase / network / platform channels are touched beyond the
// in-memory FakeSecureStorage.

const _terms = [
  ReportTermOption(id: 'term-uuid-1', label: 'Term 1'),
  ReportTermOption(id: 'term-uuid-2', label: 'Term 2'),
  ReportTermOption(id: 'term-uuid-3', label: 'Term 3'),
];

Widget _buildButton({
  String studentId = 'stu-1',
  String studentName = 'Alice Mwangi',
  int academicYear = 2026,
  List<ReportTermOption> terms = _terms,
}) {
  final fakeStorage = FakeSecureStorage();
  return ProviderScope(
    overrides: [
      apiClientProvider.overrideWithValue(ApiClient(storage: fakeStorage)),
      isOnlineProvider.overrideWithValue(true),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
    ],
    child: MaterialApp(
      home: Scaffold(
        body: DownloadReportButton(
          studentId: studentId,
          studentName: studentName,
          academicYear: academicYear,
          terms: terms,
        ),
      ),
    ),
  );
}

void main() {
  group('DownloadReportButton coverage', () {
    testWidgets('tapping the button enters the loading state', (tester) async {
      await tester.pumpWidget(_buildButton());
      // Tap and pump a single frame: setState(_isLoading = true) has run but
      // the async download has not completed, so the loading UI is visible.
      await tester.tap(find.byType(OutlinedButton));
      await tester.pump();

      expect(find.text('Downloading...'), findsOneWidget);
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
      // Settle the failed download so no timers leak.
      await tester.pumpAndSettle(const Duration(seconds: 5));
    });

    testWidgets('button is disabled while loading', (tester) async {
      await tester.pumpWidget(_buildButton());
      await tester.tap(find.byType(OutlinedButton));
      await tester.pump();

      final button = tester.widget<OutlinedButton>(find.byType(OutlinedButton));
      expect(button.onPressed, isNull);
      await tester.pumpAndSettle(const Duration(seconds: 5));
    });

    testWidgets('download icon is replaced by spinner while loading',
        (tester) async {
      await tester.pumpWidget(_buildButton());
      // Idle: download icon present.
      expect(find.byIcon(Icons.download), findsOneWidget);

      await tester.tap(find.byType(OutlinedButton));
      await tester.pump();

      // Loading: download icon gone, spinner shown.
      expect(find.byIcon(Icons.download), findsNothing);
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
      await tester.pumpAndSettle(const Duration(seconds: 5));
    });

    testWidgets('failed download surfaces an error SnackBar', (tester) async {
      await tester.pumpWidget(_buildButton());
      await tester.tap(find.byType(OutlinedButton));
      // Let the async download fail (no server -> DioException) and the
      // SnackBar appear, then start to settle.
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));

      expect(find.byType(SnackBar), findsOneWidget);
      await tester.pumpAndSettle(const Duration(seconds: 5));
    });

    testWidgets('button reverts to idle after a failed download',
        (tester) async {
      await tester.pumpWidget(_buildButton());
      await tester.tap(find.byType(OutlinedButton));
      await tester.pumpAndSettle(const Duration(seconds: 5));

      // finally{} restores _isLoading = false -> idle label + enabled button.
      expect(find.text('Report Card'), findsOneWidget);
      expect(find.text('Downloading...'), findsNothing);
      final button = tester.widget<OutlinedButton>(find.byType(OutlinedButton));
      expect(button.onPressed, isNotNull);
    });

    testWidgets('selecting Term 3 then downloading still uses the button',
        (tester) async {
      await tester.pumpWidget(_buildButton());

      // Change the selected term via the dropdown onChanged branch.
      await tester.tap(find.byType(DropdownButton<String>));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Term 3').last);
      await tester.pumpAndSettle();
      expect(find.text('Term 3'), findsOneWidget);

      // Download with the new term selected.
      await tester.tap(find.byType(OutlinedButton));
      await tester.pump();
      expect(find.text('Downloading...'), findsOneWidget);
      await tester.pumpAndSettle(const Duration(seconds: 5));
      expect(find.text('Report Card'), findsOneWidget);
    });

    testWidgets('custom academicYear and studentName render without throwing',
        (tester) async {
      await tester.pumpWidget(
        _buildButton(
          studentId: 'stu-99',
          studentName: "O'Brien Mwangi-Test",
          academicYear: 2025,
        ),
      );
      expect(find.byType(DownloadReportButton), findsOneWidget);
      expect(find.text('Report Card'), findsOneWidget);
    });

    testWidgets('double-tap does not start a second download while loading',
        (tester) async {
      await tester.pumpWidget(_buildButton());
      await tester.tap(find.byType(OutlinedButton));
      await tester.pump();
      // onPressed is null now, so a second tap is a no-op (button disabled).
      expect(find.text('Downloading...'), findsOneWidget);
      await tester.tap(find.byType(OutlinedButton), warnIfMissed: false);
      await tester.pump();
      expect(find.text('Downloading...'), findsOneWidget);
      await tester.pumpAndSettle(const Duration(seconds: 5));
    });
  });
}
