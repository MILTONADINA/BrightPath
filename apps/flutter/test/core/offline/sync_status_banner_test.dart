import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_status_banner.dart';
import 'package:brightpath/core/offline/sync_service.dart';

void main() {
  Widget _buildWidget({
    int failedCount = 0,
    int pendingCount = 0,
  }) {
    return ProviderScope(
      overrides: [
        syncStateProvider.overrideWithValue(
          SyncState(failedCount: failedCount, pendingCount: pendingCount),
        ),
        // Override syncServiceProvider to avoid needing ApiClient
        syncServiceProvider.overrideWith((_) => throw UnimplementedError()),
      ],
      child: MaterialApp(
        home: SyncStatusBanner(
          child: const Scaffold(
            body: Center(child: Text('App Content')),
          ),
        ),
      ),
    );
  }

  testWidgets('SyncStatusBanner renders child', (tester) async {
    await tester.pumpWidget(_buildWidget());
    expect(find.text('App Content'), findsOneWidget);
  });

  testWidgets('does not show banner when failedCount is 0', (tester) async {
    await tester.pumpWidget(_buildWidget(failedCount: 0));
    expect(find.byIcon(Icons.sync_problem), findsNothing);
    expect(find.text('Retry'), findsNothing);
  });

  testWidgets('shows banner when failedCount > 0', (tester) async {
    await tester.pumpWidget(_buildWidget(failedCount: 2));
    await tester.pump(); // allow addPostFrameCallback to execute
    expect(find.byIcon(Icons.sync_problem), findsOneWidget);
  });

  testWidgets('shows correct singular "change" for 1 failure', (tester) async {
    await tester.pumpWidget(_buildWidget(failedCount: 1));
    await tester.pump();
    expect(find.textContaining("1 change couldn't sync"), findsOneWidget);
  });

  testWidgets('shows correct plural "changes" for multiple failures',
      (tester) async {
    await tester.pumpWidget(_buildWidget(failedCount: 4));
    await tester.pump();
    expect(find.textContaining("4 changes couldn't sync"), findsOneWidget);
  });

  testWidgets('shows Retry and dismiss buttons when banner visible',
      (tester) async {
    await tester.pumpWidget(_buildWidget(failedCount: 2));
    await tester.pump();
    expect(find.text('Retry'), findsOneWidget);
    expect(find.byIcon(Icons.close), findsOneWidget);
  });

  testWidgets('dismiss button hides banner', (tester) async {
    await tester.pumpWidget(_buildWidget(failedCount: 2));
    await tester.pump();

    // Banner is visible
    expect(find.byIcon(Icons.sync_problem), findsOneWidget);

    // Tap dismiss
    await tester.tap(find.byIcon(Icons.close));
    await tester.pump();

    // Banner should be gone
    expect(find.byIcon(Icons.sync_problem), findsNothing);
  });

  testWidgets('child is always visible regardless of banner state',
      (tester) async {
    await tester.pumpWidget(_buildWidget(failedCount: 3));
    await tester.pump();
    expect(find.text('App Content'), findsOneWidget);
  });
}
