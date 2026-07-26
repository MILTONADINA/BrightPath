import 'dart:convert';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_identity_fetcher.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/router/app_router.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;

import '../../helpers/fake_secure_storage.dart';

class _OfflineApi extends ApiClient {
  _OfflineApi() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async =>
      throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      );
}

class _HydratingAuth extends AuthNotifier {
  final FlutterSecureStorage storage;

  _HydratingAuth(this.storage);

  @override
  FlutterSecureStorage get secureStorage => storage;

  @override
  AuthState build() => const AuthState();
}

Session _session(String userId) => Session(
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      tokenType: 'bearer',
      user: User(
        id: userId,
        appMetadata: const {},
        userMetadata: const {},
        aud: 'authenticated',
        createdAt: '2026-07-26T00:00:00Z',
      ),
    );

void main() {
  test('persisted teacher identity admits an offline cold start to attendance',
      () async {
    final storage = FakeSecureStorage();
    final online = AuthIdentityFetcher(
      (path) async => path == '/auth/roles'
          ? {
              'roles': ['teacher'],
            }
          : {'tenant_id': 'tenant-1'},
      storage: storage,
      userId: 'user-1',
    );
    expect((await online.fetch()).roles, ['teacher']);

    final offline = AuthIdentityFetcher(
      (path) async => throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      ),
      storage: storage,
      userId: 'user-1',
    );
    final identity = await offline.fetch();
    final auth = AuthState(
      status: AuthStatus.authenticated,
      roles: identity.roles,
      tenantId: identity.tenantId,
    );

    expect(identity.tenantId, 'tenant-1');
    expect(identity.roles, ['teacher']);
    // Before persistence/fallback, roles=[] redirected this request to /home.
    expect(redirectForAuthState(auth, '/attendance'), isNull);
  });

  test('notifier hydrates persisted identity before publishing authenticated',
      () async {
    final storage = FakeSecureStorage();
    storage.seed(
      'auth_identity_user-1',
      jsonEncode({
        'roles': ['teacher'],
        'tenant_id': 'tenant-1',
      }),
    );
    final container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(_OfflineApi()),
        authProvider.overrideWith(() => _HydratingAuth(storage)),
      ],
    );
    addTearDown(container.dispose);

    final emissions = <AuthState>[];
    final subscription = container.listen(
      authProvider,
      (_, next) => emissions.add(next),
      fireImmediately: true,
    );
    addTearDown(subscription.close);

    // GoRouter must retain the platform deep link while secure identity loads.
    expect(
      redirectForAuthState(container.read(authProvider), '/attendance'),
      isNull,
    );
    await container
        .read(authProvider.notifier)
        .hydrateSession(_session('user-1'));

    final finalState = container.read(authProvider);
    expect(finalState.status, AuthStatus.authenticated);
    expect(finalState.roles, ['teacher']);
    expect(finalState.tenantId, 'tenant-1');
    expect(redirectForAuthState(finalState, '/attendance'), isNull);
    // Publishing authenticated-with-empty-roles at any intermediate point
    // would make GoRouter irreversibly redirect the request to /home.
    expect(
      emissions
          .where((state) => state.status == AuthStatus.authenticated)
          .every((state) => state.roles.contains('teacher')),
      isTrue,
    );
  });
}
