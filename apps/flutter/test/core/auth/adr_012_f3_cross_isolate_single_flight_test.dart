// ADR-012 F3 (INV-SEC-025, INV-SEC-077 FR-022): single flight across isolates.
//
// Real code under test: NativeSessionAuthority, NativeSessionRefresh (raw
// background path), NativeSessionLock, NativeSessionIsolateMutex and the one
// NativeSessionEntryWriter, running in REAL separate isolates (Isolate.spawn)
// that share nothing but the process. Faked only: the provider HTTP boundary
// (a loopback HttpServer with refresh-token reuse interval 0) and the platform
// secure-storage channel (one JSON file every isolate opens, like the shared
// Keychain/Keystore entry).
import 'dart:convert';
import 'dart:io';
import 'dart:isolate';
import 'dart:ui' show IsolateNameServer;

import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/native_session_bootstrap.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_key_hardware.dart';
import 'package:brightpath/core/auth/native_session_generation.dart';
import 'package:brightpath/core/auth/native_session_isolate_mutex.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:flutter_test/flutter_test.dart';

import 'adr_012_f3_support.dart';

void main() {
  late Directory dir;
  late ReuseDetectingProvider provider;
  late String storagePath;
  late String lockPath;
  late String mutexName;
  var seq = 0;

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('bp-f3-');
    storagePath = '${dir.path}/keychain.json';
    lockPath = '${dir.path}/native_session.lock';
    mutexName = 'bp.test.f3.$pid.${seq++}';
    provider = await ReuseDetectingProvider.start(seedRefresh: 'rt-0');
    await File(storagePath).writeAsString(
      jsonEncode({f3Key: seededEntry('rt-0', 'gen-A')}),
    );
  });

  tearDown(() async {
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
        attemptTimeout: attempt ?? f3WaiterAttempt,
      );

  Map<String, dynamic> stored() =>
      (jsonDecode(File(storagePath).readAsStringSync()) as Map)
          .cast<String, dynamic>();

  test(
    'F3 INV-SEC-025 two isolates refresh together: one rotation, no reuse '
    'revocation, the waiter re-reads under the lock and adopts the hand-off, '
    'and the generation is kept',
    () async {
      final results = await refreshInIsolatesTogether(
        count: 2,
        storagePath: storagePath,
        lockPath: lockPath,
        mutexName: mutexName,
        providerPort: provider.port,
      );
      expect(provider.rotations, 1, reason: 'one rotation per stored token');
      expect(provider.reuseRevocations, 0);
      expect(results.toSet(), {'at-1-REUSABLE'});
      final entry = stored()[f3Key] as String;
      expect(persistedRefreshToken(entry), 'rt-1');
      expect(sessionGeneration(entry), 'gen-A');
      expect(carriesReusableAccessToken(entry), isFalse);
    },
  );

  test(
    'F3 INV-SEC-025 a background refresh during foreground startup, before the '
    'foreground registered any port: the background engine owns the mutex, '
    'the foreground waits on it and makes no second rotation',
    () async {
      expect(IsolateNameServer.lookupPortByName(mutexName), isNull);
      final background = refreshInIsolatesTogether(
        count: 1,
        storagePath: storagePath,
        lockPath: lockPath,
        mutexName: mutexName,
        providerPort: provider.port,
      );
      // Foreground starts while the background engine is mid-refresh.
      await provider.firstRequest.future;
      expect(IsolateNameServer.lookupPortByName(mutexName), isNotNull);
      final foreground = await localAuthority().refresh();
      final bg = await background;
      expect(provider.rotations, 1);
      expect(provider.reuseRevocations, 0);
      expect(foreground, bg.single);
      expect(persistedRefreshToken(stored()[f3Key] as String), 'rt-1');
      expect(sessionGeneration(stored()[f3Key] as String), 'gen-A');
    },
  );

  test(
    'F3 INV-SEC-025 a registered but unresponsive port: no provider call, no '
    'takeover, the entry is kept and the outcome is SessionRefreshUnavailable',
    () async {
      final silent = ReceivePort();
      addTearDown(silent.close);
      expect(
        IsolateNameServer.registerPortWithName(silent.sendPort, mutexName),
        isTrue,
      );
      await expectLater(
        localAuthority(attempt: const Duration(milliseconds: 150)).refresh(),
        throwsA(isA<SessionRefreshUnavailable>()),
      );
      expect(provider.requests, 0);
      expect(stored()[f3Key], seededEntry('rt-0', 'gen-A'));
      expect(IsolateNameServer.lookupPortByName(mutexName), silent.sendPort);
    },
  );

  test(
    'F3 INV-SEC-025 a dead port (its isolate exited without deregistering): '
    'no provider call, no sign-out; refresh resumes once the name is retired',
    () async {
      final exited = ReceivePort();
      await Isolate.spawn(registerAndExit, [mutexName, exited.sendPort]);
      await exited.first;
      exited.close();
      expect(IsolateNameServer.lookupPortByName(mutexName), isNotNull);
      final authority = localAuthority(
        attempt: const Duration(milliseconds: 150),
      );
      await expectLater(
        authority.refresh(),
        throwsA(isA<SessionRefreshUnavailable>()),
      );
      expect(provider.requests, 0);
      expect(stored()[f3Key], seededEntry('rt-0', 'gen-A'));
      // The engine-shutdown retire path (wiring in background_sync is a
      // separate slice) or a new process clears the stale name.
      IsolateNameServer.removePortNameMapping(mutexName);
      expect(await authority.refresh(), 'at-1-REUSABLE');
      expect(provider.rotations, 1);
      expect(provider.reuseRevocations, 0);
    },
  );

  test(
    'F3 INV-SEC-025 foreground SDK path: after a background engine rotated '
    'the entry, the SDK-backed authority presents the stored token under the '
    'lock, not the spent one in SDK memory',
    () async {
      await refreshInIsolatesTogether(
        count: 1,
        storagePath: storagePath,
        lockPath: lockPath,
        mutexName: mutexName,
        providerPort: provider.port,
      );
      expect(persistedRefreshToken(stored()[f3Key] as String), 'rt-1');
      // The foreground SDK still holds the pre-rotation token rt-0 in memory.
      final sdk = await foregroundSdk(provider.port, 'rt-0');
      final foreground = backgroundAuthority(
        storagePath: storagePath,
        lockPath: lockPath,
        mutexName: mutexName,
        providerPort: provider.port,
        sdk: sdk,
      );
      expect(await foreground.refresh(), 'at-2-REUSABLE');
      expect(provider.rotations, 2);
      expect(provider.reuseRevocations, 0);
      final entry = stored()[f3Key] as String;
      expect(persistedRefreshToken(entry), 'rt-2');
      expect(sessionGeneration(entry), 'gen-A');
      expect(carriesReusableAccessToken(entry), isFalse);
    },
  );

  test(
    'ADR-012 4.3/4.4 F3 foreground bootstrap refuses SDK restore and '
    'authority refresh uses the rotated entry without reuse',
    () async {
      await refreshInIsolatesTogether(
        count: 1,
        storagePath: storagePath,
        lockPath: lockPath,
        mutexName: mutexName,
        providerPort: provider.port,
      );
      final sdk = await foregroundSdk(provider.port, 'rt-0');
      addTearDown(sdk.dispose);
      final foreground = backgroundAuthority(
        storagePath: storagePath,
        lockPath: lockPath,
        mutexName: mutexName,
        providerPort: provider.port,
        sdk: sdk,
      );
      final options = nativeAuthClientOptions(
        activation: NativeCustodyActivation.enabledForTesting,
        keyHardware: NativeKeyHardwareLevel.trustedEnvironment,
        secureAdapter: foreground.localStorage(),
      );
      expect(options.autoRefreshToken, isFalse);
      expect(await options.localStorage!.hasAccessToken(), isFalse);
      expect(await options.localStorage!.accessToken(), isNull);
      expect(await foreground.refresh(), 'at-2-REUSABLE');
      expect(provider.reuseRevocations, 0);
      expect(provider.rotations, 2);
    },
  );
}
