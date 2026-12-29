import 'dart:async';
import 'dart:convert';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_identity_fetcher.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/capabilities/capability_admission.dart';
import 'package:brightpath/core/capabilities/capability_destination_rules.dart';
import 'package:brightpath/core/capabilities/capability_projection.dart';
import 'package:brightpath/core/capabilities/capability_projection_source.dart';
import 'package:brightpath/core/capabilities/capability_providers.dart';
import 'package:brightpath/core/capabilities/capability_unavailable_screen.dart';
import 'package:brightpath/core/router/app_router.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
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

class _ComplianceGuardApi extends ApiClient {
  _ComplianceGuardApi(this.code) : super(storage: FakeSecureStorage());

  final String code;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async =>
      throw DioException(
        requestOptions: RequestOptions(path: path),
        response: Response<dynamic>(
          requestOptions: RequestOptions(path: path),
          statusCode: 403,
          data: {'code': code},
        ),
        type: DioExceptionType.badResponse,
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

class _UnwritableStorage extends FakeSecureStorage {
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
      throw StateError('keystore unavailable');
}

class _BuildPathAuth extends AuthNotifier {
  final initialized = Completer<AuthState>();

  @override
  Session? get currentSession => null;

  @override
  Future<void> initializeAuth() {
    // Reading state here deliberately proves AuthNotifier.build has returned
    // its initial value before initialization starts.
    final next = state.copyWith(status: AuthStatus.unauthenticated);
    state = next;
    initialized.complete(next);
    return Future<void>.value();
  }
}

class _ColdStartBuildAuth extends AuthNotifier {
  final Session session;
  final initialized = Completer<AuthState>();

  _ColdStartBuildAuth(this.session);

  @override
  Session? get currentSession => session;

  @override
  Future<void> initializeAuth() {
    final next = AuthState(
      status: AuthStatus.authenticated,
      user: session.user,
      roles: const ['teacher'],
      tenantId: 'tenant-1',
      // tenantClockProvider fails closed for a signed-in tenant with no zone
      tenantTimezone: 'Africa/Nairobi',
    );
    state = next;
    initialized.complete(next);
    return Future<void>.value();
  }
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

const _attendanceOperation = 'TEST-ATTENDANCE-VIEW';

/// A test binding: production rules bind no operation to /attendance, so under
/// them every identity is refused and a refusal would prove nothing.
const _attendanceRule = CapabilityRouteRule(
  routePrefix: '/attendance',
  operationId: _attendanceOperation,
);

class _FixedAuth extends AuthNotifier {
  _FixedAuth(this.fixed);
  final AuthState fixed;

  @override
  AuthState build() => fixed;
}

/// Grants attendance to whoever has a principal: the most permissive answer a
/// school profile could give, so only the identity can refuse.
class _GrantingSource implements CapabilityProjectionSource {
  int asked = 0;

  @override
  Future<CapabilityProjection> load(CapabilityPrincipal principal) async {
    asked++;
    return CapabilityProjection.fetched(
      releaseState: CapabilityReleaseState.admitted,
      reasonCode: 'admitted',
      admittedOperationIds: const [_attendanceOperation],
      complete: true,
      principal: principal,
      fetchedAtMs: 1000,
    );
  }
}

ProviderContainer _admissionContainer(AuthState auth, _GrantingSource source) =>
    ProviderContainer(
      overrides: [
        authProvider.overrideWith(() => _FixedAuth(auth)),
        nativeCapabilityRulesProvider.overrideWithValue([_attendanceRule]),
        capabilityProjectionSourceProvider.overrideWithValue(source),
        capabilityClockProvider.overrideWithValue(() => 1000),
      ],
    );

/// Opens /attendance in the running router for [auth] and expects the refusal
/// screen, with no grant ever requested.
Future<void> _expectAttendanceRefused(
  WidgetTester tester,
  AuthState auth,
) async {
  final source = _GrantingSource();
  final container = _admissionContainer(auth, source);
  final router = container.read(routerProvider)..go('/attendance');
  await tester.pumpWidget(
    UncontrolledProviderScope(
      container: container,
      child: MaterialApp.router(
        routerConfig: router,
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
      ),
    ),
  );
  await tester.pumpAndSettle();

  expect(
    router.routeInformationProvider.value.uri.path,
    capabilityUnavailableRoute,
  );
  expect(find.byType(CapabilityUnavailableScreen), findsOneWidget);
  expect(source.asked, 0);

  await tester.pumpWidget(const SizedBox.shrink());
  router.dispose();
  container.dispose();
}

void main() {
  test(
      'control: the same binding and grant admit attendance for a signed-in '
      'school member', () async {
    final source = _GrantingSource();
    final container = _admissionContainer(
      AuthState(
        status: AuthStatus.authenticated,
        user: _session('user-1').user,
        tenantId: 'tenant-1',
      ),
      source,
    );
    addTearDown(container.dispose);

    final projection =
        await container.read(capabilityProjectionProvider.future);

    expect(source.asked, 1);
    expect(
      capabilityRedirect(
        Uri.parse('/attendance'),
        projection,
        capabilityContextOf(
          container.read(capabilityPrincipalProvider),
          container.read(capabilityClockProvider),
          container.read(capabilityMaxAgeProvider),
        ),
        rules: container.read(nativeCapabilityRulesProvider),
      ),
      isNull,
    );
  });

  test('notifier defers initialization until its initial state is installed',
      () async {
    final notifier = _BuildPathAuth();
    final container = ProviderContainer(
      overrides: [authProvider.overrideWith(() => notifier)],
    );
    addTearDown(container.dispose);

    expect(container.read(authProvider).status, AuthStatus.unknown);
    final initialized = await notifier.initialized.future.timeout(
      const Duration(seconds: 1),
    );

    expect(initialized.status, AuthStatus.unauthenticated);
    expect(container.read(authProvider), initialized);
  });

  test('cold-start session preserves the attendance destination', () async {
    final notifier = _ColdStartBuildAuth(_session('user-1'));
    final container = ProviderContainer(
      overrides: [authProvider.overrideWith(() => notifier)],
    );
    addTearDown(container.dispose);

    var location = '/attendance';
    void applyRedirect(AuthState auth) {
      final redirect = redirectForAuthState(auth, location);
      if (redirect != null) location = redirect;
    }

    final initial = container.read(authProvider);
    expect(initial.status, AuthStatus.unknown);
    expect(initial.user?.id, 'user-1');
    applyRedirect(initial);

    final hydrated = await notifier.initialized.future.timeout(
      const Duration(seconds: 1),
    );
    applyRedirect(hydrated);

    // Without the session user in the initial state this sequence becomes
    // /attendance -> /login -> /home and the classroom destination is lost.
    expect(location, '/attendance');
  });

  test('within-window identity admits an offline cold start to attendance',
      () async {
    final storage = FakeSecureStorage();
    final now = DateTime(2026, 7, 26, 12);
    final online = AuthIdentityFetcher(
      (path) async => path == '/auth/roles'
          ? {
              'roles': ['teacher'],
            }
          : path == '/users/me/profile'
              ? {'id': 'user-1', 'tenant_id': 'tenant-1'}
              : {'timezone': 'Africa/Nairobi'},
      storage: storage,
      userId: 'user-1',
      now: () => now,
    );
    expect((await online.fetch()).roles, ['teacher']);
    final persisted = jsonDecode(
      storage.rawRead('auth_identity_user-1')!,
    ) as Map<String, dynamic>;
    expect(persisted['saved_at'], now.toUtc().toIso8601String());

    final offline = AuthIdentityFetcher(
      (path) async => throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      ),
      storage: storage,
      userId: 'user-1',
      now: () => now.add(const Duration(days: 6)),
    );
    final identity = await offline.fetch();
    final auth = AuthState(
      status: AuthStatus.authenticated,
      roles: identity.roles,
      tenantId: identity.tenantId,
      // tenantClockProvider fails closed for a signed-in tenant with no zone
      tenantTimezone: 'Africa/Nairobi',
    );

    expect(identity.tenantId, 'tenant-1');
    expect(identity.roles, ['teacher']);
    // Before persistence/fallback, roles=[] redirected this request to /home.
    expect(redirectForAuthState(auth, '/attendance'), isNull);
  });

  testWidgets('over-age identity is empty and cannot admit attendance offline',
      (tester) async {
    final storage = FakeSecureStorage();
    final now = DateTime.utc(2026, 7, 26, 12);
    storage.seed(
      'auth_identity_user-1',
      jsonEncode({
        'roles': ['teacher'],
        'tenant_id': 'tenant-1',
        'saved_at': now.subtract(const Duration(days: 8)).toIso8601String(),
      }),
    );
    final identity = await AuthIdentityFetcher(
      (path) async => throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      ),
      storage: storage,
      userId: 'user-1',
      now: () => now,
    ).fetch();

    expect(identity.roles, isEmpty);
    expect(identity.tenantId, isNull);
    await _expectAttendanceRefused(
      tester,
      AuthState(
        status: AuthStatus.authenticated,
        user: _session('user-1').user,
        roles: identity.roles,
        tenantId: identity.tenantId,
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
      ),
    );
  });

  test('future-dated identity beyond clock-skew tolerance is rejected',
      () async {
    final storage = FakeSecureStorage();
    final now = DateTime.utc(2026, 7, 26, 12);
    storage.seed(
      'auth_identity_user-1',
      jsonEncode({
        'roles': ['teacher'],
        'tenant_id': 'tenant-1',
        'saved_at': now.add(const Duration(hours: 1)).toIso8601String(),
      }),
    );
    final identity = await AuthIdentityFetcher(
      (path) async => throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      ),
      storage: storage,
      userId: 'user-1',
      now: () => now,
    ).fetch();

    expect(identity.roles, isEmpty);
    expect(identity.tenantId, isNull);
  });

  test('small future clock skew remains within the accepted window', () async {
    final storage = FakeSecureStorage();
    final now = DateTime.utc(2026, 7, 26, 12);
    storage.seed(
      'auth_identity_user-1',
      jsonEncode({
        'roles': ['teacher'],
        'tenant_id': 'tenant-1',
        'tenant_timezone': 'Africa/Nairobi',
        'saved_at': now.add(const Duration(minutes: 2)).toIso8601String(),
      }),
    );
    final identity = await AuthIdentityFetcher(
      (path) async => throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      ),
      storage: storage,
      userId: 'user-1',
      now: () => now,
    ).fetch();

    expect(identity.roles, ['teacher']);
    expect(identity.tenantId, 'tenant-1');
  });

  test('pre-upgrade identity without saved_at is rejected', () async {
    final storage = FakeSecureStorage();
    storage.seed(
      'auth_identity_user-1',
      jsonEncode({
        'roles': ['teacher'],
        'tenant_id': 'tenant-1',
      }),
    );
    final identity = await AuthIdentityFetcher(
      (path) async => throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      ),
      storage: storage,
      userId: 'user-1',
    ).fetch();

    expect(identity.roles, isEmpty);
    expect(identity.tenantId, isNull);
  });

  test('identity with an unparseable saved_at is rejected', () async {
    final storage = FakeSecureStorage();
    storage.seed(
      'auth_identity_user-1',
      jsonEncode({
        'roles': ['teacher'],
        'tenant_id': 'tenant-1',
        'saved_at': 'not-a-timestamp',
      }),
    );
    final identity = await AuthIdentityFetcher(
      (path) async => throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      ),
      storage: storage,
      userId: 'user-1',
    ).fetch();

    expect(identity.roles, isEmpty);
    expect(identity.tenantId, isNull);
  });

  test('notifier hydrates persisted identity before publishing authenticated',
      () async {
    final storage = FakeSecureStorage();
    storage.seed(
      'auth_identity_user-1',
      jsonEncode({
        'roles': ['teacher'],
        'tenant_id': 'tenant-1',
        'tenant_timezone': 'Africa/Nairobi',
        'saved_at': DateTime.now().toUtc().toIso8601String(),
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

    // Before Supabase exposes a session, protected routes remain fail-closed.
    expect(
      redirectForAuthState(container.read(authProvider), '/attendance'),
      '/login',
    );
    await container
        .read(authProvider.notifier)
        .hydrateSession(_session('user-1'));

    final finalState = container.read(authProvider);
    expect(finalState.status, AuthStatus.authenticated);
    expect(finalState.roles, ['teacher']);
    expect(finalState.tenantId, 'tenant-1');
    expect(redirectForAuthState(finalState, '/attendance'), isNull);
    final hydratingState = emissions.firstWhere(
      (state) => state.status == AuthStatus.unknown && state.user != null,
    );
    // Once the current session is known, cached identity hydration must retain
    // the attendance deep link instead of bouncing it through /home.
    expect(redirectForAuthState(hydratingState, '/attendance'), isNull);
    // Publishing authenticated-with-empty-roles at any intermediate point
    // would make GoRouter irreversibly redirect the request to /home.
    expect(
      emissions
          .where((state) => state.status == AuthStatus.authenticated)
          .every((state) => state.roles.contains('teacher')),
      isTrue,
    );
  });

  test(
      'keystore failure reaches identity-unavailable instead of staying unknown',
      () async {
    final container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(_OfflineApi()),
        authProvider.overrideWith(() => _HydratingAuth(_UnwritableStorage())),
      ],
    );
    addTearDown(container.dispose);

    await container
        .read(authProvider.notifier)
        .hydrateSession(_session('user-1'));

    expect(container.read(authProvider).status, AuthStatus.identityUnavailable);
  });

  test('notifier publishes forced-password state instead of authenticated',
      () async {
    final storage = FakeSecureStorage();
    final container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(
          _ComplianceGuardApi('FORCE_PASSWORD_CHANGE'),
        ),
        authProvider.overrideWith(() => _HydratingAuth(storage)),
      ],
    );
    addTearDown(container.dispose);

    await container
        .read(authProvider.notifier)
        .hydrateSession(_session('user-1'));

    final state = container.read(authProvider);
    expect(state.status, AuthStatus.passwordChangeRequired);
    expect(state.roles, isEmpty);
    expect(redirectForAuthState(state, '/home'), isNotNull);
  });

  test('token cleanup removes the current user identity namespace', () async {
    final storage = FakeSecureStorage()
      ..seed(nativeSessionPersistKey(), '{"refresh_token":"refresh-token"}')
      ..seed(syncUserIdKey, 'user-1')
      ..seed('auth_identity_user-1', 'current-user')
      ..seed('auth_identity_user-2', 'different-user');
    final container = ProviderContainer(
      overrides: [
        authProvider.overrideWith(() => _HydratingAuth(storage)),
      ],
    );
    addTearDown(container.dispose);

    await container.read(authProvider.notifier).clearTokensForTesting();

    expect(storage.rawRead(nativeSessionPersistKey()), isNull);
    expect(storage.rawRead('access_token'), isNull);
    expect(storage.rawRead('refresh_token'), isNull);
    expect(storage.rawRead(syncUserIdKey), isNull);
    expect(storage.rawRead('auth_identity_user-1'), isNull);
    expect(storage.rawRead('auth_identity_user-2'), 'different-user');
  });

  group('redirect during identity hydration', () {
    testWidgets('last-known roles and tenant admit nothing while loading',
        (tester) async {
      await _expectAttendanceRefused(
        tester,
        AuthState(
          status: AuthStatus.unknown,
          user: _session('user-1').user,
          roles: const ['teacher'],
          tenantId: 'tenant-1',
        ),
      );
    });

    test('session without last-known roles retains its deep link', () {
      expect(
        redirectForAuthState(
          AuthState(
            status: AuthStatus.unknown,
            user: _session('user-1').user,
          ),
          '/attendance',
        ),
        isNull,
      );
    });

    test('unknown state without a session still requires login', () {
      expect(
        redirectForAuthState(const AuthState(), '/attendance'),
        '/login',
      );
    });

    test('session with last-known roles still leaves the login route', () {
      expect(
        redirectForAuthState(
          AuthState(
            status: AuthStatus.unknown,
            user: _session('user-1').user,
            roles: const ['teacher'],
          ),
          '/login',
        ),
        '/home',
      );
    });
  });
}
