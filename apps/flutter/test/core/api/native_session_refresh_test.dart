import 'dart:convert';
import 'dart:typed_data';

import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/supabase_build_config.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/sync_dio_failure_helper.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart'
    show
        GoTrueClient,
        AuthResponse,
        Session,
        User,
        AuthRetryableFetchException,
        AuthApiException;

import '../../helpers/fake_secure_storage.dart';
import '../offline/sync_service_test_helpers.dart';

class _Adapter implements HttpClientAdapter {
  _Adapter(this.respond);
  final Future<ResponseBody> Function(RequestOptions) respond;
  int calls = 0;
  RequestOptions? request;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) {
    calls++;
    request = options;
    return respond(options);
  }
}

ResponseBody _json(int status, Object body) => ResponseBody.fromString(
      jsonEncode(body),
      status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );

class _Auth extends Fake implements GoTrueClient {
  _Auth(this.respond);
  final Future<AuthResponse> Function() respond;
  @override
  Session? currentSession;
  int calls = 0;

  @override
  Future<AuthResponse> refreshSession([String? refreshToken]) {
    calls++;
    return respond();
  }
}

class _LockedStorage extends FakeSecureStorage {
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
  }) async =>
      throw StateError('key unavailable');
}

Session _session(String owner, String token) => Session(
      accessToken: token,
      refreshToken: 'new-refresh',
      tokenType: 'bearer',
      user: User(
        id: owner,
        appMetadata: const {},
        userMetadata: const {},
        aud: 'authenticated',
        createdAt: '2026-01-01T00:00:00Z',
      ),
    );

String _adapterValue(String refresh) => jsonEncode({
      'access_token': refreshOnlyAccessPlaceholder,
      'refresh_token': refresh,
      'expires_at': 0,
    });

FakeSecureStorage _storage() => FakeSecureStorage()
  ..seed(nativeSessionPersistKey(), _adapterValue('old-refresh'))
  ..seed(syncUserIdKey, 'owner')
  ..seed(syncTenantIdKey, 'school');

Dio _api(
  FakeSecureStorage storage,
  NativeSessionRefresh refresh,
  _Adapter adapter, {
  GoTrueClient? Function()? authClient,
}) {
  final dio = Dio(BaseOptions(baseUrl: 'https://api.example.test'))
    ..httpClientAdapter = adapter;
  dio.interceptors.add(
    AuthInterceptor(
      storage,
      dio,
      authority: NativeSessionAuthority(
        storage,
        refresher: refresh,
        activation: NativeCustodyActivation.enabledForTesting,
        authClient: authClient ?? () => null,
      ),
    ),
  );
  return dio;
}

void _preserved(FakeSecureStorage storage) {
  expect(
    storage.rawRead(nativeSessionPersistKey()),
    _adapterValue('old-refresh'),
  );
  expect(storage.rawRead(legacyAccessTokenKey), isNull);
  expect(storage.rawRead(legacyRefreshTokenKey), isNull);
  expect(storage.rawRead(syncUserIdKey), 'owner');
  expect(storage.rawRead(syncTenantIdKey), 'school');
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('an unavailable refresh pauses queued intent without charging retries',
      () async {
    final storage = _storage();
    final provider =
        _Adapter((_) async => _json(503, {'code': 'unexpected_failure'}));
    final refresh = NativeSessionRefresh(
      storage,
      authClient: () => null,
      transport: Dio()..httpClientAdapter = provider,
    );
    final backend = _Adapter((_) async => _json(401, {}));
    final queue = await makeQueue([makeOp(id: 'op-1'), makeOp(id: 'op-2')]);
    final operation = queue.all.first;
    expect(await queue.claim(operation.id), isTrue);
    DioException? failure;
    try {
      await _api(storage, refresh, backend).get<void>('/students');
    } on DioException catch (error) {
      failure = error;
    }
    expect(failure, isNotNull);
    expect(failure!.error, isA<SessionRefreshUnavailable>());
    expect(await handleSyncDioFailure(queue, operation, failure), isTrue);
    expect(queue.pendingCount, 2);
    expect(queue.failedCount, 0);
    expect(queue.all.map((op) => op.retries), everyElement(0));
    expect(queue.all.map((op) => op.id), containsAll(['op-1', 'op-2']));
    _preserved(storage);
  });

  for (final status in [429, 500, 503, 400]) {
    test('raw refresh HTTP $status is unavailable, not sign-out', () async {
      final storage = _storage();
      final provider =
          _Adapter((_) async => _json(status, {'code': 'unexpected_failure'}));
      final transport = Dio()..httpClientAdapter = provider;
      final refresh = NativeSessionRefresh(
        storage,
        authClient: () => null,
        transport: transport,
      );
      final backend =
          _Adapter((_) async => _json(401, {'message': 'Unauthorized'}));
      await expectLater(
        _api(storage, refresh, backend).get<void>('/students'),
        throwsA(
          isA<DioException>().having(
            (e) => e.error,
            'refresh outcome',
            isA<SessionRefreshUnavailable>(),
          ),
        ),
      );
      _preserved(storage);
      expect(backend.calls, 1);
      expect(provider.calls, greaterThanOrEqualTo(1));
    });
  }

  test(
      'connection loss preserves identity without retrying the business request',
      () async {
    final storage = _storage();
    final provider = _Adapter(
      (options) async => throw DioException(
        requestOptions: options,
        type: DioExceptionType.connectionError,
      ),
    );
    final refresh = NativeSessionRefresh(
      storage,
      authClient: () => null,
      transport: Dio()..httpClientAdapter = provider,
    );
    final backend = _Adapter((_) async => _json(401, {}));
    await expectLater(
      _api(storage, refresh, backend).get<void>('/students'),
      throwsA(isA<DioException>()),
    );
    _preserved(storage);
    expect(backend.calls, 1);
  });

  for (final body in [
    null,
    <String, dynamic>{},
    {'access_token': 'new'},
    {'access_token': 42, 'refresh_token': 'new'},
  ]) {
    test('malformed success $body does not publish credentials', () async {
      final storage = _storage();
      final transport = Dio()
        ..httpClientAdapter = _Adapter((_) async => _json(200, body ?? ''));
      await expectLater(
        NativeSessionRefresh(
          storage,
          authClient: () => null,
          transport: transport,
        ).refresh(),
        throwsA(isA<SessionRefreshUnavailable>()),
      );
      _preserved(storage);
    });
  }

  test('explicit missing-session response still clears unusable credentials',
      () async {
    final storage = _storage();
    final provider =
        _Adapter((_) async => _json(400, {'error_code': 'session_not_found'}));
    final refresh = NativeSessionRefresh(
      storage,
      authClient: () => null,
      transport: Dio()..httpClientAdapter = provider,
    );
    final backend = _Adapter((_) async => _json(401, {}));
    await expectLater(
      _api(storage, refresh, backend).get<void>('/students'),
      throwsA(isA<DioException>()),
    );
    expect(storage.rawRead(nativeSessionPersistKey()), isNull);
    expect(storage.rawRead(legacyAccessTokenKey), isNull);
    expect(storage.rawRead(legacyRefreshTokenKey), isNull);
    expect(storage.rawRead(syncUserIdKey), isNull);
    expect(backend.calls, 1);
  });

  test('SDK failure does not fall back to raw HTTP', () async {
    final storage = _storage();
    final auth = _Auth(() async => throw AuthRetryableFetchException());
    final provider =
        _Adapter((_) async => throw StateError('must not call raw refresh'));
    final refresh = NativeSessionRefresh(
      storage,
      authClient: () => auth,
      transport: Dio()..httpClientAdapter = provider,
    );
    final backend = _Adapter((_) async => _json(401, {}));
    await expectLater(
      _api(storage, refresh, backend, authClient: () => auth)
          .get<void>('/students'),
      throwsA(isA<DioException>()),
    );
    _preserved(storage);
    expect(auth.calls, greaterThanOrEqualTo(1));
    expect(provider.calls, 0);
  });

  for (final currentOwner in ['owner', 'other-owner']) {
    test('SDK accepted/discarded response follows current owner $currentOwner',
        () async {
      final storage = _storage();
      final returned = _session('owner', 'new-access');
      final auth = _Auth(() async => AuthResponse(session: returned))
        ..currentSession = _session(currentOwner, 'new-access');
      final refresh = NativeSessionRefresh(storage, authClient: () => auth);
      if (currentOwner == 'owner') {
        expect(await refresh.refresh(), 'new-access');
        // ADR-012 4.4: the rotated chain is persisted (refresh-only, verified
        // by read-back) inside the locked refresh, not left to the SDK's
        // unawaited persist; still no second key and no reusable token.
        final persisted = storage.rawRead(nativeSessionPersistKey());
        expect(persistedRefreshToken(persisted), 'new-refresh');
        expect(carriesReusableAccessToken(persisted), isFalse);
        expect(persisted, isNot(contains('new-access')));
        expect(storage.rawRead(legacyAccessTokenKey), isNull);
        expect(storage.rawRead(legacyRefreshTokenKey), isNull);
        expect(storage.rawRead(syncUserIdKey), 'owner');
        expect(storage.rawRead(syncTenantIdKey), 'school');
      } else {
        await expectLater(
          refresh.refresh(),
          throwsA(isA<SessionRefreshUnavailable>()),
        );
        _preserved(storage);
      }
    });
  }

  test('unknown SDK provider error is not a terminal instruction', () async {
    final storage = _storage();
    final auth = _Auth(
      () async => throw const AuthApiException(
        'provider failure',
        statusCode: '400',
        code: 'unexpected_failure',
      ),
    );
    await expectLater(
      NativeSessionRefresh(storage, authClient: () => auth).refresh(),
      throwsA(isA<SessionRefreshUnavailable>()),
    );
    _preserved(storage);
  });

  test('secure-write failure does not tell the interceptor to erase identity',
      () async {
    final storage = _LockedStorage()
      ..seed(nativeSessionPersistKey(), _adapterValue('old-refresh'))
      ..seed(syncUserIdKey, 'owner')
      ..seed(syncTenantIdKey, 'school');
    final provider = _Adapter(
      (_) async => _json(200, {
        'access_token': 'new-access',
        'refresh_token': 'new-refresh',
      }),
    );
    final refresh = NativeSessionRefresh(
      storage,
      authClient: () => null,
      transport: Dio()..httpClientAdapter = provider,
    );
    final backend = _Adapter((_) async => _json(401, {}));
    await expectLater(
      _api(storage, refresh, backend).get<void>('/students'),
      throwsA(
        isA<DioException>().having(
          (e) => e.error,
          'refresh outcome',
          isA<SessionRefreshUnavailable>(),
        ),
      ),
    );
    _preserved(storage);
    expect(backend.calls, 1);
  });

  test(
      'valid raw refresh uses canonical config and retries once with new credentials',
      () async {
    final storage = _storage();
    final provider = _Adapter(
      (_) async => _json(200, {
        'access_token': 'new-access',
        'refresh_token': 'new-refresh',
      }),
    );
    final refresh = NativeSessionRefresh(
      storage,
      authClient: () => null,
      transport: Dio()..httpClientAdapter = provider,
    );
    final backend = _Adapter(
      (options) async => options.headers['Authorization'] == 'Bearer new-access'
          ? _json(200, {'ready': true})
          : _json(401, {}),
    );
    final result = await _api(storage, refresh, backend)
        .get<Map<String, dynamic>>('/students');
    expect(result.data, {'ready': true});
    expect(backend.calls, 1);
    expect(provider.calls, 1);
    expect(
      provider.request!.uri.toString(),
      '$supabaseBuildUrl/auth/v1/token?grant_type=refresh_token',
    );
    expect(provider.request!.headers['apikey'], supabaseBuildPublishableKey);
    expect(
      persistedRefreshToken(storage.rawRead(nativeSessionPersistKey())),
      'new-refresh',
    );
    expect(storage.rawRead(nativeSessionPersistKey()), isNot(contains('new-access')));
    expect(storage.rawRead(legacyAccessTokenKey), isNull);
    expect(storage.rawRead(legacyRefreshTokenKey), isNull);
    expect(storage.rawRead(syncUserIdKey), 'owner');
  });
}
