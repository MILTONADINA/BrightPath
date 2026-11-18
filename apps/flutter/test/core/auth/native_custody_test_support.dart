// Shared fakes for the FR-022 / FR-023 / US-26.1 native custody tests
// (BP-NATIVE-PROVIDER-CUSTODY-001). Not a test file itself.
import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/secure_supabase_local_storage.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart'
    show AuthResponse, GoTrueClient, Session, User;

const custodyKey = 'sb-testref-auth-token';
const custodyUserId = 'user-26';

/// Platform secure storage stand-in whose every entry can be inspected.
class InspectableSecureStorage extends Fake implements FlutterSecureStorage {
  final Map<String, String> entries = {};

  @override
  Future<String?> read({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async => entries[key];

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
    if (value == null) {
      entries.remove(key);
    } else {
      entries[key] = value;
    }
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
    entries.remove(key);
  }

  @override
  Future<bool> containsKey({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async => entries.containsKey(key);
}

Session custodySession(String access, String refresh) => Session(
  accessToken: access,
  refreshToken: refresh,
  tokenType: 'bearer',
  providerToken: 'pt-$access',
  user: const User(
    id: custodyUserId,
    appMetadata: {},
    userMetadata: {},
    aud: 'authenticated',
    createdAt: '2026-01-01T00:00:00Z',
  ),
);

/// Provider SDK stand-in. Like supabase_flutter it persists every session
/// change through the adapter and recovers from it on restart.
class FakeProviderSdk extends Fake implements GoTrueClient {
  FakeProviderSdk(this.adapter);
  final SecureSupabaseLocalStorage adapter;
  final List<String> issuedAccess = [];
  final List<String> issuedRefresh = [];
  int _rotation = 0;

  @override
  Session? currentSession;

  Future<Session> signIn() => _issue('login');

  @override
  Future<AuthResponse> refreshSession([String? refreshToken]) async =>
      AuthResponse(session: await _issue('refresh-${++_rotation}'));

  /// App restart: memory is gone; the SDK's setInitialSession reads the adapter.
  Future<void> restart() async {
    currentSession = null;
    await adapter.initialize();
    final persisted = await adapter.accessToken();
    currentSession = persisted == null
        ? null
        : Session.fromJson(json.decode(persisted) as Map<String, dynamic>);
  }

  Future<Session> _issue(String tag) async {
    final session = custodySession('at-$tag-REUSABLE', 'rt-$tag');
    issuedAccess.add(session.accessToken);
    issuedRefresh.add(session.refreshToken!);
    currentSession = session;
    await adapter.persistSession(jsonEncode(session.toJson()));
    return session;
  }
}

/// Supabase token endpoint stand-in for the background isolate's raw refresh.
class FakeTokenEndpoint implements HttpClientAdapter {
  final List<String> issuedAccess = [];
  final List<Object?> requests = [];
  int _rotation = 0;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options.data);
    final n = ++_rotation;
    final access = 'at-background-$n-REUSABLE';
    issuedAccess.add(access);
    return ResponseBody.fromString(
      jsonEncode({
        'access_token': access,
        'refresh_token': 'rt-background-$n',
        'token_type': 'bearer',
        'expires_in': 3600,
      }),
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

NativeSessionAuthority foregroundAuthority(
  FlutterSecureStorage storage,
  FakeProviderSdk sdk, {
  NativeCustodyActivation activation =
      NativeCustodyActivation.enabledForTesting,
}) => NativeSessionAuthority(
  storage,
  persistSessionKey: custodyKey,
  activation: activation,
  authClient: () => sdk,
);

/// A WorkManager isolate: no SDK, fresh memory, same platform storage.
NativeSessionAuthority backgroundAuthority(
  FlutterSecureStorage storage,
  FakeTokenEndpoint endpoint, {
  NativeCustodyActivation activation =
      NativeCustodyActivation.enabledForTesting,
}) => NativeSessionAuthority(
  storage,
  persistSessionKey: custodyKey,
  activation: activation,
  authClient: () => null,
  refresher: NativeSessionRefresh(
    storage,
    persistSessionKey: custodyKey,
    authClient: () => null,
    transport: Dio()..httpClientAdapter = endpoint,
  ),
);

/// Runs [body] while capturing debugPrint and print output.
Future<T> withCapturedLogs<T>(List<String> sink, Future<T> Function() body) {
  final previous = debugPrint;
  debugPrint = (String? message, {int? wrapWidth}) => sink.add(message ?? '');
  return runZoned(
    body,
    zoneSpecification: ZoneSpecification(
      print: (self, parent, zone, line) => sink.add(line),
    ),
  ).whenComplete(() => debugPrint = previous);
}

/// Every text value in every Drift table, one row per line.
Future<String> dumpDrift(AppDatabase db) async {
  final buffer = StringBuffer();
  final tables = await db
      .customSelect("SELECT name FROM sqlite_master WHERE type = 'table'")
      .get();
  for (final table in tables) {
    final name = table.read<String>('name');
    final rows = await db.customSelect('SELECT * FROM "$name"').get();
    for (final row in rows) {
      buffer.writeln(row.data.values.join('|'));
    }
  }
  return buffer.toString();
}

/// Everything persisted in SharedPreferences, as text.
Future<String> dumpPreferences() async {
  final prefs = await SharedPreferences.getInstance();
  await prefs.reload();
  return prefs.getKeys().map((k) => '$k=${prefs.get(k)}').join('\n');
}

/// FR-022 + FR-023 inspection after one journey step: no reusable access
/// token anywhere at rest, the refresh credential only in the one adapter
/// entry, and nothing in preferences, logs or Drift.
Future<void> expectSingleRefreshOnlyCustody({
  required String step,
  required InspectableSecureStorage storage,
  required List<String> logs,
  required AppDatabase db,
  required Iterable<String> issuedAccess,
  required Iterable<String> issuedRefresh,
}) async {
  for (final key in retiredCredentialKeys) {
    expect(storage.entries.containsKey(key), isFalse, reason: '$step: $key');
  }
  final elsewhere = {...storage.entries}..remove(custodyKey);
  final persisted = storage.entries[custodyKey];
  final prefs = await dumpPreferences();
  final drift = await dumpDrift(db);
  final logText = logs.join('\n');
  for (final access in issuedAccess) {
    final where = '$step: access token';
    expect(persisted ?? '', isNot(contains(access)), reason: '$where adapter');
    expect(elsewhere.values.join(), isNot(contains(access)), reason: where);
    expect(prefs, isNot(contains(access)), reason: '$where preferences');
    expect(drift, isNot(contains(access)), reason: '$where Drift');
    expect(logText, isNot(contains(access)), reason: '$where logs');
  }
  for (final refresh in issuedRefresh) {
    final where = '$step: refresh token duplicate';
    expect(elsewhere.values.join(), isNot(contains(refresh)), reason: where);
    expect(prefs, isNot(contains(refresh)), reason: '$where preferences');
    expect(drift, isNot(contains(refresh)), reason: '$where Drift');
    expect(logText, isNot(contains(refresh)), reason: '$where logs');
  }
  if (persisted != null) {
    expect(carriesReusableAccessToken(persisted), isFalse, reason: step);
  }
}
