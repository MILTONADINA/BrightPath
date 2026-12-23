// test/features/sync_repair/unmatched_work_test.dart
//
// Feature 27 FR-005, school binding (ruled 2026-12-23): a record already on the
// device with no school is never invisible to the signed-in person of its
// tenant, and nobody else sees it. Every screen case drives the production
// `routerProvider`.

import 'dart:convert';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_conflict_refresh.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/sync_status_banner.dart';
import 'package:brightpath/core/router/app_router.dart';
import 'package:brightpath/features/offline_attention/unmatched_work_section.dart';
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

const _heading = 'Cannot be matched to a school';
const _decisions = 'sync_conflict_decisions';

/// The person's own rows with no school.
const _mine = ['lost-failed', 'lost-conflict'];

/// School-less rows of other people, which must never appear.
const _theirs = ['lost-person', 'lost-tenant'];

SyncOperation _row(
  String id, {
  String userId = 'user-a',
  String tenantId = 'tenant-1',
  String school = '',
  SyncStatus status = SyncStatus.failed,
}) =>
    conflictedOp(
      id,
      table: 'table_${id.replaceAll('-', '_')}',
      userId: userId,
      tenantId: tenantId,
      schoolId: school,
      status: status,
    );

final _rows = [
  _row('lost-failed'),
  _row('lost-conflict', status: SyncStatus.conflicted),
  _row('lost-person', userId: 'user-b'),
  _row('lost-tenant', tenantId: 'tenant-2'),
];

class _App {
  _App(this.container, this.queue, this.storage);

  final ProviderContainer container;
  final SyncQueueManager queue;
  final FakeSecureStorage storage;

  Future<void> open(WidgetTester tester, String path) async {
    container.read(routerProvider).go(path);
    await _settle(tester);
  }

  String get location => container.read(routerProvider).state.uri.path;

  Set<String> get ids => queue.all.map((op) => op.id).toSet();

  SwitchingAuth get auth =>
      container.read(authProvider.notifier) as SwitchingAuth;
}

Future<void> _settle(WidgetTester tester) async {
  for (var i = 0; i < 6; i++) {
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 20)),
    );
    await tester.pump(const Duration(milliseconds: 100));
  }
}

Future<_App> _pump(
  WidgetTester tester, {
  List<SyncOperation>? rows,
  String? school = 'org-a',
  List<dynamic> overrides = const [],
  SyncQueueManager? device,
}) async {
  FlutterSecureStorage.setMockInitialValues({});
  tester.view.physicalSize = const Size(800, 1600);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  final keys = FakeSecureStorage();
  await writeSyncSessionUserFence(keys, 'user-a');
  await writeSyncSessionTenantFence(keys, 'tenant-1');
  await writeSyncSessionOrganizationFence(keys, school);
  addTearDown(() => clearSyncSessionFence(keys));
  // Written past the queue's school stamp, as an earlier app version left them.
  final storage = FakeSecureStorage();
  await SyncQueuePersistence(storage: storage).persist(rows ?? _rows);
  final queue = device ??
      SyncQueueManager(storage: storage, lock: InMemorySyncQueueLock());
  if (device == null) await queue.init();
  final db = AppDatabase(NativeDatabase.memory());
  // Closed after the container, which holds the live count query.
  addTearDown(db.close);
  final container = ProviderContainer(
    overrides: [
      authProvider.overrideWith(
        () => SwitchingAuth(fakeOrganizationId: school),
      ),
      apiClientProvider.overrideWithValue(RecordingBoundary()),
      connectivityProvider.overrideWith((ref) => Stream.value(true)),
      appDatabaseProvider.overrideWithValue(db),
      syncQueueProvider.overrideWithValue(queue),
      syncServiceProvider.overrideWith((_) => throw UnimplementedError()),
      ...overrides.cast(),
    ],
  );
  addTearDown(container.dispose);
  await tester.pumpWidget(
    UncontrolledProviderScope(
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
  return _App(container, queue, storage);
}

Finder _tile(String id) => find.byKey(ValueKey('unmatched-$id'));
Finder _copy(String id) => find.byKey(ValueKey('unmatched-copy-$id'));
Finder _delete(String id) => find.byKey(ValueKey('unmatched-delete-$id'));

List<String> _clipboard(WidgetTester tester) {
  final copied = <String>[];
  tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
    SystemChannels.platform,
    (call) async {
      if (call.method == 'Clipboard.setData') {
        copied.add((call.arguments as Map)['text'] as String);
      }
      return null;
    },
  );
  addTearDown(
    () => tester.binding.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform, null),
  );
  return copied;
}

/// Ends the live queries before the database closes.
Future<void> _end(WidgetTester tester) async {
  await tester.pumpWidget(const SizedBox());
  await tester.pump(const Duration(minutes: 2));
}

void main() {
  for (final (session, school) in const [
    ('with a school', 'org-a'),
    ('with no school', null),
  ]) {
    testWidgets(
        'a session $session finds its own school-less rows under their own '
        'heading, and nobody else\'s', (tester) async {
      final app = await _pump(tester, school: school);
      await app.open(tester, '/offline/attention');

      expect(app.location, '/offline/attention');
      expect(find.text(_heading), findsOneWidget);
      for (final id in _mine) {
        expect(_tile(id), findsOneWidget, reason: id);
      }
      for (final id in _theirs) {
        expect(_tile(id), findsNothing, reason: id);
        expect(find.textContaining(id), findsNothing, reason: id);
      }
      expect(find.text('Nothing needs attention'), findsNothing);
      await _end(tester);
    });
  }

  testWidgets('Copy takes that one row', (tester) async {
    final copied = _clipboard(tester);
    final app = await _pump(tester);
    await app.open(tester, '/offline/attention');

    await tester.tap(_copy('lost-failed'));
    await _settle(tester);

    expect(copied.single, contains('"operationId": "lost-failed"'));
    for (final other in ['lost-conflict', ..._theirs]) {
      expect(copied.single, isNot(contains(other)));
    }
    expect(app.ids, containsAll(_mine));
    await _end(tester);
  });

  for (final id in _mine) {
    testWidgets('Delete asks first, offers the copy, and removes only $id',
        (tester) async {
      final app = await _pump(tester);
      await app.open(tester, '/offline/attention');

      await tester.tap(_delete(id));
      await _settle(tester);
      expect(find.textContaining('permanently removes'), findsOneWidget);
      await tester.tap(find.widgetWithText(TextButton, 'Cancel'));
      await _settle(tester);
      expect(app.ids, _rows.map((op) => op.id).toSet());

      await tester.tap(_delete(id));
      await _settle(tester);
      await tester.tap(find.widgetWithText(FilledButton, 'Delete'));
      await _settle(tester);

      expect(app.ids, _rows.map((op) => op.id).toSet()..remove(id));
      expect(_tile(id), findsNothing);
      final log = await const FlutterSecureStorage().read(key: _decisions);
      expect(
        [for (final entry in jsonDecode(log!) as List) entry['decision']],
        ['delete_unmatched'],
      );
      await _end(tester);
    });
  }

  for (final (id, reloads) in const [
    ('lost-conflict', true),
    ('lost-failed', false),
  ]) {
    testWidgets(
        'with an open editor that cannot reload, $id is '
        '${reloads ? 'kept until that screen is closed' : 'deleted'}',
        (tester) async {
      final editor = Object();
      final registry = SyncConflictRefreshRegistry()
        ..register(
          owner: editor,
          tables: {'table_lost_conflict', 'table_lost_failed'},
          callback: (_) async => throw StateError('server unreachable'),
        );
      final app = await _pump(
        tester,
        overrides: [
          syncConflictRefreshRegistryProvider.overrideWithValue(registry),
        ],
      );
      await app.open(tester, '/offline/attention');

      await tester.tap(_delete(id));
      await _settle(tester);
      await tester.tap(find.widgetWithText(FilledButton, 'Delete'));
      await _settle(tester);

      expect(app.ids.contains(id), reloads);
      expect(
        find.textContaining('Close that screen'),
        reloads ? findsOneWidget : findsNothing,
      );
      await _end(tester);
    });
  }

  testWidgets('a change of person while the warning is open deletes nothing',
      (tester) async {
    final app = await _pump(tester);
    await app.open(tester, '/offline/attention');
    await tester.tap(_delete('lost-failed'));
    await _settle(tester);

    app.auth.switchTo('user-b');
    await tester.tap(find.widgetWithText(FilledButton, 'Delete'));
    await _settle(tester);

    expect(app.ids, _rows.map((op) => op.id).toSet());
    await _end(tester);
  });

  for (final screen in ['/offline', '/sync/repair', '/sync/conflicts']) {
    testWidgets('$screen says they are there and opens them', (tester) async {
      final app = await _pump(tester);
      await app.open(tester, screen);

      expect(
        find.text('2 changes on this phone cannot be matched to a school.'),
        findsOneWidget,
      );
      expect(find.textContaining('not from your current school'), findsNothing);
      expect(find.textContaining('waiting to sync'), findsNothing);
      // The notice takes its own lines only; the screen keeps the rest.
      expect(
        tester.getSize(find.byType(UnmatchedWorkNotice)).height,
        lessThan(200),
      );
      await tester.tap(find.byKey(const ValueKey('unmatched-open')));
      await _settle(tester);

      expect(app.location, '/offline/attention');
      expect(_tile('lost-failed'), findsOneWidget);
      await _end(tester);
    });

    testWidgets('$screen says nothing of other people\'s school-less rows',
        (tester) async {
      final app = await _pump(
        tester,
        rows: [
          for (final row in _rows)
            if (_theirs.contains(row.id)) row,
        ],
      );
      await app.open(tester, screen);

      expect(
        find.textContaining('cannot be matched to a school'),
        findsNothing,
      );
      await _end(tester);
    });
  }

  testWidgets(
      'on the production store a waiting catalogued record with no school is '
      'held, listed, counted, copied and deleted for good', (tester) async {
    final copied = _clipboard(tester);
    final db = AppDatabase(NativeDatabase.memory());
    // Closed after the container, which holds the queue.
    addTearDown(db.close);
    SyncQueueManager reopened() =>
        driftSyncQueue(db, legacyStorage: FakeSecureStorage());
    final queue = reopened();
    await tester.runAsync(() async {
      // Written past the queue's stamp, waiting, as an earlier version left it.
      await SyncQueueDriftStore(
        database: db,
        legacyStorage: FakeSecureStorage(),
      ).persist([
        SyncPayloads.attendanceOp(
          classId: 'class-1',
          date: '2026-11-12',
          studentStatuses: const {'stu-1': 'present'},
          tenantId: 'tenant-1',
          userId: 'user-a',
          recordId: 'row-1',
        ).copyWith(id: 'held-1'),
      ]);
      await queue.init();
    });
    expect(queue.all.single.status, SyncStatus.failed, reason: 'held');
    expect(queue.all.single.organizationId, isEmpty);

    final app = await _pump(tester, device: queue);
    await app.open(tester, '/home');
    expect(find.text("1 change couldn't sync."), findsOneWidget);

    await app.open(tester, '/offline/attention');
    expect(find.text(_heading), findsOneWidget);
    await tester.tap(_copy('held-1'));
    await _settle(tester);
    expect(copied.single, contains('"operationId": "held-1"'));

    await tester.tap(_delete('held-1'));
    await _settle(tester);
    await tester.tap(find.widgetWithText(FilledButton, 'Delete'));
    await _settle(tester);

    expect(_tile('held-1'), findsNothing);
    final again = reopened();
    await tester.runAsync(again.init);
    expect(again.all, isEmpty);
    await _end(tester);
  });

  testWidgets('the banner counts a school-less failed change', (tester) async {
    final app = await _pump(tester);
    await app.open(tester, '/home');

    expect(find.text("1 change couldn't sync."), findsOneWidget);
    await _end(tester);
  });
}
