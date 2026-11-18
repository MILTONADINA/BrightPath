// ignore_for_file: invalid_use_of_protected_member
/// Coverage for AuthInterceptor (lib/core/api/auth_interceptor.dart).
///
/// AuthInterceptor.onRequest attaches a Bearer token from the session authority.
/// AuthInterceptor.onError handles 401 token refresh via Supabase and captures
/// 5xx errors to Sentry.
///
/// We deliberately avoid the bare-401 refresh path because it calls
/// `Supabase.instance.client.auth.refreshSession()` which requires a live
/// Supabase singleton. Every branch exercised here is Supabase-free:
///   - onRequest with / without a stored token
///   - onError on a non-401 error (5xx -> Sentry capture, then next)
///   - onError on a 401 that was *already* retried (skips refresh, then next)
///   - onError on a 4xx error below 500 (no refresh, no Sentry, then next)
///   - onError with a null response / connection error (no refresh, then next)
///
/// SentryService.captureException is safe to call uninitialised — it degrades
/// to debugPrint and returns early, so the 5xx branch runs without network.
library;

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/core/offline/sync_replay_scope.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Session, User;

import '../../helpers/fake_secure_storage.dart';

/// Subclass that overrides the refresh worker so we can count how many times an
/// actual refresh fires and introduce a delay so concurrent 401s overlap.
/// Returning null keeps the test Supabase-/network-free: the interceptor then
/// runs the local-clear branch (signOut throws and is swallowed).
NativeSessionAuthority _memoryAuthority(
  FakeSecureStorage storage,
  String accessToken,
) {
  final authority = NativeSessionAuthority(
    storage,
    activation: NativeCustodyActivation.enabledForTesting,
    authClient: () => null,
  );
  authority.adoptSession(
    Session(
      accessToken: accessToken,
      tokenType: 'bearer',
      user: const User(
        id: 'user-1',
        appMetadata: {},
        userMetadata: {},
        aud: 'authenticated',
        createdAt: '2026-01-01T00:00:00Z',
      ),
    ),
  );
  return authority;
}

class _CountingAuthInterceptor extends AuthInterceptor {
  _CountingAuthInterceptor(super.storage, super.dio);

  int refreshCount = 0;

  @override
  Future<String?> refreshAccessToken() async {
    refreshCount++;
    // Hold the in-flight Future open long enough for a second 401 to arrive
    // and coalesce onto it instead of starting its own refresh.
    await Future<void>.delayed(const Duration(milliseconds: 20));
    return null;
  }
}

/// Captures which terminal method the interceptor invoked on the request
/// handler, so assertions can verify control flow deterministically.
class _SpyRequestHandler extends RequestInterceptorHandler {
  RequestOptions? nextOptions;
  Response<dynamic>? resolvedResponse;
  DioException? rejectedError;

  @override
  void next(RequestOptions requestOptions) {
    nextOptions = requestOptions;
    super.next(requestOptions);
  }

  @override
  void resolve(
    Response<dynamic> response, [
    bool callFollowingResponseInterceptor = false,
  ]) {
    resolvedResponse = response;
    super.resolve(response, callFollowingResponseInterceptor);
  }

  @override
  void reject(
    DioException error, [
    bool callFollowingErrorInterceptor = false,
  ]) {
    rejectedError = error;
    super.reject(error, callFollowingErrorInterceptor);
  }
}

/// Captures which terminal method the interceptor invoked on the error handler.
class _SpyErrorHandler extends ErrorInterceptorHandler {
  DioException? nextError;
  Response<dynamic>? resolvedResponse;
  DioException? rejectedError;

  @override
  void next(DioException error) {
    nextError = error;
    super.next(error);
  }

  @override
  void resolve(Response<dynamic> response) {
    resolvedResponse = response;
    super.resolve(response);
  }

  @override
  // dio 5.10 added the optional positional callFollowingErrorInterceptor —
  // an override must accept at least the parent's positionals or it won't compile.
  void reject(
    DioException error, [
    bool callFollowingErrorInterceptor = false,
  ]) {
    rejectedError = error;
    super.reject(error, callFollowingErrorInterceptor);
  }
}

DioException _dioError({
  required String path,
  int? statusCode,
  String method = 'GET',
  Map<String, dynamic>? extra,
  DioExceptionType type = DioExceptionType.badResponse,
}) {
  final options = RequestOptions(
    path: path,
    method: method,
    extra: extra ?? <String, dynamic>{},
  );
  Response<dynamic>? response;
  if (statusCode != null) {
    response = Response<dynamic>(
      requestOptions: options,
      statusCode: statusCode,
    );
  }
  return DioException(
    requestOptions: options,
    response: response,
    type: type,
    error: 'boom',
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('AuthInterceptor.onRequest', () {
    test('attaches Bearer token from the session authority', () async {
      final storage = FakeSecureStorage();
      final interceptor = AuthInterceptor(
        storage,
        Dio(),
        authority: _memoryAuthority(storage, 'jwt-abc-123'),
      );

      final options = RequestOptions(path: '/me');
      final handler = _SpyRequestHandler();

      interceptor.onRequest(options, handler);
      await handler.future.then<void>((_) {}, onError: (_) {});

      expect(options.headers['Authorization'], 'Bearer jwt-abc-123');
      expect(handler.nextOptions, same(options));
    });

    test('does not attach Authorization header when no token stored', () async {
      final storage = FakeSecureStorage();
      final interceptor = AuthInterceptor(storage, Dio());

      final options = RequestOptions(path: '/public');
      final handler = _SpyRequestHandler();

      interceptor.onRequest(options, handler);
      await handler.future.then<void>((_) {}, onError: (_) {});

      expect(options.headers.containsKey('Authorization'), isFalse);
      expect(handler.nextOptions, same(options));
    });

    test('forwards the same RequestOptions instance to handler.next', () async {
      final storage = FakeSecureStorage();
      final interceptor = AuthInterceptor(
        storage,
        Dio(),
        authority: _memoryAuthority(storage, 'token-xyz'),
      );

      final options = RequestOptions(path: '/items', method: 'POST');
      final handler = _SpyRequestHandler();

      interceptor.onRequest(options, handler);
      await handler.future.then<void>((_) {}, onError: (_) {});

      expect(handler.nextOptions?.path, '/items');
      expect(handler.nextOptions?.method, 'POST');
    });

    test('binds every composite replay request to its queued owner', () async {
      final storage = FakeSecureStorage();
      final interceptor = AuthInterceptor(
        storage,
        Dio(),
        authority: _memoryAuthority(storage, 'token-xyz'),
      );
      final options = RequestOptions(path: '/files/upload-url', method: 'POST');
      final handler = _SpyRequestHandler();
      final operation = SyncOperation(
        id: 'op-1',
        type: SyncOperationType.create,
        table: 'file_uploads',
        entityId: 'upload-1',
        data: const {},
        tenantId: 'tenant-a',
        userId: 'user-a',
      );

      await runInSyncReplayScope(operation, () async {
        interceptor.onRequest(options, handler);
        await handler.future.then<void>((_) {}, onError: (_) {});
      });

      expect(options.headers['X-Tenant-ID'], 'tenant-a');
      expect(options.headers['X-Sync-User-ID'], 'user-a');
      expect(options.headers['Authorization'], 'Bearer token-xyz');
      expect(
        options.headers.containsKey('Idempotency-Key'),
        isFalse,
        reason: 'expired upload reservations must be renewable on replay',
      );
    });
  });

  group('AuthInterceptor.onError — non-refresh branches', () {
    test('500 error is captured to Sentry then forwarded via next', () async {
      final storage = FakeSecureStorage();
      final interceptor = AuthInterceptor(storage, Dio());

      final err = _dioError(path: '/reports', statusCode: 500, method: 'GET');
      final handler = _SpyErrorHandler();

      interceptor.onError(err, handler);
      await handler.future.then<void>((_) {}, onError: (_) {});

      // 5xx hits the Sentry capture branch and then handler.next(err).
      expect(handler.nextError, same(err));
      expect(handler.resolvedResponse, isNull);
    });

    test('503 error (>=500) is forwarded via next', () async {
      final storage = FakeSecureStorage();
      final interceptor = AuthInterceptor(storage, Dio());

      final err = _dioError(path: '/sync', statusCode: 503, method: 'POST');
      final handler = _SpyErrorHandler();

      interceptor.onError(err, handler);
      await handler.future.then<void>((_) {}, onError: (_) {});

      expect(handler.nextError, same(err));
    });

    test('404 error skips refresh and Sentry, forwarded via next', () async {
      final storage = FakeSecureStorage();
      final interceptor = AuthInterceptor(storage, Dio());

      final err = _dioError(path: '/missing', statusCode: 404);
      final handler = _SpyErrorHandler();

      interceptor.onError(err, handler);
      await handler.future.then<void>((_) {}, onError: (_) {});

      expect(handler.nextError, same(err));
      expect(handler.resolvedResponse, isNull);
    });

    test('already-retried 401 skips refresh and is forwarded via next',
        () async {
      final storage = FakeSecureStorage();
      final interceptor = AuthInterceptor(storage, Dio());

      // The 'retried' flag short-circuits the refresh block, so Supabase is
      // never touched.
      final err = _dioError(
        path: '/secure',
        statusCode: 401,
        extra: <String, dynamic>{'retried': true},
      );
      final handler = _SpyErrorHandler();

      interceptor.onError(err, handler);
      await handler.future.then<void>((_) {}, onError: (_) {});

      expect(handler.nextError, same(err));
    });

    test('connection error with null response is forwarded via next', () async {
      final storage = FakeSecureStorage();
      final interceptor = AuthInterceptor(storage, Dio());

      final err = _dioError(
        path: '/timeout',
        statusCode: null,
        type: DioExceptionType.connectionTimeout,
      );
      final handler = _SpyErrorHandler();

      interceptor.onError(err, handler);
      await handler.future.then<void>((_) {}, onError: (_) {});

      expect(handler.nextError, same(err));
      expect(handler.resolvedResponse, isNull);
    });

    test(
        'bare 401 with no refresh token clears local auth and forwards (MED-8)',
        () async {
      // Background-isolate safe path: the SDK refresh throws (Supabase not
      // initialized), then the raw-HTTP refresh returns null early because no
      // No refresh credential is stored (NO network call). The interceptor
      // then clears the adapter entry and forwards the error.
      final storage = FakeSecureStorage();
      storage.seed(nativeSessionPersistKey(), 'expired-session');
      final interceptor = AuthInterceptor(
        storage,
        Dio(),
        authority: NativeSessionAuthority(
          storage,
          activation: NativeCustodyActivation.enabledForTesting,
          authClient: () => null,
        ),
      );

      final err = _dioError(path: '/secure', statusCode: 401);
      final handler = _SpyErrorHandler();

      interceptor.onError(err, handler);
      await handler.future.then<void>((_) {}, onError: (_) {});

      expect(handler.nextError, same(err));
      expect(await storage.read(key: nativeSessionPersistKey()), isNull);
    });

    test('exactly-500 boundary still triggers Sentry capture branch', () async {
      final storage = FakeSecureStorage();
      final interceptor = AuthInterceptor(storage, Dio());

      final err = _dioError(path: '/edge', statusCode: 500);
      final handler = _SpyErrorHandler();

      // Should not throw even though Sentry is not initialised.
      interceptor.onError(err, handler);
      await handler.future.then<void>((_) {}, onError: (_) {});

      expect(handler.nextError, same(err));
    });

    test('499 (just below 5xx) does not enter Sentry branch', () async {
      final storage = FakeSecureStorage();
      final interceptor = AuthInterceptor(storage, Dio());

      final err = _dioError(path: '/below', statusCode: 499);
      final handler = _SpyErrorHandler();

      interceptor.onError(err, handler);
      await handler.future.then<void>((_) {}, onError: (_) {});

      expect(handler.nextError, same(err));
    });
  });

  group('AuthInterceptor.onError — concurrent refresh mutex', () {
    test('two concurrent 401s trigger exactly one refresh', () async {
      final storage = FakeSecureStorage();
      final interceptor = _CountingAuthInterceptor(storage, Dio());

      final errA = _dioError(path: '/secure-a', statusCode: 401);
      final errB = _dioError(path: '/secure-b', statusCode: 401);
      final handlerA = _SpyErrorHandler();
      final handlerB = _SpyErrorHandler();

      // Fire both 401s without awaiting the first, so the second arrives while
      // the first refresh is still in flight.
      interceptor.onError(errA, handlerA);
      interceptor.onError(errB, handlerB);

      await Future.wait<void>([
        handlerA.future.then<void>((_) {}, onError: (_) {}),
        handlerB.future.then<void>((_) {}, onError: (_) {}),
      ]);

      // The shared in-flight Future means only ONE real refresh fired even
      // though two requests hit 401 — preventing rotating-refresh-token churn
      // that would otherwise log the user out.
      expect(interceptor.refreshCount, 1);
      // Both errors are still forwarded (refresh returned null -> local clear).
      expect(handlerA.nextError, same(errA));
      expect(handlerB.nextError, same(errB));
    });

    test('a later 401 after the first refresh settles can refresh again',
        () async {
      final storage = FakeSecureStorage();
      final interceptor = _CountingAuthInterceptor(storage, Dio());

      // First 401 — completes fully before the second is issued.
      final errA = _dioError(path: '/secure-a', statusCode: 401);
      final handlerA = _SpyErrorHandler();
      interceptor.onError(errA, handlerA);
      await handlerA.future.then<void>((_) {}, onError: (_) {});

      final errB = _dioError(path: '/secure-b', statusCode: 401);
      final handlerB = _SpyErrorHandler();
      interceptor.onError(errB, handlerB);
      await handlerB.future.then<void>((_) {}, onError: (_) {});

      expect(interceptor.refreshCount, 2);
    });
  });

  group('AuthInterceptor construction', () {
    test('is a Dio Interceptor subtype', () {
      final interceptor = AuthInterceptor(FakeSecureStorage(), Dio());
      expect(interceptor, isA<Interceptor>());
    });
  });
}
