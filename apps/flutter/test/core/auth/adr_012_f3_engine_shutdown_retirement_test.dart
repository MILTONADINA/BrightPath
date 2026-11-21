// F3 ADR-012: the WorkManager engine registers the process-wide session
// coordinator (native_session_isolate_mutex) the first time it refreshes, and
// WorkManager destroys that engine as soon as the task Future resolves. Left
// behind, the name points at a dead port and every later foreground/background
// refresh exhausts its attempts and throws SessionRefreshUnavailable until the
// process restarts.
//
// Real code under test: runBackgroundSyncTask, NativeSessionIsolateMutex
// (retirement + stale-port reclaim), NativeSessionLock / NativeSessionAuthority
// running in REAL separate isolates. Faked only: the provider HTTP boundary
// (loopback server, reuse interval 0) and the shared secure-storage file.
import 'dart:convert';
import 'dart:io';
import 'dart:isolate';
import 'dart:ui' show IsolateNameServer;

import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/native_session_isolate_mutex.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart'
    show persistedRefreshToken;
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/background_sync.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import 'adr_012_f3_support.dart';

/// A WorkManager engine that refreshed first (so THIS isolate registered the
/// coordinator), runs one background task, then is destroyed by
/// `Isolate.exit` without any cleanup of its own.
Future<void> _engineThatRefreshesThenSyncs(List<Object> args) async {
  final out = args[0] as SendPort;
  final lease = await NativeSessionIsolateMutex().acquire();
  lease.release();
  final storage = FakeSecureStorage()
    ..seed(syncUserIdKey, 'user-1')
    ..seed(syncTenantIdKey, 'tenant-1');
  final reported = await runBackgroundSyncTask(
    storage: storage,
    databaseFactory: () async => AppDatabase(NativeDatabase.memory()),
  );
  Isolate.exit(out, reported);
}

/// A second engine that queues for the production mutex behind the owner and
/// reports whether it obtained a lease, so a retirement that leaves it hanging
/// fails instead of hanging the suite.
Future<void> _queuedEngine(List<Object> args) async {
  final out = args[0] as SendPort;
  try {
    final lease = await NativeSessionIsolateMutex(
      name: args[1] as String,
      attemptTimeout: const Duration(milliseconds: 200),
      attempts: 6,
    ).acquire();
    lease.release();
    Isolate.exit(out, 'lease');
  } on NativeSessionMutexUnavailable {
    Isolate.exit(out, 'unavailable');
  }
}

void main() {
  const productionName = NativeSessionIsolateMutex.defaultName;

  late Directory dir;
  late ReuseDetectingProvider provider;
  late String storagePath;
  late String lockPath;
  late String mutexName;
  var seq = 0;

  setUp(() async {
    IsolateNameServer.removePortNameMapping(productionName);
    dir = await Directory.systemTemp.createTemp('bp-f3-shutdown-');
    storagePath = '${dir.path}/keychain.json';
    lockPath = '${dir.path}/native_session.lock';
    mutexName = 'bp.test.f3.shutdown.$pid.${seq++}';
    provider = await ReuseDetectingProvider.start(seedRefresh: 'rt-0');
    await File(storagePath).writeAsString(
      jsonEncode({f3Key: seededEntry('rt-0', 'gen-A')}),
    );
  });

  tearDown(() async {
    IsolateNameServer.removePortNameMapping(productionName);
    NativeSessionIsolateMutex.disposeForTesting(mutexName);
    await provider.close();
    await dir.delete(recursive: true);
  });

  NativeSessionAuthority localAuthority({Duration? attempt}) =>
      backgroundAuthority(
        storagePath: storagePath,
        lockPath: lockPath,
        mutexName: mutexName,
        providerPort: provider.port,
        attemptTimeout: attempt ?? const Duration(seconds: 3),
        reclaimSilence: const Duration(milliseconds: 250),
      );

  Map<String, dynamic> stored() =>
      (jsonDecode(File(storagePath).readAsStringSync()) as Map)
          .cast<String, dynamic>();

  test(
    'F3 ADR-012 a background task that registered the session coordinator '
    'retires it before WorkManager destroys the engine',
    () async {
      // The engine refreshed first, so this isolate owns the registered name.
      final lease = await NativeSessionIsolateMutex().acquire();
      expect(IsolateNameServer.lookupPortByName(productionName), isNotNull);
      lease.release();
      final storage = FakeSecureStorage()
        ..seed(syncUserIdKey, 'user-1')
        ..seed(syncTenantIdKey, 'tenant-1');

      expect(
        await runBackgroundSyncTask(
          storage: storage,
          databaseFactory: () async => AppDatabase(NativeDatabase.memory()),
        ),
        isTrue,
      );
      expect(
        IsolateNameServer.lookupPortByName(productionName),
        isNull,
        reason: 'the engine that registered it is destroyed on return',
      );
      // A later acquirer elects a live coordinator instead of the dead port.
      final again = await NativeSessionIsolateMutex().acquire();
      again.release();
    },
  );

  test(
    'F3 ADR-012 retiring the coordinator answers a queued waiter instead of '
    'leaving it hanging',
    () async {
      final held = await NativeSessionIsolateMutex().acquire();
      final exited = ReceivePort();
      await Isolate.spawn(_queuedEngine, [exited.sendPort, productionName]);
      // The waiter is queued behind this isolate's lease, not granted.
      await Future<void>.delayed(const Duration(milliseconds: 100));
      await NativeSessionIsolateMutex.retireOwnedCoordinator();
      expect(
        await exited.first.timeout(const Duration(seconds: 10)),
        'lease',
        reason: 'a rejected waiter re-acquires instead of hanging',
      );
      exited.close();
      held.release();
    },
  );

  test(
    'F3 ADR-012 after the background engine dies, a later refresh contacts '
    'the provider exactly once and succeeds',
    () async {
      final exited = ReceivePort();
      await Isolate.spawn(_engineThatRefreshesThenSyncs, [exited.sendPort]);
      expect(await exited.first.timeout(const Duration(seconds: 30)), isTrue);
      exited.close();

      // The later foreground/background refresh goes through the production
      // name — the one the dead engine must not have left behind.
      final later = backgroundAuthority(
        storagePath: storagePath,
        lockPath: lockPath,
        mutexName: productionName,
        providerPort: provider.port,
        attemptTimeout: const Duration(milliseconds: 100),
      );
      expect(await later.refresh(), 'at-1-REUSABLE');
      expect(provider.requests, 1);
      expect(provider.rotations, 1);
      expect(provider.reuseRevocations, 0);
      expect(persistedRefreshToken(stored()[f3Key] as String), 'rt-1');
    },
  );

  test(
    'F3 ADR-012 a port left dead by a crash is reclaimed only after a whole '
    'silence window, and the reclaimed name has exactly one owner',
    () async {
      final exited = ReceivePort();
      await Isolate.spawn(registerAndExit, [mutexName, exited.sendPort]);
      await exited.first;
      exited.close();
      final stale = IsolateNameServer.lookupPortByName(mutexName);
      expect(stale, isNotNull);

      final authority = localAuthority(
        attempt: const Duration(milliseconds: 100),
      );
      // Fails closed, no provider call, and the name is not dropped on one
      // silent round: silence alone does not prove death.
      await expectLater(
        authority.refresh(),
        throwsA(isA<SessionRefreshUnavailable>()),
      );
      expect(provider.requests, 0);
      expect(IsolateNameServer.lookupPortByName(mutexName), stale);

      await Future<void>.delayed(const Duration(milliseconds: 350));
      final foreground = authority.refresh();
      await provider.firstRequest.future;
      // A second engine through the reclaimed name must queue behind the
      // owner, not become a second owner.
      final background = await refreshInIsolatesTogether(
        count: 1,
        storagePath: storagePath,
        lockPath: lockPath,
        mutexName: mutexName,
        providerPort: provider.port,
      );
      expect(await foreground, 'at-1-REUSABLE');
      expect(background.single, 'at-1-REUSABLE');
      expect(provider.requests, 1, reason: 'one owner, one provider call');
      expect(provider.rotations, 1);
      expect(provider.reuseRevocations, 0);
      expect(IsolateNameServer.lookupPortByName(mutexName), isNot(stale));
    },
  );
}