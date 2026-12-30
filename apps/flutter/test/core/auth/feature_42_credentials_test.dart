// INV-VERIFY-024-CLASS: Enumerates every Dart file under lib and asserts none calls Supabase business APIs outside the one native authority.
// Feature 42 (web and native credentials, sessions and step-up): the native
// client side of every row. Network and platform boundaries are faked; the
// real authority, interceptor, Drift and policy code runs.
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/auth_actions.dart';
import 'package:brightpath/core/auth/auth_identity_fallback.dart';
import 'package:brightpath/core/auth/auth_offline_wipe.dart';
import 'package:brightpath/core/auth/auth_token_store.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/secure_supabase_local_storage.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/security/transport_trust.dart';
import 'package:brightpath/core/view_state/outcome_from_code.dart';
import 'package:brightpath/features/security_trust/biometric_unlock_policy.dart';
import 'package:dio/dio.dart';
import 'package:drift/drift.dart' show Value;
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart'
    show AuthResponse, AuthRetryableFetchException;

import '../../helpers/fake_secure_storage.dart';
import 'native_custody_test_support.dart';
import '../../helpers/isolated_sync_queue.dart';

class _Capture implements HttpClientAdapter {
  _Capture({this.status = 200, this.body = const {}});
  final int status;
  final Object body;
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
      jsonEncode(body),
      status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

class _Refreshing extends AuthInterceptor {
  _Refreshing(super.storage, super.dio);
  @override
  Future<String?> refreshAccessToken() async => 'fresh-token';
}

class _FailingSdk extends FakeProviderSdk {
  _FailingSdk(super.adapter);
  int refreshCalls = 0;
  @override
  Future<AuthResponse> refreshSession([String? refreshToken]) async {
    refreshCalls++;
    throw AuthRetryableFetchException();
  }
}

const _api = 'https://api.example.test/api/v1';

Future<FakeSecureStorage> _revoke(String message) async {
  final storage = FakeSecureStorage()
    ..seed(
      nativeSessionPersistKey(),
      '{"access_token":"p","refresh_token":"r"}',
    )
    ..seed(syncUserIdKey, 'teacher-1')
    ..seed(syncTenantIdKey, 'tenant-1');
  final dio = Dio(BaseOptions(baseUrl: _api))
    ..httpClientAdapter = _Capture(
      status: 401,
      body: {
        'success': false,
        'error': {'code': 'UNAUTHORIZED', 'message': message},
      },
    );
  dio.interceptors.add(_Refreshing(storage, dio));
  await expectLater(
    dio.get<dynamic>('/students'),
    throwsA(isA<DioException>()),
  );
  return storage;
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

  test(
    'BP-BLUEPRINT-0112-001 FR-001: native credentials reach only the NestJS origin and a disabled authority releases none',
    () async {
      final session = await sdk.signIn();
      final capture = _Capture();
      final dio = Dio(BaseOptions(baseUrl: _api))..httpClientAdapter = capture;
      dio.interceptors.add(
        AuthInterceptor(
          storage,
          dio,
          authority: foregroundAuthority(storage, sdk),
        ),
      );
      await dio.get<dynamic>('/me');
      await dio.get<dynamic>('https://idp.example.test/authorize');
      expect(
        capture.requests.first.headers['Authorization'],
        'Bearer ${session.accessToken}',
      );
      expect(
        capture.requests.last.headers.containsKey('Authorization'),
        isFalse,
      );
      final disabled = foregroundAuthority(
        storage,
        sdk,
        activation: NativeCustodyActivation.disabled,
      );
      expect(await disabled.accessTokenForTransport(), isNull);
    },
  );

  test(
    'BP-BLUEPRINT-0112-001 FR-002: provider Auth stays in the one native authority and no client calls Supabase business APIs',
    () {
      expect(approvedNativeCustodyProfiles, isEmpty);
      expect(NativeCustodyActivation.current.releaseEligible, isFalse);
      final direct = RegExp(
        r'Supabase\.instance\.client\s*\.(from|rpc|functions|storage|channel)\b',
      );
      final productionSources = Directory('lib').listSync(recursive: true);
      final offenders = [
        for (final e in productionSources)
          if (e is File &&
              e.path.endsWith('.dart') &&
              direct.hasMatch(e.readAsStringSync()))
            e.path,
      ];
      expect(offenders, isEmpty);
    },
  );

  test(
    'BP-BLUEPRINT-0122-001 FR-003: an explicit revocation or lockout response clears the native credential before any scope is trusted',
    () async {
      for (final message in [
        'Account is not active. Please contact your administrator.',
        'This session has been signed out. Please sign in again.',
      ]) {
        final cleared = await _revoke(message);
        expect(
          cleared.rawRead(nativeSessionPersistKey()),
          isNull,
          reason: message,
        );
        expect(cleared.rawRead(syncUserIdKey), isNull, reason: message);
        expect(cleared.rawRead(syncTenantIdKey), isNull, reason: message);
      }
      final outage =
          await _revoke('Unable to verify account. Please try again later.');
      expect(outage.rawRead(nativeSessionPersistKey()), isNotNull);
    },
  );

  test(
    'BP-BLUEPRINT-0122-001 FR-004: a registered 503 for a disabled operation keeps the credential and maps to the disabled outcome',
    () async {
      await sdk.signIn();
      final capture = _Capture(
        status: 503,
        body: {
          'error': {'code': 'RELEASE.AUTHORITY.UNAVAILABLE'},
        },
      );
      final dio = Dio(BaseOptions(baseUrl: _api))..httpClientAdapter = capture;
      dio.interceptors.add(
        AuthInterceptor(
          storage,
          dio,
          authority: foregroundAuthority(storage, sdk),
        ),
      );
      await expectLater(
        dio.get<dynamic>('/students'),
        throwsA(isA<DioException>()),
      );
      expect(capture.requests, hasLength(1));
      expect(storage.entries.containsKey(custodyKey), isTrue);
      expect(
        outcomeFromCode('RELEASE.AUTHORITY.UNAVAILABLE'),
        UiOutcome.disabled,
      );
    },
  );

  test(
    'BP-BLUEPRINT-0127-001 FR-005: the native custody non-conformance stays explicit: disabled, unapproved and not release eligible',
    () {
      expect(approvedNativeCustodyProfiles, isEmpty);
      final d =
          NativeCustodyActivation.evaluate(profileValue: '', debugBuild: false);
      expect(d.decision, NativeCustodyDecision.disabledPendingAdr);
      expect(d.enabled, isFalse);
      expect(d.releaseEligible, isFalse);
      expect(
        NativeCustodyActivation.evaluate(
          profileValue: 'guess',
          debugBuild: false,
        ).decision,
        NativeCustodyDecision.disabledUnapprovedProfile,
      );
    },
  );

  test(
    'BP-SESSION-CREATE-001 FR-006: a native session binds the live user, holds one adapter entry and stale cached authority is not restored',
    () async {
      await adapter.initialize();
      final session = await sdk.signIn();
      await storeAuthTokens(storage, session);
      expect(storage.entries.keys.toSet(), {custodyKey, syncUserIdKey});
      expect(storage.entries[syncUserIdKey], custodyUserId);
      final offline = DioException(
        requestOptions: RequestOptions(path: '/users/me/profile'),
        type: DioExceptionType.connectionError,
      );
      expect(
        mayRestoreCachedIdentity(offline, liveAuthorityObserved: true),
        isFalse,
      );
      expect(
        mayRestoreCachedIdentity(offline, liveAuthorityObserved: false),
        isTrue,
      );
    },
  );

  test(
    'BP-SESSION-CREATE-001 FR-007: a seeded provider-token canary never appears in storage, preferences, Drift or logs',
    () async {
      await withCapturedLogs(logs, () async {
        await adapter.initialize();
        final session = await sdk.signIn();
        await storeAuthTokens(storage, session);
        await expectSingleRefreshOnlyCustody(
          step: 'login',
          storage: storage,
          logs: logs,
          db: db,
          issuedAccess: sdk.issuedAccess,
          issuedRefresh: sdk.issuedRefresh,
        );
        await foregroundAuthority(storage, sdk).refresh();
        await expectSingleRefreshOnlyCustody(
          step: 'refresh',
          storage: storage,
          logs: logs,
          db: db,
          issuedAccess: sdk.issuedAccess,
          issuedRefresh: sdk.issuedRefresh,
        );
      });
    },
  );

  test(
    'BP-SESSION-CREATE-001 FR-008: native requests carry only a Bearer credential, never a cookie, CSRF proof or Origin',
    () async {
      final session = await sdk.signIn();
      final capture = _Capture();
      final dio = Dio(BaseOptions(baseUrl: _api))..httpClientAdapter = capture;
      dio.interceptors.add(
        AuthInterceptor(
          storage,
          dio,
          authority: foregroundAuthority(storage, sdk),
        ),
      );
      await dio.post<dynamic>('/attendance', data: {'a': 1});
      final headers = capture.requests.single.headers.map(
        (k, v) => MapEntry(k.toLowerCase(), '$v'),
      );
      expect(headers['authorization'], 'Bearer ${session.accessToken}');
      for (final forbidden in ['cookie', 'x-bp-csrf', 'origin']) {
        expect(headers.containsKey(forbidden), isFalse, reason: forbidden);
      }
    },
  );

  test(
    'BP-SESSION-ELEVATE-001 FR-009: the native client caches no elevation claim and sends no elevation proof',
    () async {
      final session = await sdk.signIn();
      final capture = _Capture();
      final dio = Dio(BaseOptions(baseUrl: _api))..httpClientAdapter = capture;
      dio.interceptors.add(
        AuthInterceptor(
          storage,
          dio,
          authority: foregroundAuthority(storage, sdk),
        ),
      );
      await dio.post<dynamic>('/roles/grant', data: {'x': 1});
      expect(session.accessToken, isNotEmpty);
      final names =
          capture.requests.single.headers.keys.map((k) => k.toLowerCase());
      expect(
        names.where((n) => n.contains('elevat') || n.contains('totp')),
        isEmpty,
      );
      final claim = RegExp(r'elevat(ed|ion)|stepUp', caseSensitive: false);
      for (final dir in ['lib/core/auth', 'lib/core/api']) {
        for (final e in Directory(dir).listSync(recursive: true)) {
          if (e is File && e.path.endsWith('.dart')) {
            expect(
              claim.hasMatch(e.readAsStringSync()),
              isFalse,
              reason: e.path,
            );
          }
        }
      }
    },
  );

  test(
    'BP-SESSION-ELEVATE-001 FR-010: local biometric success never unlocks a session or grants server authority and password stays offered',
    () {
      expect(activeBiometricUnlockPolicy.allowsBiometricPrompt, isFalse);
      for (final raw in BiometricResult.values) {
        final d = decideBiometricUnderPolicy(raw);
        expect(d.unlocksLocalSession, isFalse, reason: '$raw');
        expect(d.grantsServerAuthority, isFalse, reason: '$raw');
        expect(d.offerPassword, isTrue, reason: '$raw');
      }
    },
  );

  test(
    'BP-SESSION-LIST-001 FR-011: the native authority and its facts expose no raw access or refresh credential',
    () async {
      await adapter.initialize();
      final session = await sdk.signIn();
      final authority = foregroundAuthority(storage, sdk);
      for (final secret in [session.accessToken, session.refreshToken!]) {
        expect(authority.toString(), isNot(contains(secret)));
        expect(
          storage.entries[custodyKey],
          isNot(contains(session.accessToken)),
        );
      }
      expect(carriesReusableAccessToken(storage.entries[custodyKey]!), isFalse);
    },
  );

  test(
    'BP-SESSION-REFRESH-001 FR-012: an indeterminate provider failure keeps the credential, signs nobody out and never falls back to raw HTTP',
    () async {
      await adapter.initialize();
      final failing = _FailingSdk(adapter);
      await failing.signIn();
      final endpoint = FakeTokenEndpoint();
      final authority = NativeSessionAuthority(
        storage,
        persistSessionKey: custodyKey,
        activation: NativeCustodyActivation.enabledForTesting,
        authClient: () => failing,
        refresher: NativeSessionRefresh(
          storage,
          persistSessionKey: custodyKey,
          authClient: () => failing,
          transport: Dio()..httpClientAdapter = endpoint,
        ),
      );
      final before = storage.entries[custodyKey];
      await expectLater(
        authority.refresh(),
        throwsA(isA<SessionRefreshUnavailable>()),
      );
      expect(failing.refreshCalls, 1);
      expect(endpoint.requests, isEmpty);
      expect(storage.entries[custodyKey], before);
    },
  );

  test(
    'BP-SESSION-REFRESH-001 FR-013: concurrent native refresh yields one rotation and one current credential chain',
    () async {
      await adapter.initialize();
      await sdk.signIn();
      final authority = foregroundAuthority(storage, sdk);
      final results = await Future.wait([
        authority.refresh(),
        authority.refresh(),
        authority.refresh(),
      ]);
      expect(results.toSet(), hasLength(1));
      expect(sdk.issuedRefresh, hasLength(2)); // login + exactly one rotation
      expect(
        persistedRefreshToken(storage.entries[custodyKey]),
        sdk.issuedRefresh.last,
      );
    },
  );

  test(
    'BP-SESSION-REFRESH-001 FR-014: biometric grants no server authority and every sign-in failure reads identically',
    () async {
      for (final raw in BiometricResult.values) {
        expect(decideBiometricUnderPolicy(raw).grantsServerAuthority, isFalse);
      }
      final seen = <String>{};
      for (final detail in [
        'User not found',
        'Account disabled',
        'invalid login credentials',
      ]) {
        try {
          await runOpaquePrimaryAuthentication(
            () async => throw StateError(detail),
          );
        } catch (e) {
          seen.add(e.toString());
          expect(e, isA<PrimaryAuthenticationFailure>());
        }
      }
      expect(seen, {primaryAuthenticationFailureMessage});
    },
  );

  test(
    'BP-SESSION-REVOKE-001 FR-015 NOT_PROVEN: revocation is observed at the next protected boundary and clears credential, user and tenant fence',
    () async {
      final cleared = await _revoke(
        'Account is locked due to too many failed login attempts.',
      );
      expect(cleared.rawRead(nativeSessionPersistKey()), isNull);
      expect(cleared.rawRead(syncUserIdKey), isNull);
      expect(cleared.rawRead(syncTenantIdKey), isNull);
    },
  );

  test(
    'BP-SESSION-REVOKE-001 FR-016: suspension, lockout and sign-out-everywhere each fence the native session while an ordinary outage does not',
    () async {
      for (final message in [
        'Account is not active. Please contact your administrator.',
        'Account is locked due to too many failed login attempts.',
        'This session has been signed out. Please sign in again.',
      ]) {
        expect(
          (await _revoke(message)).rawRead(nativeSessionPersistKey()),
          isNull,
        );
      }
      expect(
        (await _revoke('Unable to verify account. Please try again later.'))
            .rawRead(nativeSessionPersistKey()),
        isNotNull,
      );
    },
  );

  test(
    'BP-SESSION-REVOKE-001 FR-017: at exit cached roster data is purged yet unsynced work is preserved for reconciliation',
    () async {
      final queue = isolatedSyncQueue(storage: FakeSecureStorage());
      await queue.init();
      await queue.enqueue(
        SyncOperation(
          id: 'op-exit',
          type: SyncOperationType.create,
          table: 'grades',
          entityId: 'e1',
          data: const {'k': 'v'},
          tenantId: 'tenant-1',
          // As the queue binds it when the work is recorded.
          organizationId: 'school-1',
          userId: 'user-1',
        ),
      );
      await db.studentsDao.upsertFromApi([
        CachedStudentsCompanion(
          id: const Value('s1'),
          data: Value(jsonEncode({'name': 'S'})),
          tenantId: const Value('tenant-1'),
          locallyModified: const Value(false),
        ),
      ]);
      final container = ProviderContainer(
        overrides: [
          appDatabaseProvider.overrideWithValue(db),
          syncQueueProvider.overrideWithValue(queue),
        ],
      );
      addTearDown(container.dispose);
      final wipe = Provider<Future<void> Function()>(
        (ref) => () => wipeOfflineData(ref),
      );
      await container.read(wipe)();
      expect(await db.studentsDao.getAllForTenant('tenant-1'), isEmpty);
      expect(queue.pendingCount, 1);
    },
  );

  test(
    'BP-SESSION-REVOKE-001 FR-018: revoking the exact session clears the credential, keeps no browser-visible token and preserves queued work',
    () async {
      final queue = isolatedSyncQueue(storage: FakeSecureStorage());
      await queue.init();
      await queue.enqueue(
        SyncOperation(
          id: 'op-revoked',
          type: SyncOperationType.create,
          table: 'grades',
          entityId: 'e1',
          data: const {'k': 'v'},
          tenantId: 'tenant-1',
          organizationId: 'school-1',
          userId: custodyUserId,
        ),
      );
      await adapter.initialize();
      final session = await sdk.signIn();
      NativeSessionAuthority.installForTesting(
        storage,
        foregroundAuthority(storage, sdk),
      );
      await storeAuthTokens(storage, session);
      await clearAuthTokens(storage);
      expect(storage.entries, isEmpty);
      final endpoint = FakeTokenEndpoint();
      final next = backgroundAuthority(storage, endpoint);
      expect(await next.accessTokenForTransport(), isNull);
      expect(endpoint.requests, isEmpty);
      expect(
        storage.entries.values.join(),
        isNot(contains(session.accessToken)),
      );
      expect(queue.pendingCount, 1);
    },
  );
}
