// F-1 (ADR-012 7.1, NATIVE-SESSION-AC-002): a provider `signedOut` event — the
// only null-session event that means the session ended — must reach the
// notifier's custody purge and signed-out UI, and an explicit sign-out must
// enter that UI even when the provider call fails (offline).
import 'dart:async';
import 'dart:io' show Directory, SocketException;

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/auth_sign_out.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/revocation_tombstone.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:dio/dio.dart';
import 'package:drift/drift.dart' show Value;
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;

import '../../helpers/async_wait.dart';
import '../../helpers/fake_secure_storage.dart';

const _tenant = 'tenant-1';

class _EmptyAsyncStorage extends GotrueAsyncStorage {
  const _EmptyAsyncStorage();

  @override
  Future<String?> getItem({required String key}) async => null;

  @override
  Future<void> removeItem({required String key}) async {}

  @override
  Future<void> setItem({required String key, required String value}) async {}
}

class _IdentityApi extends ApiClient {
  _IdentityApi() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    final data = switch (path) {
      '/auth/roles' => {
          'roles': ['teacher'],
        },
      '/users/me/profile' => {'id': 'user-1', 'tenant_id': _tenant},
      _ => {'timezone': 'Africa/Nairobi'},
    };
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      data: data as T,
    );
  }
}

/// Boots the PRODUCTION `_init` (so the real auth-state listener is installed)
/// instead of overriding it like the other cold-start harnesses.
class _BootAuth extends AuthNotifier {
  _BootAuth(this.storage);

  final FakeSecureStorage storage;
  final ready = Completer<void>();

  @override
  FlutterSecureStorage get secureStorage => storage;

  @override
  AuthState build() {
    Future<void>.microtask(() async {
      try {
        await initializeAuth();
      } finally {
        ready.complete();
      }
    });
    return const AuthState();
  }
}

class _SignedIn extends AuthNotifier {
  _SignedIn(this.storage);

  final FlutterSecureStorage storage;

  static const user = User(
    id: 'user-1',
    appMetadata: {},
    userMetadata: {},
    aud: 'authenticated',
    createdAt: '2026-11-20T00:00:00Z',
  );

  @override
  FlutterSecureStorage get secureStorage => storage;

  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        user: user,
        roles: ['teacher'],
        tenantId: _tenant,
      );

  @override
  Session? get currentSession =>
      Session(accessToken: 'access-user-1', tokenType: 'bearer', user: user);

  @override
  Future<void> providerSignOut() async =>
      throw const SocketException('Network is unreachable');
}

Session _session(String userId) => Session(
      accessToken: 'access-$userId',
      refreshToken: 'refresh-$userId',
      tokenType: 'bearer',
      user: User(
        id: userId,
        appMetadata: const {},
        userMetadata: const {},
        aud: 'authenticated',
        createdAt: '2026-11-20T00:00:00Z',
      ),
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    await Supabase.initialize(
      url: 'http://127.0.0.1:1',
      publishableKey: 'test-publishable-key',
      authOptions: const FlutterAuthClientOptions(
        localStorage: EmptyLocalStorage(),
        pkceAsyncStorage: _EmptyAsyncStorage(),
      ),
      debug: false,
    );
  });

  tearDownAll(() => Supabase.instance.dispose());

  test('an SDK signedOut event ends the session and purges custody', () async {
    final storage = FakeSecureStorage()
      ..seed(nativeSessionPersistKey(), '{"refresh_token":"rt-secret"}');
    final authority = NativeSessionAuthority(
      storage,
      persistSessionKey: nativeSessionPersistKey(),
      activation: NativeCustodyActivation.enabledForTesting,
      authClient: () => null,
    );
    NativeSessionAuthority.installForTesting(storage, authority);

    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    await db.studentsDao.upsertFromApi([
      const CachedStudentsCompanion(
        id: Value('s1'),
        data: Value('{"name":"A"}'),
        tenantId: Value(_tenant),
        locallyModified: Value(false),
      ),
    ]);

    final notifier = _BootAuth(storage);
    final container = ProviderContainer(
      overrides: [
        authProvider.overrideWith(() => notifier),
        apiClientProvider.overrideWithValue(_IdentityApi()),
        appDatabaseProvider.overrideWithValue(db),
      ],
    );
    addTearDown(container.dispose);
    container.read(authProvider);
    await notifier.ready.future;

    // Sign in through the notifier's real hydration path.
    await notifier.handleAuthSessionEventForTesting(_session('user-1'));
    expect(container.read(authProvider).status, AuthStatus.authenticated);
    expect(storage.rawRead(syncUserIdKey), 'user-1');

    // supabase_flutter emits signedOut with a null session; before the fix the
    // listener dropped it and the app stayed on the protected route.
    await Supabase.instance.client.auth.signOut();
    await waitForCondition(
      () => container.read(authProvider).status == AuthStatus.unauthenticated,
      reason: 'the SDK signedOut event to end the session',
    );

    final state = container.read(authProvider);
    expect(state.user, isNull, reason: 'roles/tenant authority must not survive');
    expect(state.tenantId, isNull);
    expect(state.roles, isEmpty);
    expect(storage.rawRead(nativeSessionPersistKey()), isNull);
    expect(storage.rawRead(syncUserIdKey), isNull);
    expect(storage.rawRead('auth_identity_user-1'), isNull);
    expect(
      await db.studentsDao.getAllForTenant(_tenant),
      isEmpty,
      reason: 'cached roster must not survive an ended session',
    );
  });

  test('an offline explicit sign-out still enters the signed-out UI', () async {
    FlutterSecureStorage.setMockInitialValues(<String, String>{});
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final queue = driftSyncQueue(db, legacyStorage: appSecureStorage);
    await queue.init();
    final dir = await Directory.systemTemp.createTemp('t2-events-');
    addTearDown(() => dir.delete(recursive: true));

    final container = ProviderContainer(
      overrides: [
        authProvider.overrideWith(() => _SignedIn(appSecureStorage)),
        appDatabaseProvider.overrideWithValue(db),
        syncQueueProvider.overrideWithValue(queue),
        revocationTombstoneStoreProvider
            .overrideWithValue(RevocationTombstoneStore(() async => dir)),
      ],
    );
    addTearDown(container.dispose);
    container.read(authProvider);

    await container.read(authProvider.notifier).signOut();

    final state = container.read(authProvider);
    expect(state.status, AuthStatus.unauthenticated);
    expect(state.user, isNull);
    expect(state.tenantId, isNull);
  });
}
