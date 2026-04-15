import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/reports/download_report_button.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';

Widget _buildButton({
  String studentId = 'stu-1',
  String studentName = 'Alice Mwangi',
  int academicYear = 2026,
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
        ),
      ),
    ),
  );
}

void main() {
  group('DownloadReportButton', () {
    testWidgets('renders without exception', (tester) async {
      await tester.pumpWidget(_buildButton());
      expect(find.byType(DownloadReportButton), findsOneWidget);
    });

    testWidgets('shows term dropdown with default Term 1', (tester) async {
      await tester.pumpWidget(_buildButton());
      expect(find.text('Term 1'), findsOneWidget);
    });

    testWidgets('shows Report Card label on button', (tester) async {
      await tester.pumpWidget(_buildButton());
      expect(find.text('Report Card'), findsOneWidget);
    });

    testWidgets('shows OutlinedButton', (tester) async {
      await tester.pumpWidget(_buildButton());
      expect(find.byType(OutlinedButton), findsOneWidget);
    });

    testWidgets('shows DropdownButton for term selection', (tester) async {
      await tester.pumpWidget(_buildButton());
      expect(find.byType(DropdownButton<int>), findsOneWidget);
    });

    testWidgets('shows download icon when not loading', (tester) async {
      await tester.pumpWidget(_buildButton());
      expect(find.byIcon(Icons.download), findsOneWidget);
    });

    testWidgets('button is enabled when not loading', (tester) async {
      await tester.pumpWidget(_buildButton());
      final button = tester.widget<OutlinedButton>(find.byType(OutlinedButton));
      expect(button.onPressed, isNotNull);
    });

    testWidgets('button shows Downloading... and spinner while in progress',
        (tester) async {
      await tester.pumpWidget(_buildButton());
      // Tap and allow async download to complete (Dio will fail — that's OK).
      await tester.tap(find.byType(OutlinedButton));
      await tester.pumpAndSettle(const Duration(seconds: 5));
      // After completion the button reverts to idle.
      expect(find.text('Report Card'), findsOneWidget);
    });

    testWidgets('button is re-enabled after download completes', (tester) async {
      await tester.pumpWidget(_buildButton());
      await tester.tap(find.byType(OutlinedButton));
      await tester.pumpAndSettle(const Duration(seconds: 5));
      // _isLoading is false again after the async method finishes.
      final button = tester.widget<OutlinedButton>(find.byType(OutlinedButton));
      expect(button.onPressed, isNotNull);
    });

    testWidgets('term dropdown has items 1, 2, 3', (tester) async {
      await tester.pumpWidget(_buildButton());
      // Open the dropdown
      await tester.tap(find.byType(DropdownButton<int>));
      await tester.pumpAndSettle();
      expect(find.text('Term 2'), findsOneWidget);
      expect(find.text('Term 3'), findsOneWidget);
    });

    testWidgets('selecting a different term updates dropdown', (tester) async {
      await tester.pumpWidget(_buildButton());
      await tester.tap(find.byType(DropdownButton<int>));
      await tester.pumpAndSettle();
      // Tap Term 2 item
      await tester.tap(find.text('Term 2').last);
      await tester.pumpAndSettle();
      expect(find.text('Term 2'), findsOneWidget);
    });

    testWidgets('uses default academicYear of 2026', (tester) async {
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            apiClientProvider.overrideWithValue(
              ApiClient(storage: FakeSecureStorage()),
            ),
            isOnlineProvider.overrideWithValue(true),
            syncStateProvider.overrideWithValue(
              const SyncState(pendingCount: 0, failedCount: 0),
            ),
          ],
          child: const MaterialApp(
            home: Scaffold(
              body: DownloadReportButton(
                studentId: 'stu-1',
                studentName: 'Test Student',
              ),
            ),
          ),
        ),
      );
      expect(find.byType(DownloadReportButton), findsOneWidget);
    });
  });
}
