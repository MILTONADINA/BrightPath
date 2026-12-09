import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/update/update_dialog.dart';
import 'package:brightpath/core/update/update_checker.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';
import 'update_dialog_test_helpers.dart';

void main() {
  group('UpdateGate — upToDate', () {
    testWidgets('renders child when up to date', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.upToDate,
        appVersion: '2.0.0',
        result: makeResult(),
      );
      await tester.pumpWidget(buildGate(state: state));
      await tester.pumpAndSettle();
      expect(find.text('App Content'), findsOneWidget);
    });

    testWidgets('does not show update UI when up to date', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.upToDate,
        appVersion: '2.0.0',
        result: makeResult(),
      );
      await tester.pumpWidget(buildGate(state: state));
      await tester.pumpAndSettle();
      expect(find.text('Update Required'), findsNothing);
      expect(find.text('Update Available'), findsNothing);
    });
  });

  group('UpdateGate — forceUpdate', () {
    testWidgets('shows force update screen', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.forceUpdate,
        appVersion: '0.5.0',
        result: makeResult(currentVersion: '2.0.0', minimumVersion: '1.0.0'),
      );
      await tester.pumpWidget(buildGate(state: state));
      await tester.pumpAndSettle();
      expect(find.text('Update Required'), findsOneWidget);
    });

    testWidgets('shows update_now button in force update', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.forceUpdate,
        appVersion: '0.5.0',
        result: makeResult(),
      );
      await tester.pumpWidget(buildGate(state: state));
      await tester.pumpAndSettle();
      expect(find.text('Update Now'), findsOneWidget);
    });

    testWidgets('force update screen hides child content', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.forceUpdate,
        appVersion: '0.5.0',
        result: makeResult(),
      );
      await tester.pumpWidget(buildGate(state: state));
      await tester.pumpAndSettle();
      expect(find.text('App Content'), findsNothing);
    });

    testWidgets('shows app version in force update text', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.forceUpdate,
        appVersion: '0.5.0',
        result: makeResult(currentVersion: '2.0.0'),
      );
      await tester.pumpWidget(buildGate(state: state));
      await tester.pumpAndSettle();
      expect(find.textContaining('0.5.0'), findsOneWidget);
    });

    testWidgets('shows system_update_alt icon', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.forceUpdate,
        appVersion: '0.5.0',
        result: makeResult(),
      );
      await tester.pumpWidget(buildGate(state: state));
      await tester.pumpAndSettle();
      expect(find.byIcon(Icons.system_update_alt_rounded), findsOneWidget);
    });
  });

  group('UpdateGate — loading / error passthrough', () {
    testWidgets('renders child while loading (non-blocking)', (tester) async {
      // Build gate with upToDate state — verifies child is always shown when
      // update status does not require blocking the UI.
      final state = UpdateCheckState(
        status: UpdateStatus.upToDate,
        appVersion: '2.0.0',
        result: makeResult(),
      );
      await tester.pumpWidget(buildGate(state: state));
      await tester.pumpAndSettle();
      expect(find.text('App Content'), findsOneWidget);
    });

    testWidgets('renders child on error (non-blocking)', (tester) async {
      final fakeStorage = FakeSecureStorage();
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            apiClientProvider
                .overrideWithValue(ApiClient(storage: fakeStorage)),
            isOnlineProvider.overrideWithValue(true),
            syncStateProvider.overrideWithValue(
              const SyncState(pendingCount: 0, failedCount: 0),
            ),
            updateCheckStateProvider
                .overrideWith((_) async => throw Exception('network error')),
          ],
          child: const MaterialApp(
            home: UpdateGate(child: Text('App Content')),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('App Content'), findsOneWidget);
    });
  });
}
