// INV-VERIFY-024-CLASS: Enumerates every Dart file under lib and asserts none reads or writes a second access or refresh token store.
// FR-022 (BP-NATIVE-PROVIDER-CUSTODY-001): native credentials have one
// protected authority — one native session authority owns provider credential
// custody through one platform-backed secure adapter, exposes credentials only
// to the authenticated NestJS transport, and leaves no duplicate durable copy
// (no second token store, preference, log, Drift row or backup path).
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/auth/auth_token_store.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/secure_supabase_local_storage.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'native_custody_test_support.dart';

class _CapturingAdapter implements HttpClientAdapter {
  final List<RequestOptions> requests = [];

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    return ResponseBody.fromString(
      '{}',
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late InspectableSecureStorage storage;
  late SecureSupabaseLocalStorage adapter;
  late FakeProviderSdk sdk;
  late AppDatabase db;
  late List<String> logs;

  setUp(() {
    SharedPreferences.setMockInitialValues({});
    storage = InspectableSecureStorage();
    adapter = SecureSupabaseLocalStorage(
      persistSessionKey: custodyKey,
      secureStorage: storage,
    );
    sdk = FakeProviderSdk(adapter);
    db = AppDatabase(NativeDatabase.memory());
    logs = [];
  });

  tearDown(() => db.close());

  test('one authority per storage policy in an isolate', () {
    final a = NativeSessionAuthority.forStorage(storage);
    expect(NativeSessionAuthority.forStorage(storage), same(a));
    expect(
      NativeSessionAuthority.forStorage(InspectableSecureStorage()),
      isNot(same(a)),
    );
    expect(a.toString(), isNot(contains('at-')));
  });

  test(
    'login, refresh and background work leave no duplicate copies',
    () async {
      final endpoint = FakeTokenEndpoint();
      await withCapturedLogs(logs, () async {
        await adapter.initialize();
        final session = await sdk.signIn();
        final foreground = foregroundAuthority(storage, sdk);
        NativeSessionAuthority.installForTesting(storage, foreground);
        await storeAuthTokens(storage, session);
        expect(await foreground.accessTokenForTransport(), session.accessToken);
        await _inspect('login', storage, logs, db, sdk, endpoint);

        expect(await foreground.refresh(), sdk.currentSession!.accessToken);
        await _inspect('refresh', storage, logs, db, sdk, endpoint);

        final background = backgroundAuthority(storage, endpoint);
        expect(
          await background.accessTokenForTransport(),
          endpoint.issuedAccess.single,
        );
        await _inspect('background', storage, logs, db, sdk, endpoint);
      });
      // Only the adapter entry and the identifier-only sync fence remain.
      expect(storage.entries.keys.toSet(), {custodyKey, syncUserIdKey});
    },
  );

  test('one-time migration deletes the retired duplicate token keys', () async {
    final legacy = custodySession('at-legacy-REUSABLE', 'rt-legacy');
    storage.entries
      ..[legacyAccessTokenKey] = legacy.accessToken
      ..[legacyRefreshTokenKey] = legacy.refreshToken!
      ..[custodyKey] = jsonEncode(legacy.toJson());

    await adapter.initialize();

    expect(storage.entries.containsKey(legacyAccessTokenKey), isFalse);
    expect(storage.entries.containsKey(legacyRefreshTokenKey), isFalse);
    expect(storage.entries[custodyKey], isNot(contains('at-legacy-REUSABLE')));
    expect(persistedRefreshToken(storage.entries[custodyKey]), 'rt-legacy');
  });

  test(
    'background isolate migrates without the foreground bootstrap',
    () async {
      storage.entries
        ..[legacyAccessTokenKey] = 'at-old-REUSABLE'
        ..[legacyRefreshTokenKey] = 'rt-old'
        ..[custodyKey] = jsonEncode(
          custodySession('at-old-REUSABLE', 'rt-old').toJson(),
        );
      final endpoint = FakeTokenEndpoint();

      await backgroundAuthority(storage, endpoint).accessTokenForTransport();

      expect(storage.entries.keys.toList(), [custodyKey]);
      expect(storage.entries[custodyKey], isNot(contains('at-old-REUSABLE')));
      // The rotation used the adapter's refresh credential, not a second store.
      expect((endpoint.requests.single as Map)['refresh_token'], 'rt-old');
    },
  );

  test('clear removes the single adapter entry and the memory copy', () async {
    await sdk.signIn();
    final endpoint = FakeTokenEndpoint();
    final background = backgroundAuthority(storage, endpoint);
    await background.accessTokenForTransport();

    await background.clear();
    await clearAuthTokens(storage);

    expect(storage.entries, isEmpty);
    expect(await background.accessTokenForTransport(), isNull);
  });

  test('credentials reach only the configured NestJS origin', () async {
    final session = await sdk.signIn();
    final authority = foregroundAuthority(storage, sdk);
    final capture = _CapturingAdapter();
    final dio = Dio(BaseOptions(baseUrl: 'https://api.example.test/api/v1'))
      ..httpClientAdapter = capture;
    dio.interceptors.add(AuthInterceptor(storage, dio, authority: authority));

    await dio.get<dynamic>('/me');
    await dio.get<dynamic>('https://storage.example.test/object/upload');

    expect(
      capture.requests.first.headers['Authorization'],
      'Bearer ${session.accessToken}',
    );
    expect(capture.requests.last.headers.containsKey('Authorization'), isFalse);
  });

  test('no application file reads or writes a second token store', () {
    final owners = {
      'lib/core/auth/refresh_only_session.dart',
      'lib/core/auth/native_session_authority.dart',
    };
    final retiredKeyLiteral = RegExp(
      r"""key:\s*['"](access_token|refresh_token)['"]""",
    );
    final retiredKeyName = RegExp(r'legacy(Access|Refresh)TokenKey');
    final offenders = <String>[];
    final productionSources = Directory('lib').listSync(recursive: true);
    for (final entity in productionSources) {
      if (entity is! File || !entity.path.endsWith('.dart')) continue;
      final path = entity.path.replaceAll(r'\', '/');
      final source = entity.readAsStringSync();
      if (retiredKeyLiteral.hasMatch(source) ||
          (retiredKeyName.hasMatch(source) && !owners.contains(path)) ||
          (source.contains('SharedPreferences') &&
              RegExp(r'set\w+\([^)]*(access|refresh)_?[tT]oken')
                  .hasMatch(source))) {
        offenders.add(path);
      }
    }
    expect(offenders, isEmpty);
  });
}

Future<void> _inspect(
  String step,
  InspectableSecureStorage storage,
  List<String> logs,
  AppDatabase db,
  FakeProviderSdk sdk,
  FakeTokenEndpoint endpoint,
) => expectSingleRefreshOnlyCustody(
  step: step,
  storage: storage,
  logs: logs,
  db: db,
  issuedAccess: [...sdk.issuedAccess, ...endpoint.issuedAccess],
  // The current refresh credential legitimately lives in the adapter only;
  // every issued one must be absent from everything else.
  issuedRefresh: sdk.issuedRefresh,
);
