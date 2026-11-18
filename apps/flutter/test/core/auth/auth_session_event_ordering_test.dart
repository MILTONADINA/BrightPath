import 'dart:async';

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Session, User;

import '../../helpers/fake_secure_storage.dart';

class _DelayedDeleteStorage extends FakeSecureStorage {
  final deleteStarted = Completer<void>();
  final allowDelete = Completer<void>();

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
    if (key == nativeSessionPersistKey() && !deleteStarted.isCompleted) {
      deleteStarted.complete();
      await allowDelete.future;
    }
    await super.delete(
      key: key,
      iOptions: iOptions,
      aOptions: aOptions,
      lOptions: lOptions,
      webOptions: webOptions,
      mOptions: mOptions,
      wOptions: wOptions,
    );
  }
}

class _AuthEventHarness extends AuthNotifier {
  _AuthEventHarness(this.storage, {this.failUserId});

  final FakeSecureStorage storage;
  final String? failUserId;
  final hydratedUsers = <String>[];

  @override
  FlutterSecureStorage get secureStorage => storage;

  @override
  AuthState build() => AuthState(
        status: AuthStatus.authenticated,
        user: _session('user-a').user,
        tenantId: 'tenant-a',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
        roles: const ['teacher'],
      );

  @override
  Future<void> hydrateSession(Session session) async {
    hydratedUsers.add(session.user.id);
    if (session.user.id == failUserId) throw StateError('hydrate failed');
    state = AuthState(
      status: AuthStatus.authenticated,
      user: session.user,
      tenantId: 'tenant-${session.user.id}',
      // tenantClockProvider fails closed for a signed-in tenant with no zone
      tenantTimezone: 'Africa/Nairobi',
      roles: const ['teacher'],
    );
  }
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
        createdAt: '2026-08-10T00:00:00Z',
      ),
    );

ProviderContainer _containerFor(_AuthEventHarness notifier) {
  final database = AppDatabase(NativeDatabase.memory());
  addTearDown(database.close);
  return ProviderContainer(
    overrides: [
      authProvider.overrideWith(() => notifier),
      appDatabaseProvider.overrideWithValue(database),
    ],
  )..read(authProvider);
}

void main() {
  test('late initialSession(null) cannot undo a newer successful login',
      () async {
    final storage = _DelayedDeleteStorage()
      ..seed(nativeSessionPersistKey(), '{"refresh_token":"old-refresh"}')
      ..seed(syncUserIdKey, 'user-a');
    final notifier = _AuthEventHarness(storage);
    final container = _containerFor(notifier);
    addTearDown(container.dispose);

    final staleNull = notifier.handleAuthSessionEventForTesting(null);
    await storage.deleteStarted.future;
    final newerLogin =
        notifier.handleAuthSessionEventForTesting(_session('user-b'));

    storage.allowDelete.complete();
    await Future.wait([staleNull, newerLogin]);

    expect(notifier.hydratedUsers, ['user-b']);
    expect(container.read(authProvider).status, AuthStatus.authenticated);
    expect(container.read(authProvider).user?.id, 'user-b');
  });

  test('one failed auth event does not poison later session events', () async {
    final notifier = _AuthEventHarness(
      FakeSecureStorage(),
      failUserId: 'user-a',
    );
    final container = _containerFor(notifier);
    addTearDown(container.dispose);

    await expectLater(
      notifier.handleAuthSessionEventForTesting(_session('user-a')),
      throwsA(isA<StateError>()),
    );
    await notifier.handleAuthSessionEventForTesting(_session('user-b'));

    expect(notifier.hydratedUsers, ['user-a', 'user-b']);
    expect(container.read(authProvider).user?.id, 'user-b');
  });
}
