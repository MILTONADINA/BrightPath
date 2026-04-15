import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/shared/widgets/sync_status_indicator.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';

void main() {
  Widget _buildWidget({
    bool isOnline = true,
    int pendingCount = 0,
    int failedCount = 0,
  }) {
    return ProviderScope(
      overrides: [
        isOnlineProvider.overrideWithValue(isOnline),
        syncStateProvider.overrideWithValue(
          SyncState(
            pendingCount: pendingCount,
            failedCount: failedCount,
          ),
        ),
      ],
      child: const MaterialApp(
        home: Scaffold(
          appBar: null,
          body: Center(child: SyncStatusIndicator()),
        ),
      ),
    );
  }

  testWidgets('SyncStatusIndicator renders', (tester) async {
    await tester.pumpWidget(_buildWidget());
    expect(find.byType(SyncStatusIndicator), findsOneWidget);
  });

  testWidgets('shows cloud_off icon when offline', (tester) async {
    await tester.pumpWidget(_buildWidget(isOnline: false));
    expect(find.byIcon(Icons.cloud_off), findsOneWidget);
  });

  testWidgets('shows cloud_done icon when online and synced', (tester) async {
    await tester.pumpWidget(_buildWidget(isOnline: true));
    expect(find.byIcon(Icons.cloud_done), findsOneWidget);
  });

  testWidgets('shows sync icon with badge when pending operations exist',
      (tester) async {
    await tester.pumpWidget(_buildWidget(isOnline: true, pendingCount: 5));
    expect(find.byIcon(Icons.sync), findsOneWidget);
    expect(find.text('5'), findsOneWidget);
  });

  testWidgets('shows sync_problem icon with badge when failures exist',
      (tester) async {
    await tester.pumpWidget(
        _buildWidget(isOnline: true, failedCount: 2));
    expect(find.byIcon(Icons.sync_problem), findsOneWidget);
    expect(find.text('2'), findsOneWidget);
  });

  testWidgets('offline tooltip message is correct', (tester) async {
    await tester.pumpWidget(_buildWidget(isOnline: false));
    final tooltip = tester.widget<Tooltip>(find.byType(Tooltip).first);
    expect(tooltip.message,
        'Offline — changes will sync when connected');
  });

  testWidgets('all synced tooltip message is correct', (tester) async {
    await tester.pumpWidget(_buildWidget(isOnline: true));
    final tooltip = tester.widget<Tooltip>(find.byType(Tooltip).first);
    expect(tooltip.message, 'All synced');
  });

  testWidgets('pending tooltip shows count', (tester) async {
    await tester.pumpWidget(_buildWidget(isOnline: true, pendingCount: 3));
    final tooltip = tester.widget<Tooltip>(find.byType(Tooltip).first);
    expect(tooltip.message, '3 changes syncing...');
  });

  testWidgets('failed tooltip shows count', (tester) async {
    await tester.pumpWidget(_buildWidget(isOnline: true, failedCount: 1));
    final tooltip = tester.widget<Tooltip>(find.byType(Tooltip).first);
    expect(tooltip.message, '1 sync failures');
  });
}
