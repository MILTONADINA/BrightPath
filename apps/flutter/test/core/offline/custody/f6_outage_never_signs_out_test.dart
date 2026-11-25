// ADR-012 F6 — an outage never signs out (INV-SEC-025).
//
// Indeterminate refresh (provider 5xx, provider timeout, malformed provider
// success) reached through the real interceptor path (auth_interceptor.dart
// 401 branch) while the typed intent drain is running. Fails if the single
// credential entry, the sync fence or any queued intent is cleared, or if the
// intent's retry budget is charged.

import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'custody_stack.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  final outages = <String, Future<ResponseBody> Function(RequestOptions)>{
    'provider 503': providerOutage,
    'provider timeout': (options) async => throw DioException(
          requestOptions: options,
          type: DioExceptionType.connectionTimeout,
        ),
    'provider malformed 200': (_) async => jsonBody(200, {'nope': true}),
  };

  for (final entry in outages.entries) {
    test(
        'F6 INV-SEC-025 ${entry.key} during an intent drain keeps the '
        'credential, the fence and the queue, and charges no retry', () async {
      final stack = CustodyStack(
        provider: entry.value,
        backend: backendUnauthorized,
      );
      final first =
          await stack.capture(recordId: '44444444-4444-4444-8444-444444444444');
      final second =
          await stack.capture(recordId: '55555555-5555-4555-8555-555555555555');
      for (var i = 0; i < 3; i++) {
        await stack.dispatcher.drain();
        stack.now += 60000;
      }
      // The refresh really ran through the provider boundary each time.
      expect(stack.provider.requests, hasLength(3));
      expect(stack.custodyIntact, isTrue);
      final intents = await stack.intents();
      expect(
        intents.map((i) => i.intentId),
        [first.intentId, second.intentId],
      );
      expect(intents.map((i) => i.state), everyElement(IntentState.queued));
      expect(intents.map((i) => i.attempts), everyElement(0));
    });
  }

  test(
      'F6 INV-SEC-025 the interceptor surfaces SessionRefreshUnavailable on '
      'the original 401 instead of clearing local auth', () async {
    final stack = CustodyStack(backend: backendUnauthorized);
    DioException? failure;
    try {
      await stack.dio.get<Object?>('/students');
    } on DioException catch (error) {
      failure = error;
    }
    expect(failure?.response?.statusCode, 401);
    expect(failure?.error, isA<SessionRefreshUnavailable>());
    expect(stack.custodyIntact, isTrue);
  });

  test(
      'F6 INV-SEC-025 refresh succeeds but the retried read gets a bare 401: '
      'no revocation code, so the credential and fence survive', () async {
    final stack = CustodyStack(
      provider: providerRotates,
      backend: (_) async => jsonBody(401, {'code': 'AUTH.TOKEN.EXPIRED'}),
    );
    DioException? failure;
    try {
      await stack.dio.get<Object?>('/students');
    } on DioException catch (error) {
      failure = error;
    }
    expect(failure?.response?.statusCode, 401);
    // The read was re-fetched once with the rotated token.
    expect(stack.backend.requests, hasLength(2));
    expect(
      persistedRefreshToken(stack.storage.rawRead(nativeSessionPersistKey())),
      'rotated-refresh',
    );
    expect(stack.storage.rawRead(syncUserIdKey), 'teacher-a');
    expect(stack.storage.rawRead(syncTenantIdKey), 'tenant-1');
  });
}
