// FR-023 (BP-NATIVE-PROVIDER-CUSTODY-001): for the proposed refresh-only
// design, platform storage inspected after login, refresh, restart and
// background work holds no reusable access token; while the exact at-rest
// representation is a pending ADR, native activation stays disabled.
import 'dart:convert';

import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/secure_supabase_local_storage.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Session;

import 'native_custody_test_support.dart';

class _ObservableErrorHandler extends ErrorInterceptorHandler {
  Future<void> waitForCompletion() =>
      future.then<void>((_) {}, onError: (_) {});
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

  group('refresh-only representation', () {
    test('FR-022 FR-023 ADR-012 F1 migration preserves generation and custody',
        () async {
      storage.entries[custodyKey] = jsonEncode({
        ...custodySession('at-migration-REUSABLE', 'rt-migration').toJson(),
        'bp_generation': 'migration-generation',
      });
      await adapter.initialize();
      final persisted = storage.entries[custodyKey]!;
      expect(carriesReusableAccessToken(persisted), isFalse);
      expect(persistedRefreshToken(persisted), 'rt-migration');
      expect(jsonDecode(persisted)['bp_generation'], 'migration-generation');
      expect(storage.entries.keys, [custodyKey]);
      await migrateToSingleCustody(storage, custodyKey);
      expect(storage.entries[custodyKey], persisted);
    });

    test('the placeholder is unsigned, expired and never presentable', () {
      final parts = refreshOnlyAccessPlaceholder.split('.');
      expect(parts, hasLength(3));
      expect(parts[2], isEmpty, reason: 'no signature');
      final header = json.decode(
        utf8.decode(base64Url.decode(base64Url.normalize(parts[0]))),
      ) as Map<String, dynamic>;
      final payload = json.decode(
        utf8.decode(base64Url.decode(base64Url.normalize(parts[1]))),
      ) as Map<String, dynamic>;
      expect(header['alg'], 'none');
      expect(payload['exp'], 0);
      expect(isUnusableAccessToken(refreshOnlyAccessPlaceholder), isTrue);
    });

    test('persisted form drops access and provider tokens, keeps refresh', () {
      final full = jsonEncode(custodySession('at-x-REUSABLE', 'rt-x').toJson());
      final stored = toRefreshOnlyRepresentation(full);
      expect(stored, isNot(contains('at-x-REUSABLE')));
      expect(carriesReusableAccessToken(stored), isFalse);
      expect(persistedRefreshToken(stored), 'rt-x');
      // The SDK still parses it and must refresh before any use.
      final recovered = Session.fromJson(
        json.decode(stored) as Map<String, dynamic>,
      )!;
      expect(recovered.isExpired, isTrue);
      expect(recovered.providerToken, isNull);
    });
  });

  test('no reusable access token at rest after login, refresh, restart and '
      'background work', () async {
    final endpoint = FakeTokenEndpoint();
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
      await adapter.initialize();
      await sdk.signIn();
      await inspect('login');

      final foreground = foregroundAuthority(storage, sdk);
      final refreshed = await foreground.refresh();
      expect(refreshed, sdk.currentSession!.accessToken);
      await inspect('refresh');

      await sdk.restart();
      final restarted = foregroundAuthority(storage, sdk);
      // Memory is gone: only the placeholder came back from storage.
      expect(await restarted.accessTokenForTransport(), isNull);
      expect(await restarted.refresh(), sdk.issuedAccess.last);
      await inspect('restart');

      final background = backgroundAuthority(storage, endpoint);
      expect(
        await background.accessTokenForTransport(),
        endpoint.issuedAccess.single,
      );
      await inspect('background');
    });
  });

  group('native activation kill switch', () {
    test('this build is disabled and not release eligible', () {
      expect(approvedNativeCustodyProfiles, isEmpty);
      expect(NativeCustodyActivation.current.releaseEligible, isFalse);
      expect(NativeCustodyActivation.disabled.enabled, isFalse);
    });

    test('decision table is deny by default', () {
      NativeCustodyActivation decide(
        String value, {
        bool debug = false,
        bool optIn = false,
        Set<String> approved = const {},
      }) => NativeCustodyActivation.evaluate(
        profileValue: value,
        debugBuild: debug,
        unprovedDevelopmentOptIn: optIn,
        approvedProfiles: approved,
      );

      expect(decide('').decision, NativeCustodyDecision.disabledPendingAdr);
      expect(
        decide('guess').decision,
        NativeCustodyDecision.disabledUnapprovedProfile,
      );
      expect(
        decide('', optIn: true).enabled,
        isFalse,
        reason: 'opt-in is ignored outside debug builds',
      );
      expect(decide('', debug: true).enabled, isFalse);
      final dev = decide('', debug: true, optIn: true);
      expect(dev.enabled, isTrue);
      expect(dev.releaseEligible, isFalse);
      final approved = decide('p1', approved: const {'p1'});
      expect(approved.enabled && approved.releaseEligible, isTrue);
    });

    test('a disabled authority releases nothing and never signs out', () async {
      await sdk.signIn();
      final before = Map.of(storage.entries);
      final endpoint = FakeTokenEndpoint();
      final authority = foregroundAuthority(
        storage,
        sdk,
        activation: NativeCustodyActivation.disabled,
      );
      expect(await authority.accessTokenForTransport(), isNull);
      await expectLater(
        authority.refresh(),
        throwsA(isA<SessionRefreshUnavailable>()),
      );
      final background = backgroundAuthority(
        storage,
        endpoint,
        activation: NativeCustodyActivation.disabled,
      );
      expect(await background.accessTokenForTransport(), isNull);
      expect(endpoint.requests, isEmpty);

      // A 401 under a disabled authority keeps the session at rest.
      final dio = Dio();
      final interceptor = AuthInterceptor(storage, dio, authority: authority);
      final request = RequestOptions(path: '/me');
      final handler = _ObservableErrorHandler();
      interceptor.onError(
        DioException(
          requestOptions: request,
          response: Response<dynamic>(requestOptions: request, statusCode: 401),
        ),
        handler,
      );
      await handler.waitForCompletion();
      expect(storage.entries, before);
    });
  });
}
