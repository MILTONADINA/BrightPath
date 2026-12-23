import 'dart:io';
import 'dart:convert';
import 'dart:typed_data';
import 'dart:ui' show PlatformDispatcher;
import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/install_marker.dart';
import 'package:brightpath/core/offline/sync_queue_persistence.dart';
import 'package:brightpath/main.dart' as app;
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/local_store_files.dart';
import 'package:brightpath/core/database/local_store_key.dart';
import 'package:brightpath/core/database/local_store_open.dart';
import 'package:brightpath/core/database/local_store_recovery.dart';
import 'package:brightpath/core/database/local_store_recovery_notice.dart';
import 'package:brightpath/startup_recovery.dart';
import 'package:brightpath/core/offline/pull/drift_pull_stores.dart';
import 'package:brightpath/core/offline/pull/pull_client.dart';
import 'package:brightpath/core/offline/pull/pull_partition.dart';
import 'package:drift/native.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:path_provider_platform_interface/path_provider_platform_interface.dart';
import 'package:plugin_platform_interface/plugin_platform_interface.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Supabase;
import '../offline/pull/pull_fakes.dart';

class _Directories extends PathProviderPlatform
    with MockPlatformInterfaceMixin {
  _Directories(this.path);
  final String path;
  @override
  Future<String?> getApplicationSupportPath() async => path;
  @override
  Future<String?> getApplicationDocumentsPath() async => path;
}

class _Custodian implements LocalStoreKeyCustodian {
  Uint8List? value;
  Object? failure;
  bool retainOnDelete = false;
  int deleted = 0;
  int created = 0;
  void Function()? beforeDelete;
  @override
  Future<Uint8List?> read() async {
    final error = failure;
    if (error != null) throw error;
    return value;
  }
  @override
  Future<Uint8List> createVerified() async {
    created++;
    return value = Uint8List.fromList(List.filled(32, 7));
  }
  @override
  Future<void> delete() async {
    beforeDelete?.call();
    deleted++;
    if (!retainOnDelete) { value = null; failure = null; }
  }
}

void main() {
  testWidgets('foreground startup handles permanent loss before loading queues',
      (tester) async {
    final onError = FlutterError.onError;
    final onPlatformError = PlatformDispatcher.instance.onError;
    final home = await tester.runAsync(
      () => Directory.systemTemp.createTemp('bp-cold-loss-'),
    );
    addTearDown(() => home!.delete(recursive: true));
    PathProviderPlatform.instance = _Directories(home!.path);
    FlutterSecureStorage.setMockInitialValues({
      // A queue left by an earlier release: loading the queue migrates and
      // deletes it, so its presence shows the queue has not been loaded.
      SyncQueuePersistence.storageKey: '[]',
    });
    SharedPreferences.setMockInitialValues({});
    await tester.runAsync(() async {
      await SandboxInstallMarker(() async => home).write();
      // Store bytes with no key entry: permanent key loss.
      await File('${home.path}/brightpath.sqlite').writeAsBytes([1, 2, 3]);
      await app.main();
    });
    await tester.pumpAndSettle();
    final queue = await tester.runAsync(
      () => appSecureStorage.read(key: SyncQueuePersistence.storageKey),
    );
    // Restore the handlers main() installed before any expectation can fail.
    FlutterError.onError = onError;
    PlatformDispatcher.instance.onError = onPlatformError;
    await tester.runAsync(() => Supabase.instance.dispose());

    expect(find.byType(LocalStoreRecoveryNotice), findsOneWidget);
    expect(queue, '[]');
  });

  late Directory directory;
  late LocalStoreFiles files;
  late _Custodian custodian;
  late LocalStoreRecovery recovery;
  setUp(() async {
    directory = await Directory.systemTemp.createTemp('bp-store-loss-');
    files = LocalStoreFiles(File('${directory.path}/brightpath.sqlite'));
    custodian = _Custodian();
    recovery = LocalStoreRecovery(files: files, custodian: custodian);
  });
  tearDown(() async => directory.delete(recursive: true));

  Future<AppDatabase> open() => AppDatabase.open(
    custodian: custodian,
    directoryResolver: () async => directory,
    backupExcluder: (_) async {},
    executorFactory: (file, bytes) => NativeDatabase(
      file,
      setup: (database) => applyLocalStoreOpen(database, bytes),
    ),
  );

  Future<void> seedUnreadable() async {
    for (final file in files.all) { await file.writeAsBytes([1, 2, 3]); }
  }

  test('missing key purges all files, rekeys and starts with full-pull state', () async {
    await seedUnreadable();
    custodian.beforeDelete = () {
      expect(recovery.noticeFile.existsSync(), isTrue);
      expect(jsonDecode(recovery.noticeFile.readAsStringSync())['phase'], 'purge');
    };
    final database = await recovery.open(open);
    expect(custodian.deleted, 1);
    expect(custodian.created, 1);
    expect(await database.select(database.syncPullCheckpoints).get(), isEmpty);
    expect(await database.select(database.offlineIntents).get(), isEmpty);
    expect(await database.select(database.conductDrafts).get(), isEmpty);
    expect(await database.select(database.offlineOperationRecords).get(), isEmpty);
    expect(recovery.noticePending, isTrue);
    await database.close();
    final restarted = LocalStoreRecovery(files: files, custodian: custodian);
    final reopened = await restarted.open(open);
    expect(restarted.noticePending, isTrue);
    expect(custodian.deleted, 1);
    expect(custodian.created, 1);
    await restarted.acknowledge();
    expect(await restarted.noticeFile.exists(), isFalse);
    await reopened.close();
  });

  test('wrong key and malformed entry recover without reusing unreadable work', () async {
    final original = await open();
    await original.customStatement('CREATE TABLE old_work (value TEXT)');
    await original.customStatement("INSERT INTO old_work VALUES ('unsent-1')");
    await original.close();
    custodian.value = Uint8List.fromList(List.filled(32, 8));
    final database = await recovery.open(open);
    expect(
      await database.customSelect(
        "SELECT name FROM sqlite_master WHERE name = 'old_work'",
      ).get(),
      isEmpty,
    );
    expect(custodian.deleted, 1);
    await database.close();
    custodian.failure = const LocalStoreKeyLoss('malformed entry');
    final second = await recovery.open(open);
    expect(custodian.deleted, 2);
    await second.close();
  });

  test('fresh recovery sends a full pull without an old cursor and persists server progress', () async {
    await seedUnreadable();
    final database = await recovery.open(open);
    final checkpoint = DriftPullCheckpointStore(database);
    final world = FakeWorld();
    final requests = <Object?>[];
    final client = OfflinePullClient(
      profileEnabled: true, // Test-only; production admission is unchanged.
      fence: PartitionFence()..activate(partition()),
      checkpoints: checkpoint,
      descriptors: DriftDatasetDescriptorStore(database),
      transactions: DriftTransactionRunner(database), sink: FakeSink(world),
      post: (path, {data}) async {
        expect(path, '/sync/offline-pack');
        requests.add(data);
        return ok(
          {'success': true, 'data': {
            'data': {'students': <Object>[]},
            'cursor': 'cursor-1', 'lastSync': '2026-12-21T00:00:00Z',
          },},
          path,
        );
      },
    );
    expect(await client.pullOnce(partition(), ['students']), PullOutcome.applied);
    expect(requests.single, {'tables': ['students'], 'school_id': 'school-1'});
    expect((await checkpoint.read(partition()))?.cursor, 'cursor-1');
    expect(recovery.noticePending, isTrue);
    await database.close();
    final reopened = await open();
    expect(
      (await DriftPullCheckpointStore(reopened).read(partition()))?.cursor,
      'cursor-1',
    );
    await reopened.close();
  });

  test('transient storage, cipher and I/O refusals never erase', () async {
    await seedUnreadable();
    for (final error in [
      const LocalStoreKeyUnavailable('locked'),
      const LocalStoreCipherUnavailable(),
      const LocalStoreOpenDeferred('busy'),
    ]) {
      await expectLater(recovery.open(() async => throw error), throwsA(same(error)));
      expect(custodian.deleted, 0);
      expect(await files.main.readAsBytes(), [1, 2, 3]);
      expect(await recovery.noticeFile.exists(), isFalse);
    }
  });

  test('interrupted purge resumes but never while the adapter is locked', () async {
    await seedUnreadable();
    await recovery.noticeFile.writeAsString(
      jsonEncode({
        'cause': 'keyLoss', 'phase': 'purge', 'at': '2026-12-21T00:00:00Z',
      }),
    );
    custodian.failure = const LocalStoreKeyUnavailable('locked');
    await expectLater(recovery.open(open), throwsA(isA<LocalStoreKeyUnavailable>()));
    expect(custodian.deleted, 0);
    expect(await files.anyExists(), isTrue);
    custodian.failure = null;
    final database = await recovery.open(open);
    expect(custodian.deleted, 1);
    expect(recovery.noticePending, isTrue);
    await database.close();
  });

  test('failed erase blocks admission and keeps the journal for retry', () async {
    await seedUnreadable();
    custodian.value = Uint8List.fromList(List.filled(32, 8));
    custodian.retainOnDelete = true;
    await expectLater(
      recovery.open(() async => throw const LocalStoreKeyLoss('lost')),
      throwsA(isA<LocalStoreKeyUnavailable>()),
    );
    expect(await files.main.readAsBytes(), [1, 2, 3]);
    expect(jsonDecode(await recovery.noticeFile.readAsString())['phase'], 'purge');
    custodian.retainOnDelete = false;
    final database = await recovery.open(open);
    await database.close();
  });

  test('corrupt journal blocks admission without erasure or acknowledgement', () async {
    await recovery.noticeFile.writeAsString('invalid');
    await expectLater(recovery.open(open), throwsFormatException);
    expect(custodian.deleted, 0);
    await expectLater(recovery.acknowledge(), throwsFormatException);
  });

  testWidgets('indeterminate warning requires explicit acknowledgement', (tester) async {
    var acknowledged = 0;
    await tester.pumpWidget(
      LocalStoreRecoveryNotice(
        onAcknowledge: () async { acknowledged++; },
      ),
    );
    await tester.pumpAndSettle();
    expect(find.textContaining('indeterminate'), findsOneWidget);
    expect(find.textContaining('before repeating a possibly sent change'), findsOneWidget);
    expect(acknowledged, 0);
    await tester.tap(find.text('I understand — reload from the server'));
    await tester.pumpAndSettle();
    expect(acknowledged, 1);
  });

  testWidgets('database-open failures also reach startup retry without details', (tester) async {
    await startWithCriticalRecovery(
      initialize: () async {},
      onReady: () async => throw const LocalStoreOpenDeferred('private-details'),
    );
    await tester.pumpAndSettle();
    expect(find.text('Retry'), findsOneWidget);
    expect(find.textContaining('private-details'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('recovery notice fits a small phone and its action stays reachable',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(320, 480));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    var acknowledged = false;
    await tester.pumpWidget(
      LocalStoreRecoveryNotice(onAcknowledge: () async => acknowledged = true),
    );
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    await tester.ensureVisible(find.byType(FilledButton));
    await tester.tap(find.byType(FilledButton));
    await tester.pumpAndSettle();
    expect(acknowledged, isTrue);
  });

  testWidgets('interrupted recovery warns even when opening never succeeds', (tester) async {
    await startWithCriticalRecovery(
      initialize: () async {},
      onReady: () async => throw const LocalStoreRecoveryInterrupted(),
    );
    await tester.pumpAndSettle();
    expect(find.textContaining('Local changes are indeterminate'), findsOneWidget);
    expect(find.textContaining('Recovery is incomplete'), findsOneWidget);
    expect(find.text('Retry'), findsOneWidget);
  });
}
