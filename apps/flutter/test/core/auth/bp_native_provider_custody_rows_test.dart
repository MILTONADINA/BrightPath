// Credited client proofs for BP-NATIVE-PROVIDER-CUSTODY-001 (feature 26).
// FR-023 and US-26.1 are titled NOT_PROVEN: their real guarantee is an
// inspection of PLATFORM storage on a real device against an at-rest
// representation that is still a pending threat-model/ADR decision. These host
// tests inspect an in-memory stand-in only and earn no credit.
import 'dart:convert';

import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/auth_token_store.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_key_hardware.dart';
import 'package:brightpath/core/auth/native_session_bootstrap.dart';
import 'package:brightpath/core/auth/native_session_sdk_bridge.dart';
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
    'NOT_PROVEN: BP-NATIVE-PROVIDER-CUSTODY-001 FR-023 pending native at-rest threat-model/ADR decision; this build fails closed: no approved profile, SDK memory-only, no credential release or refresh',
    () async {
      await adapter.initialize();
      final session = await sdk.signIn();
      await storeAuthTokens(storage, session);
      final stored = storage.entries[custodyKey];
      expect(stored, isNotNull);
      expect(carriesReusableAccessToken(stored!), isFalse);

      // Current, undecided state: the production default activation is off.
      expect(approvedNativeCustodyProfiles, isEmpty);
      expect(NativeCustodyActivation.current.releaseEligible, isFalse);
      expect(NativeCustodyActivation.current.enabled, isFalse);
      expect(
        nativeSessionPersistence(
            NativeCustodyActivation.current,
            keyHardware: NativeKeyHardwareLevel.trustedEnvironment,
          ),
        NativeSessionPersistence.memoryOnly,
      );
      // An authority built with the production default releases nothing.
      final production = productionDefaultAuthority(storage, sdk);
      expect(production.activationEnabled, isFalse);
      expect(await production.accessTokenForTransport(), isNull);
      await expectLater(
        production.refresh(),
        throwsA(isA<SessionRefreshUnavailable>()),
      );
    },
  );

  test(
    'NOT_PROVEN: BP-NATIVE-PROVIDER-CUSTODY-001 US-26.1 pending native at-rest threat-model/ADR decision and device-storage inspection; production default refuses sign-in and persists nothing',
    () async {
      await adapter.initialize();
      await sdk.signIn();
      expect(carriesReusableAccessToken(storage.entries[custodyKey]!), isFalse);

      final empty = InspectableSecureStorage();
      final production = productionDefaultAuthority(empty, sdk);
      expect(
        production.sdkBridge.beginSignIn,
        throwsA(isA<NativeSignInUnavailable>()),
      );
      final gated = production.localStorage();
      await gated.initialize();
      await gated.persistSession(
        jsonEncode(custodySession('at-us261-REUSABLE', 'rt-us261').toJson()),
      );
      expect(empty.entries, isEmpty, reason: 'nothing reaches the keystore');
      expect(await production.accessTokenForTransport(), isNull);
    },
  );
}

/// An authority with NO activation override: it uses
/// [NativeCustodyActivation.current], the value this build ships with.
NativeSessionAuthority productionDefaultAuthority(
  InspectableSecureStorage storage,
  FakeProviderSdk sdk,
) => NativeSessionAuthority(
  storage,
  persistSessionKey: custodyKey,
  authClient: () => sdk,
);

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
