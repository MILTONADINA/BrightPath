// US-26.1 — Native provider credentials have one protected authority and no
// reusable access token at rest.
// Scenario BP-NATIVE-PROVIDER-CUSTODY-AC-001 (Test Coverage Map evidence).
//
// Scope: this is the host-side behaviour proof against inspectable fakes of
// platform secure storage, SharedPreferences, logs and an in-memory Drift
// database. Real-device platform-storage inspection is out of scope here and
// remains required evidence before the native release profile can be enabled.
import 'dart:typed_data';

import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/auth/auth_token_store.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/secure_supabase_local_storage.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'native_custody_test_support.dart';

/// NestJS stand-in: records the bearer each request carried.
class _NestBackend implements HttpClientAdapter {
  final List<String?> bearers = [];

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    bearers.add(options.headers['Authorization'] as String?);
    return ResponseBody.fromString(
      '{}',
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

Dio _nestTransport(
  InspectableSecureStorage storage,
  NativeSessionAuthority authority,
  _NestBackend backend,
) {
  final dio = Dio(BaseOptions(baseUrl: 'https://api.example.test/api/v1'))
    ..httpClientAdapter = backend;
  dio.interceptors.add(AuthInterceptor(storage, dio, authority: authority));
  return dio;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late InspectableSecureStorage storage;
  late SecureSupabaseLocalStorage adapter;
  late FakeProviderSdk sdk;
  late AppDatabase db;

  setUp(() {
    SharedPreferences.setMockInitialValues({});
    storage = InspectableSecureStorage();
    adapter = SecureSupabaseLocalStorage(
      persistSessionKey: custodyKey,
      secureStorage: storage,
    );
    sdk = FakeProviderSdk(adapter);
    db = AppDatabase(NativeDatabase.memory());
  });

  tearDown(() => db.close());

  test('BP-NATIVE-PROVIDER-CUSTODY-AC-001: sign in, refresh, restart and '
      'background work leave one authority and no reusable access token at '
      'rest', () async {
    final endpoint = FakeTokenEndpoint();
    final backend = _NestBackend();
    final logs = <String>[];
    Future<void> inspect(String step) => expectSingleRefreshOnlyCustody(
      step: step,
      storage: storage,
      logs: logs,
      db: db,
      issuedAccess: [...sdk.issuedAccess, ...endpoint.issuedAccess],
      issuedRefresh: const [],
    );

    await withCapturedLogs(logs, () async {
      // Given the refresh-only credential design; When the tester signs in…
      await adapter.initialize();
      final foreground = foregroundAuthority(storage, sdk);
      NativeSessionAuthority.installForTesting(storage, foreground);
      await storeAuthTokens(storage, await sdk.signIn());
      await _nestTransport(storage, foreground, backend).get<dynamic>('/me');
      expect(backend.bearers.last, 'Bearer ${sdk.issuedAccess.last}');
      await inspect('sign-in');

      // …refreshes…
      await foreground.refresh();
      await _nestTransport(storage, foreground, backend).get<dynamic>('/me');
      expect(backend.bearers.last, 'Bearer ${sdk.issuedAccess.last}');
      await inspect('refresh');

      // …restarts the app…
      await sdk.restart();
      final restarted = foregroundAuthority(storage, sdk);
      expect(await restarted.accessTokenForTransport(), isNull);
      await restarted.refresh();
      await _nestTransport(storage, restarted, backend).get<dynamic>('/me');
      expect(backend.bearers.last, 'Bearer ${sdk.issuedAccess.last}');
      await inspect('restart');

      // …and runs background work in a separate isolate without the SDK.
      final background = backgroundAuthority(storage, endpoint);
      await _nestTransport(storage, background, backend).get<dynamic>('/sync');
      expect(backend.bearers.last, 'Bearer ${endpoint.issuedAccess.single}');
      await inspect('background');
    });

    // And exactly one platform-backed authority entry holds the session.
    final credentialEntries = storage.entries.keys
        .where((k) => k != custodyKey && !k.startsWith('sync_'))
        .toList();
    expect(credentialEntries, isEmpty);
    expect(storage.entries.containsKey(custodyKey), isTrue);
  });

  test('BP-NATIVE-PROVIDER-CUSTODY-AC-001: native activation remains disabled '
      'until the at-rest representation is approved and proved', () async {
    // The production default for this build.
    expect(NativeCustodyActivation.current.releaseEligible, isFalse);
    expect(approvedNativeCustodyProfiles, isEmpty);

    await sdk.signIn();
    final backend = _NestBackend();
    final authority = foregroundAuthority(
      storage,
      sdk,
      activation: NativeCustodyActivation.disabled,
    );
    await _nestTransport(storage, authority, backend).get<dynamic>('/me');
    // No credential leaves the authority while activation is disabled.
    expect(backend.bearers.single, isNull);
  });
}
