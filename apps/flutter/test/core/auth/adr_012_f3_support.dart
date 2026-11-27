// Support for the ADR-012 F3 cross-isolate tests. Not a test file itself.
import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:isolate';
import 'dart:math' show Random;
import 'dart:ui' show IsolateNameServer;

import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/native_session_isolate_mutex.dart';
import 'package:brightpath/core/auth/native_session_lock.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart'
    show AuthFlowType, GoTrueClient;

/// The REAL pinned gotrue client (2.27.3), pointed at the loopback provider,
/// holding [refresh] in memory as a foreground SDK session would. Its own
/// auto-refresh is off so only the authority drives it.
Future<GoTrueClient> foregroundSdk(int providerPort, String refresh) async {
  final sdk = GoTrueClient(
    url: 'http://127.0.0.1:$providerPort/auth/v1',
    headers: const {'apikey': 'test-publishable'},
    autoRefreshToken: false,
    flowType: AuthFlowType.implicit,
  );
  await sdk.setInitialSession(
    jsonEncode({
      'access_token': 'at-sdk-REUSABLE',
      'refresh_token': refresh,
      'token_type': 'bearer',
      'expires_in': 3600,
      'user': f3User,
    }),
  );
  return sdk;
}

const f3Key = 'sb-f3ref-auth-token';

const f3User = {
  'id': 'teacher-1',
  'aud': 'authenticated',
  'app_metadata': <String, Object?>{},
  'user_metadata': <String, Object?>{},
  'created_at': '2026-01-01T00:00:00Z',
};

String seededEntry(String refresh, String generation) => jsonEncode({
      'access_token': refreshOnlyAccessPlaceholder,
      'refresh_token': refresh,
      'expires_at': 0,
      'expires_in': 0,
      'token_type': 'bearer',
      'user': f3User,
      'bp_generation': generation,
    });

/// Platform secure storage stand-in shared by every isolate of the process:
/// one JSON file, as the Keychain/Keystore entry is one OS item.
///
/// Like a Keychain item operation, each write is atomic (a private temporary
/// file renamed over the store, so a concurrent reader in another isolate or
/// process sees the old or the new map, never a truncated file) and deleting
/// an absent key touches nothing. Every engine runs the single-custody
/// migration (absent-key deletes) OUTSIDE the refresh lock at the go barrier;
/// an in-place truncate-and-rewrite there let one engine read an empty file
/// and turn the refresh into `unavailable` depending on isolate scheduling.
class FileSecureStorage extends Fake implements FlutterSecureStorage {
  FileSecureStorage(this.path);

  final String path;
  static final _tempSuffix = Random.secure();

  Map<String, dynamic> _load() {
    final file = File(path);
    if (!file.existsSync()) return {};
    return (jsonDecode(file.readAsStringSync()) as Map).cast();
  }

  void _save(Map<String, dynamic> m) {
    final temp = File(
      '$path.$pid.${_tempSuffix.nextInt(1 << 32).toRadixString(16)}.tmp',
    )..writeAsStringSync(jsonEncode(m), flush: true);
    temp.renameSync(path);
  }

  @override
  Future<String?> read({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async =>
      _load()[key] as String?;

  @override
  Future<void> write({
    required String key,
    required String? value,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    final m = _load();
    value == null ? m.remove(key) : m[key] = value;
    _save(m);
  }

  @override
  Future<void> delete({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    final m = _load();
    if (!m.containsKey(key)) return;
    _save(m..remove(key));
  }
}

/// Supabase token endpoint stand-in with refresh-token reuse interval 0: a
/// refresh token is single-use, and presenting a spent one revokes the
/// whole family (what signs a teacher out when two engines race).
class ReuseDetectingProvider {
  ReuseDetectingProvider._(this._server, String seed) : _current = {seed};

  static Future<ReuseDetectingProvider> start({
    required String seedRefresh,
    Duration delay = const Duration(milliseconds: 400),
  }) async {
    final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    final p = ReuseDetectingProvider._(server, seedRefresh);
    server.listen((r) => p._handle(r, delay));
    return p;
  }

  final HttpServer _server;
  final Set<String> _current;
  final Set<String> _spent = {};
  final Completer<void> firstRequest = Completer<void>();
  int requests = 0;
  int rotations = 0;
  int reuseRevocations = 0;

  int get port => _server.port;

  Future<void> _handle(HttpRequest request, Duration delay) async {
    requests++;
    if (!firstRequest.isCompleted) firstRequest.complete();
    final body = jsonDecode(await utf8.decodeStream(request)) as Map;
    final presented = body['refresh_token'] as String?;
    late final int status;
    late final Map<String, Object?> reply;
    if (presented != null && _current.remove(presented)) {
      _spent.add(presented);
      final n = ++rotations;
      _current.add('rt-$n');
      status = 200;
      reply = {
        'access_token': 'at-$n-REUSABLE',
        'refresh_token': 'rt-$n',
        'token_type': 'bearer',
        'expires_in': 3600,
        'user': f3User,
      };
    } else if (_spent.contains(presented)) {
      reuseRevocations++;
      _current.clear();
      status = 400;
      reply = {'code': 'refresh_token_already_used'};
    } else {
      status = 400;
      reply = {'code': 'refresh_token_not_found'};
    }
    await Future<void>.delayed(delay);
    request.response
      ..statusCode = status
      ..headers.contentType = ContentType.json
      ..write(jsonEncode(reply));
    await request.response.close();
  }

  Future<void> close() => _server.close(force: true);
}

/// How long a waiting engine's mutex attempt waits for its grant while the
/// holder finishes its refresh (one provider round trip behind a 400 ms
/// fake delay). Waiting is event-driven (the grant arrives on release); this
/// bound only decides when a waiter gives up as `unavailable`, so it is far
/// above the holder's section even on a loaded host, and two attempts stay
/// inside the 30 s [refreshInIsolatesTogether] bound. Tests about silent or
/// dead coordinators pass their own short timeout.
const f3WaiterAttempt = Duration(seconds: 10);

/// A background engine's authority: no SDK, its own memory, the shared
/// storage file, the named mutex and the lock file; HTTP to the loopback.
NativeSessionAuthority backgroundAuthority({
  required String storagePath,
  required String lockPath,
  required String mutexName,
  required int providerPort,
  Duration attemptTimeout = f3WaiterAttempt,
  Duration reclaimSilence = NativeSessionIsolateMutex.leaseTimeout,
  GoTrueClient? sdk,
}) {
  final storage = FileSecureStorage(storagePath);
  final transport = Dio()
    ..interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          options.path =
              'http://127.0.0.1:$providerPort/auth/v1/token?grant_type=refresh_token';
          handler.next(options);
        },
      ),
    );
  return NativeSessionAuthority(
    storage,
    persistSessionKey: f3Key,
    activation: NativeCustodyActivation.enabledForTesting,
    authClient: () => sdk,
    lock: NativeSessionLock(
      mutex: NativeSessionIsolateMutex(
        name: mutexName,
        attemptTimeout: attemptTimeout,
        attempts: 2,
        reclaimSilence: reclaimSilence,
      ),
      lockPath: lockPath,
    ),
    refresher: NativeSessionRefresh(
      storage,
      persistSessionKey: f3Key,
      authClient: () => sdk,
      transport: transport,
    ),
  );
}

/// Spawns [count] isolates, releases them together and returns each one's
/// refresh result ('unavailable' / 'null' for the typed outcomes).
Future<List<String>> refreshInIsolatesTogether({
  required int count,
  required String storagePath,
  required String lockPath,
  required String mutexName,
  required int providerPort,
}) async {
  final events = ReceivePort();
  final starts = <SendPort>[];
  final results = <String>[];
  final done = Completer<void>();
  events.listen((m) {
    if (m is SendPort) {
      starts.add(m);
      if (starts.length == count) {
        for (final s in starts) {
          s.send('go');
        }
      }
    } else {
      results.add(m as String);
      if (results.length == count) done.complete();
    }
  });
  for (var i = 0; i < count; i++) {
    await Isolate.spawn(
      _engine,
      [events.sendPort, storagePath, lockPath, mutexName, providerPort],
    );
  }
  await done.future.timeout(const Duration(seconds: 30));
  events.close();
  return results;
}

Future<void> _engine(List<Object> args) async {
  final out = args[0] as SendPort;
  final authority = backgroundAuthority(
    storagePath: args[1] as String,
    lockPath: args[2] as String,
    mutexName: args[3] as String,
    providerPort: args[4] as int,
  );
  final go = ReceivePort();
  out.send(go.sendPort);
  await go.first;
  try {
    out.send(await authority.refresh() ?? 'null');
  } on SessionRefreshUnavailable {
    out.send('unavailable');
  }
}

/// Registers a port under [args][0] and exits without deregistering.
void registerAndExit(List<Object> args) {
  final port = RawReceivePort();
  IsolateNameServer.registerPortWithName(port.sendPort, args[0] as String);
  Isolate.exit(args[1] as SendPort, 'exited');
}
