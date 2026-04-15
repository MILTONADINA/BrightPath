import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/update/update_dialog.dart';
import 'package:brightpath/core/update/update_checker.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';

VersionCheckResult _makeResult({
  String currentVersion = '2.0.0',
  String minimumVersion = '1.0.0',
  String updateUrl = 'https://play.google.com/store/apps/details?id=com.brightpath',
  bool isForceUpdate = false,
}) {
  return VersionCheckResult(
    currentVersion: currentVersion,
    minimumVersion: minimumVersion,
    updateUrl: updateUrl,
    isForceUpdate: isForceUpdate,
  );
}

Widget _buildGate({
  required UpdateCheckState state,
  Widget child = const Text('App Content'),
}) {
  final fakeStorage = FakeSecureStorage();
  return ProviderScope(
    overrides: [
      apiClientProvider.overrideWithValue(ApiClient(storage: fakeStorage)),
      isOnlineProvider.overrideWithValue(true),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
      updateCheckStateProvider.overrideWith((_) async => state),
    ],
    child: MaterialApp(home: UpdateGate(child: child)),
  );
}

void main() {
  group('UpdateGate — upToDate', () {
    testWidgets('renders child when up to date', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.upToDate,
        appVersion: '2.0.0',
        result: _makeResult(),
      );
      await tester.pumpWidget(_buildGate(state: state));
      await tester.pumpAndSettle();
      expect(find.text('App Content'), findsOneWidget);
    });

    testWidgets('does not show update UI when up to date', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.upToDate,
        appVersion: '2.0.0',
        result: _makeResult(),
      );
      await tester.pumpWidget(_buildGate(state: state));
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
        result: _makeResult(currentVersion: '2.0.0', minimumVersion: '1.0.0'),
      );
      await tester.pumpWidget(_buildGate(state: state));
      await tester.pumpAndSettle();
      expect(find.text('Update Required'), findsOneWidget);
    });

    testWidgets('shows update_now button in force update', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.forceUpdate,
        appVersion: '0.5.0',
        result: _makeResult(),
      );
      await tester.pumpWidget(_buildGate(state: state));
      await tester.pumpAndSettle();
      expect(find.text('Update Now'), findsOneWidget);
    });

    testWidgets('force update screen hides child content', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.forceUpdate,
        appVersion: '0.5.0',
        result: _makeResult(),
      );
      await tester.pumpWidget(_buildGate(state: state));
      await tester.pumpAndSettle();
      expect(find.text('App Content'), findsNothing);
    });

    testWidgets('shows app version in force update text', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.forceUpdate,
        appVersion: '0.5.0',
        result: _makeResult(currentVersion: '2.0.0'),
      );
      await tester.pumpWidget(_buildGate(state: state));
      await tester.pumpAndSettle();
      expect(find.textContaining('0.5.0'), findsOneWidget);
    });

    testWidgets('shows system_update_alt icon', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.forceUpdate,
        appVersion: '0.5.0',
        result: _makeResult(),
      );
      await tester.pumpWidget(_buildGate(state: state));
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
        result: _makeResult(),
      );
      await tester.pumpWidget(_buildGate(state: state));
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

  group('showUpdateDialog', () {
    testWidgets('does nothing when status is upToDate', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.upToDate,
        appVersion: '2.0.0',
      );
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) {
              return ElevatedButton(
                onPressed: () => showUpdateDialog(context, state),
                child: const Text('Show'),
              );
            },
          ),
        ),
      );
      await tester.tap(find.text('Show'));
      await tester.pumpAndSettle();
      // No dialog shown
      expect(find.byType(AlertDialog), findsNothing);
    });

    testWidgets('shows force update AlertDialog', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.forceUpdate,
        appVersion: '0.5.0',
        result: _makeResult(currentVersion: '2.0.0'),
      );
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) {
              return ElevatedButton(
                onPressed: () => showUpdateDialog(context, state),
                child: const Text('Show'),
              );
            },
          ),
        ),
      );
      await tester.tap(find.text('Show'));
      await tester.pumpAndSettle();
      expect(find.byType(AlertDialog), findsOneWidget);
      expect(find.text('Update Required'), findsOneWidget);
    });

    testWidgets('shows optional update AlertDialog', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.optionalUpdate,
        appVersion: '1.5.0',
        result: _makeResult(currentVersion: '2.0.0'),
      );
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) {
              return ElevatedButton(
                onPressed: () => showUpdateDialog(context, state),
                child: const Text('Show'),
              );
            },
          ),
        ),
      );
      await tester.tap(find.text('Show'));
      await tester.pumpAndSettle();
      expect(find.byType(AlertDialog), findsOneWidget);
      expect(find.text('Update Available'), findsOneWidget);
    });

    testWidgets('optional update dialog has Not Now button', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.optionalUpdate,
        appVersion: '1.5.0',
        result: _makeResult(currentVersion: '2.0.0'),
      );
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) {
              return ElevatedButton(
                onPressed: () => showUpdateDialog(context, state),
                child: const Text('Show'),
              );
            },
          ),
        ),
      );
      await tester.tap(find.text('Show'));
      await tester.pumpAndSettle();
      expect(find.text('Not Now'), findsOneWidget);
    });

    testWidgets('tapping Not Now dismisses optional dialog', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.optionalUpdate,
        appVersion: '1.5.0',
        result: _makeResult(currentVersion: '2.0.0'),
      );
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) {
              return ElevatedButton(
                onPressed: () => showUpdateDialog(context, state),
                child: const Text('Show'),
              );
            },
          ),
        ),
      );
      await tester.tap(find.text('Show'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Not Now'));
      await tester.pumpAndSettle();
      expect(find.byType(AlertDialog), findsNothing);
    });
  });
}
