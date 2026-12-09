// CTO decision 2026-11-28 (draft ADR-012 amendment A2,
// docs/architecture/ADR/ADR-012-AMENDMENT-A2-DRAFT.md): a native sign-in is
// complete only when its bind has succeeded.
//
// Behaviour, with the F-series rig: the real NativeSessionAuthority, the real
// AuthInterceptor on the app's authenticated Dio, the real generated port and
// the real production AuthNotifier boot. Only the HTTP adapter, the platform
// keychain, the provider refresh and the provider sign-out are fakes.
//   * every bind failure kind ends signed out: one provider sign-out attempt,
//     nothing left in the secure adapter, a typed retryable refusal;
//   * a cold start that finds a provider credential with no bind record (the
//     app was killed between ceremony and bind) purges it before any request;
//   * a successful bind binds once and survives the cold-start check;
//   * with the kill switch off there is no ceremony, bind, provider call or
//     request at all.
// CI logic evidence, not device custody evidence.
import 'dart:io';
import 'dart:typed_data';

import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/auth_actions.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_logout_port.dart';
import 'package:brightpath/core/auth/native_session_sdk_bridge.dart';
import 'package:brightpath/core/auth/native_unbound_session.dart';
import 'package:brightpath/features/auth/screens/login_screen.dart';
import 'package:brightpath/features/auth/typed_failure_messages.dart';
import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Supabase;

import '../../helpers/boot_custody_harness.dart' as boot;
import '../../helpers/fake_secure_storage.dart';
import 'adr012_native_session_support.dart';

/// Answers every request with [status] and [body], and records it.
class _StatusAdapter implements HttpClientAdapter {
  _StatusAdapter(this.status, this.body);

  final int status;
  final String body;
  final requests = <RequestOptions>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    return ResponseBody.fromString(
      body,
      status,
      headers: {
        Headers.contentTypeHeader: ['application/json'],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

/// A provider token endpoint that records every request it is sent.
class _RecordingProvider implements HttpClientAdapter {
  final requests = <RequestOptions>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    throw DioException.connectionError(
      requestOptions: options,
      reason: 'No signal',
    );
  }

  @override
  void close({bool force = false}) {}
}

class _IncompleteSignIn extends AuthNotifier {
  @override
  AuthState build() => const AuthState(status: AuthStatus.unauthenticated);

  @override
  Future<void> signIn({required String email, required String password}) =>
      throw const NativeSignInIncomplete();
}

void main() {
  late Directory dir;
  late Rig rig;
  late int providerSignOuts;

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    dir = await Directory.systemTemp.createTemp('adr012-failed-bind-');
    rig = Rig.create(lockDir: dir);
    rig.authority.sdkBridge.sdkStartedOnSecureStore(value: true);
    providerSignOuts = 0;
  });

  tearDown(() async => dir.delete(recursive: true));

  Future<void> signIn({Future<void> Function()? providerSignOut}) =>
      gatedPrimaryAuthentication(
        rig.authority,
        () async => rig.signedIn(),
        sessionPort: rig.port(),
        providerSignOut: providerSignOut ?? () async => providerSignOuts++,
      );

  /// Signed out, one provider sign-out attempt, an empty secure adapter.
  Future<void> expectUndone(List<RequestOptions> binds) async {
    expect(binds, hasLength(1), reason: 'one bind, no retry');
    expect(providerSignOuts, 1, reason: 'exactly one provider sign-out');
    expect(rig.keychain, isEmpty, reason: 'nothing left in the adapter');
    expect(await rig.holdsNoCredential(), isTrue);
  }

  group('draft A2: every failed bind ends signed out', () {
    for (final answer in [
      Answer.dropped,
      Answer.timeout,
      Answer.unauthorized,
      Answer.serverError,
    ]) {
      test('bind answered ${answer.name}', () async {
        rig.api.answer = answer;
        await expectLater(signIn(), throwsA(isA<NativeSignInIncomplete>()));
        await expectUndone(rig.api.requests);
      });
    }

    final replies = <String, (int, String)>{
      '403 forbidden': (403, '{"success":false,"error":"denied"}'),
      '400 validation': (400, '{"success":false,"error":"bad"}'),
      '503 unavailable': (503, '{"success":false,"error":"down"}'),
      'malformed 200 (not an envelope)': (200, '{"unexpected":true}'),
      'malformed 200 (not JSON)': (200, '<html>gateway</html>'),
      'malformed 200 (bad session id)': (
        200,
        '{"success":true,"data":{"sessionId":"not-a-uuid",'
            '"revocationCapability":"cap","captureLease":null}}',
      ),
    };
    for (final MapEntry(key: name, value: (status, body)) in replies.entries) {
      test('bind answered $name', () async {
        final adapter = _StatusAdapter(status, body);
        rig.dio.httpClientAdapter = adapter;
        await expectLater(signIn(), throwsA(isA<NativeSignInIncomplete>()));
        await expectUndone(adapter.requests);
      });
    }

    test('a throwing provider sign-out still ends with the full purge',
        () async {
      rig.api.answer = Answer.serverError;
      await expectLater(
        signIn(
          providerSignOut: () async {
            providerSignOuts++;
            throw const SocketException('offline');
          },
        ),
        throwsA(isA<NativeSignInIncomplete>()),
      );
      await expectUndone(rig.api.requests);
    });

    test('the sign-in screen shows a plain retryable message', () async {
      final message = authFailureMessage(
        const NativeSignInIncomplete(),
        AuthFailureContext.signIn,
      );
      expect(message, nativeSignInIncompleteMessage);
      expect(message, contains('try again'));
      for (final id in [providerId, backendId, capability, entryGeneration]) {
        expect(message, isNot(contains(id)));
      }
    });
  });

  testWidgets('draft A2: the login screen shows that message (Material 3)',
      (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [authProvider.overrideWith(_IncompleteSignIn.new)],
        child: MaterialApp(
          theme: ThemeData(useMaterial3: true),
          home: const LoginScreen(),
        ),
      ),
    );
    await tester.enterText(find.byType(TextFormField).first, 't@school.ke');
    await tester.enterText(find.byType(TextFormField).last, 'secret123');
    await tester.tap(find.widgetWithText(FilledButton, 'Sign In'));
    await tester.pumpAndSettle();
    expect(find.text(nativeSignInIncompleteMessage), findsOneWidget);
    expect(find.byType(LoginScreen), findsOneWidget);
  });

  group('draft A2: success still binds once', () {
    test('one bind, no provider sign-out, a bind record for the entry',
        () async {
      rig.api.body = bindReply();
      await signIn();
      expect(rig.api.requests, hasLength(1));
      expect(providerSignOuts, 0);
      expect(
        rig.keychain[revocationCapabilityKey(providerId)],
        bindRecordValue(
          sessionId: backendId,
          capability: capability,
          generation: entryGeneration,
        ),
      );
      // The next cold start finds the record and keeps the credential.
      expect(await rig.authority.purgeUnboundCredential(), isFalse);
      expect(rig.keychain.containsKey(rig.authority.persistSessionKey), isTrue);
    });
  });

  group('draft A2: killed between ceremony and bind (cold start)', () {
    setUpAll(boot.initSupabaseForBootTests);
    tearDownAll(() => Supabase.instance.dispose());

    Future<({FakeSecureStorage storage, _RecordingProvider provider})> device({
      required bool bound,
    }) async {
      final storage = FakeSecureStorage()
        ..seed(boot.t2CustodyKey, boot.refreshOnlyEntry('rt-unbound'))
        ..seed(syncUserIdKey, boot.t2UserId)
        ..seed('auth_identity_${boot.t2UserId}', '{"roles":["teacher"]}');
      if (bound) boot.seedBindRecord(storage);
      final provider = _RecordingProvider();
      boot.t2Authority(
        storage,
        activation: NativeCustodyActivation.enabledForTesting,
        refresher: NativeSessionRefresh(
          storage,
          persistSessionKey: boot.t2CustodyKey,
          authClient: () => null,
          transport: Dio()..httpClientAdapter = provider,
        ),
      );
      return (storage: storage, provider: provider);
    }

    test('no bind record: purged at boot before any request is sent',
        () async {
      final d = await device(bound: false);
      final container = await boot.bootCustodyApp(d.storage);
      expect(d.provider.requests, isEmpty, reason: 'no refresh was sent');
      expect(container.read(authProvider).status, AuthStatus.unauthenticated);
      expect(container.read(authProvider).user, isNull);
      expect(await d.storage.readAll(), isEmpty);
    });

    test('control: with its bind record the boot refreshes as before',
        () async {
      final d = await device(bound: true);
      await boot.bootCustodyApp(d.storage);
      expect(d.provider.requests, hasLength(1));
      expect(d.storage.rawRead(boot.t2CustodyKey), isNotNull);
    });

    test('a background isolate purges it too, before its flush', () async {
      final d = await device(bound: false);
      expect(await purgeUnboundCredentialIn(d.storage), isTrue);
      expect(d.provider.requests, isEmpty);
      expect(await d.storage.readAll(), isEmpty);

      final control = await device(bound: true);
      expect(await purgeUnboundCredentialIn(control.storage), isFalse);
      expect(control.storage.rawRead(boot.t2CustodyKey), isNotNull);
    });
  });

  test('draft A2: kill switch off (the real default): no calls at all',
      () async {
    expect(NativeCustodyActivation.current.enabled, isFalse);
    rig = Rig.create(activation: NativeCustodyActivation.current, lockDir: dir);
    rig.signedIn();
    var ceremonies = 0;
    await expectLater(
      gatedPrimaryAuthentication(
        rig.authority,
        () async => ceremonies++,
        sessionPort: rig.port(),
        providerSignOut: () async => providerSignOuts++,
      ),
      throwsA(isA<NativeSignInUnavailable>()),
    );
    expect(await rig.authority.purgeUnboundCredential(), isFalse);
    expect(await purgeUnboundCredentialIn(appSecureStorage), isFalse);
    expect(ceremonies, 0);
    expect(providerSignOuts, 0);
    expect(rig.refresher.calls, 0);
    expect(rig.api.requests, isEmpty);
    expect(rig.keychain.containsKey(rig.authority.persistSessionKey), isTrue);
  });
}
