// Credited client proofs for BP-NATIVE-PROVIDER-CUSTODY-001 (feature 26).
// FR-023 and US-26.1 are titled NOT_PROVEN: their real guarantee is an
// inspection of PLATFORM storage on a real device against an at-rest
// representation that is still a pending threat-model/ADR decision. These host
// tests inspect an in-memory stand-in only and earn no credit.
import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/auth/auth_token_store.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/secure_supabase_local_storage.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'native_custody_test_support.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late InspectableSecureStorage storage;
  late SecureSupabaseLocalStorage adapter;
  late FakeProviderSdk sdk;

  setUp(() {
    SharedPreferences.setMockInitialValues({});
    storage = InspectableSecureStorage();
    adapter = SecureSupabaseLocalStorage(
      persistSessionKey: custodyKey,
      secureStorage: storage,
    );
    sdk = FakeProviderSdk(adapter);
  });

  test(
    'BP-NATIVE-PROVIDER-CUSTODY-001 FR-022: after login and refresh exactly one adapter entry holds the session and no preference holds a token',
    () async {
      await adapter.initialize();
      final session = await sdk.signIn();
      final authority = foregroundAuthority(storage, sdk);
      NativeSessionAuthority.installForTesting(storage, authority);
      await storeAuthTokens(storage, session);
      await authority.accessTokenForTransport();
      await authority.refresh();

      expect(storage.entries.keys.toSet(), {custodyKey, syncUserIdKey});
      final prefs = await SharedPreferences.getInstance();
      for (final key in prefs.getKeys()) {
        expect(key.toLowerCase(), isNot(contains('token')), reason: key);
      }
      await authority.clear();
      await clearAuthTokens(storage);
      expect(storage.entries, isEmpty);
    },
  );

  test(
    'BP-NATIVE-PROVIDER-CUSTODY-001 transport: the credential is attached only to the configured NestJS origin and never to a storage host',
    () async {
      final session = await sdk.signIn();
      final authority = foregroundAuthority(storage, sdk);
      final seen = <RequestOptions>[];
      final dio = Dio(BaseOptions(baseUrl: 'https://api.example.test/api/v1'))
        ..httpClientAdapter = _Capture(seen);
      dio.interceptors.add(AuthInterceptor(storage, dio, authority: authority));
      await dio.get<dynamic>('/me');
      await dio.get<dynamic>('https://files.example.test/put');
      expect(seen.first.headers['Authorization'], 'Bearer ${session.accessToken}');
      expect(seen.last.headers.containsKey('Authorization'), isFalse);
    },
  );

  test(
    'BP-NATIVE-PROVIDER-CUSTODY-001 FR-023 NOT_PROVEN: host stand-in only, real platform-storage inspection and the at-rest ADR are pending',
    () async {
      await adapter.initialize();
      final session = await sdk.signIn();
      await storeAuthTokens(storage, session);
      final stored = storage.entries[custodyKey];
      expect(stored, isNotNull);
      expect(carriesReusableAccessToken(stored!), isFalse);
    },
  );

  test(
    'BP-NATIVE-PROVIDER-CUSTODY-001 US-26.1 NOT_PROVEN: no device-storage inspection exists for the approved representation yet',
    () async {
      await adapter.initialize();
      await sdk.signIn();
      expect(carriesReusableAccessToken(storage.entries[custodyKey]!), isFalse);
    },
  );
}

class _Capture implements HttpClientAdapter {
  _Capture(this.seen);
  final List<RequestOptions> seen;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<List<int>>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    seen.add(options);
    return ResponseBody.fromString(
      '{}',
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}
