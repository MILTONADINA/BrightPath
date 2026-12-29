// test/features/sync_repair/custody_links_test.dart
//
// Feature 41 FR-009, local custody screens: every link on them lands on a
// screen the person can reach, or is shown as unavailable. Each enabled control
// is tapped, one fresh app per control, through the production `routerProvider`.

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/capabilities/capability_destination_rules.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_attention_state.dart';
import 'package:brightpath/core/offline/sync_next_action.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/sync_status_banner.dart';
import 'package:brightpath/core/router/app_router.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:brightpath/l10n/sync/sync_l10n.dart';
import 'package:drift/native.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/offline/sync_service_test_helpers.dart'
    show InMemorySyncQueueLock;
import '../../helpers/fake_secure_storage.dart';
import 'conflict_exit_host.dart' show RecordingBoundary, conflictedOp;
import 'reset_path_host.dart' show SwitchingAuth;

SyncOperation _row(
  String id,
  SyncStatus status, {
  String? error,
  String school = 'org-a',
}) =>
    conflictedOp(
      id,
      table: 'table_$id',
      status: status,
      schoolId: school,
      data: {'_conflict_id': 'conflict-$id'},
    )..lastError = error;

/// One row for each thing a card or a list row can offer.
final _rows = [
  _row('conflict', SyncStatus.conflicted),
  _row('failed', SyncStatus.failed),
  _row('sign_in', SyncStatus.pending, error: kAuthenticationRequiredNote),
  _row('update', SyncStatus.pending, error: attentionMarkerUnsupportedVersion),
  _row('access', SyncStatus.pending, error: attentionMarkerAccessConflict),
  _row('unmatched', SyncStatus.failed, school: ''),
];

const _sideStates = [
  'unauthorized',
  'revoked',
  'profileDisabled',
  'unsupportedAppVersion',
  'providerDegraded',
];

final _screens = [
  '/offline/attention',
  '/sync/repair',
  '/sync/conflicts',
  '/offline',
  '/offline/support',
  for (final state in _sideStates) '/offline/side-state/$state',
];

class _NoDrain implements SyncService {
  @override
  Future<int> processQueue({
    bool connectivityRestored = false,
    bool force = false,
  }) async =>
      0;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

Future<void> _settle(WidgetTester tester) async {
  for (var i = 0; i < 4; i++) {
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 20)),
    );
    await tester.pump(const Duration(milliseconds: 200));
  }
}

/// The app, fresh, showing [screen].
Future<ProviderContainer> _open(WidgetTester tester, String screen) async {
  await tester.pumpWidget(const SizedBox());
  await tester.pump(const Duration(minutes: 2));
  FlutterSecureStorage.setMockInitialValues({});
  final storage = FakeSecureStorage();
  await SyncQueuePersistence(storage: storage).persist(_rows);
  final queue = SyncQueueManager(
    storage: storage,
    lock: InMemorySyncQueueLock(),
  );
  await queue.init();
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  final container = ProviderContainer(
    overrides: [
      authProvider.overrideWith(
        () => SwitchingAuth(fakeOrganizationId: 'org-a'),
      ),
      apiClientProvider.overrideWithValue(RecordingBoundary()),
      connectivityProvider.overrideWith((ref) => Stream.value(true)),
      appDatabaseProvider.overrideWithValue(db),
      syncQueueProvider.overrideWithValue(queue),
      syncServiceProvider.overrideWithValue(_NoDrain()),
    ],
  );
  addTearDown(container.dispose);
  await tester.pumpWidget(
    UncontrolledProviderScope(
      key: UniqueKey(),
      container: container,
      child: MaterialApp.router(
        routerConfig: container.read(routerProvider),
        localizationsDelegates: const [
          SyncLocalizations.delegate,
          ...AppLocalizations.localizationsDelegates,
        ],
        supportedLocales: AppLocalizations.supportedLocales,
        builder: (context, child) => SyncStatusBanner(child: child!),
      ),
    ),
  );
  await tester.pump();
  container.read(routerProvider).go(screen);
  await _settle(tester);
  return container;
}

/// Everything on screen that reacts to a tap.
Finder get _controls => find.byWidgetPredicate(
      (widget) => widget is InkResponse && widget.onTap != null,
    );

String _location(ProviderContainer container) =>
    container.read(routerProvider).state.uri.path;

void main() {
  setUp(() async {
    final keys = FakeSecureStorage();
    await writeSyncSessionUserFence(keys, 'user-a');
    await writeSyncSessionTenantFence(keys, 'tenant-1');
    await writeSyncSessionOrganizationFence(keys, 'org-a');
    addTearDown(() => clearSyncSessionFence(keys));
  });

  for (final screen in _screens) {
    testWidgets('$screen: no control lands on the refusal page',
        (tester) async {
      tester.view.physicalSize = const Size(800, 6000);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      tester.binding.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (_) async => null);
      addTearDown(
        () => tester.binding.defaultBinaryMessenger
            .setMockMethodCallHandler(SystemChannels.platform, null),
      );

      var container = await _open(tester, screen);
      expect(_location(container), screen, reason: 'the screen is reachable');
      final count = _controls.evaluate().length;
      expect(count, greaterThan(0));

      final refused = <int>[];
      for (var i = 0; i < count; i++) {
        if (i > 0) container = await _open(tester, screen);
        await tester.tap(_controls.at(i), warnIfMissed: false);
        await _settle(tester);
        if (_location(container) == capabilityUnavailableRoute) refused.add(i);
      }

      expect(refused, isEmpty, reason: 'controls that lead nowhere');
      await tester.pumpWidget(const SizedBox());
      await tester.pump(const Duration(minutes: 2));
    });
  }

  testWidgets('the card actions reach the side states and support',
      (tester) async {
    tester.view.physicalSize = const Size(800, 6000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    var container = await _open(tester, '/offline/attention');
    final reached = <String>{};
    final count = _controls.evaluate().length;
    for (var i = 0; i < count; i++) {
      if (i > 0) container = await _open(tester, '/offline/attention');
      await tester.tap(_controls.at(i), warnIfMissed: false);
      await _settle(tester);
      reached.add(_location(container));
    }

    expect(
      reached,
      containsAll([
        '/offline/side-state/unauthorized',
        '/offline/side-state/unsupportedAppVersion',
        '/offline/side-state/revoked',
      ]),
    );
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(minutes: 2));
  });
}
