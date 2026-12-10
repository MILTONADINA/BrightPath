// test/core/offline/fr025_banner_wiring_test.dart
//
// FR-025 (BP-OFFLINE-STATUS-UX-001) wiring: the PRODUCTION SyncStatusBanner
// renders the derived status. Wi-Fi with NestJS unreachable never reads
// "synchronized"; one unresolved conflict keeps "all changes synced" false.
// Written, not run (owner order 2026-11-10).

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/sync_status_banner.dart';
import 'package:brightpath/core/offline/sync_status_derivation.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';

import '../../helpers/fake_auth_notifier.dart';

final _en = lookupAppLocalizations(const Locale('en'));

Widget _host({required SyncState state, required bool reachable}) =>
    ProviderScope(
      overrides: [
        authProvider.overrideWith(() => FakeAuthNotifier(fakeUserId: 'user-a')),
        syncStateProvider.overrideWithValue(state),
        isOnlineProvider.overrideWithValue(reachable),
        syncServiceProvider.overrideWith((_) => throw UnimplementedError()),
      ],
      child: const MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: SyncStatusBanner(child: Scaffold(body: Text('App'))),
      ),
    );

void main() {
  group('FR-025 production banner shows the derived status', () {
    testWidgets('Wi-Fi up, NestJS unreachable: "not synchronized"',
        (tester) async {
      await tester.pumpWidget(
        _host(state: const SyncState(), reachable: false),
      );
      expect(find.text(_en.syncStatusUnreachable), findsOneWidget);
      expect(find.text(_en.syncStatusSynchronized), findsNothing);
      expect(find.text('All synced'), findsNothing);
    });

    testWidgets('one open conflict keeps all-changes-synced false',
        (tester) async {
      await tester.pumpWidget(
        _host(state: const SyncState(conflictedCount: 1), reachable: true),
      );
      expect(find.text(_en.syncStatusAttention), findsOneWidget);
      expect(find.text(_en.syncStatusSynchronized), findsNothing);
      expect(find.text(_en.syncStatusReview), findsOneWidget);
    });

    testWidgets('unreachable with a conflict still never reads synchronized',
        (tester) async {
      await tester.pumpWidget(
        _host(state: const SyncState(conflictedCount: 1), reachable: false),
      );
      expect(find.text(_en.syncStatusUnreachable), findsOneWidget);
      expect(find.text(_en.syncStatusSynchronized), findsNothing);
    });

    testWidgets('status line is announced as a live region', (tester) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        _host(state: const SyncState(pendingCount: 2), reachable: true),
      );
      expect(
        find.bySemanticsLabel(
          _en.syncStatusSemantics(_en.syncStatusPending),
        ),
        findsOneWidget,
      );
      handle.dispose();
    });

    testWidgets('reachable and empty queue hides the status line',
        (tester) async {
      await tester.pumpWidget(
        _host(state: const SyncState(), reachable: true),
      );
      expect(find.byKey(const ValueKey('sync-status-label')), findsNothing);
    });
  });

  group('FR-025 pure contract', () {
    test('allChangesSynced is false for every non-synchronized status', () {
      for (final status in SyncDisplayStatus.values) {
        expect(
          allChangesSynced(status),
          status == SyncDisplayStatus.synchronized,
        );
      }
    });

    test('a single conflict derives attention, never synchronized', () {
      final status = deriveSyncDisplayStatus(
        state: const SyncState(conflictedCount: 1),
        serverReachable: true,
      );
      expect(status, SyncDisplayStatus.attention);
      expect(allChangesSynced(status), isFalse);
    });

    test('localized unreachable label differs from the synchronized label', () {
      expect(
        localizedSyncDisplayStatus(_en, SyncDisplayStatus.unreachable),
        isNot(localizedSyncDisplayStatus(_en, SyncDisplayStatus.synchronized)),
      );
    });
  });
}
