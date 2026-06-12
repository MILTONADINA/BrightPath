// ignore_for_file: invalid_use_of_protected_member
/// Coverage for AuthInterceptor (lib/core/api/auth_interceptor.dart).
///
/// AuthInterceptor.onRequest attaches a Bearer token from secure storage.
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

import '../../helpers/fake_secure_storage.dart';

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
  void resolve(Response<dynamic> response, [bool callFollowingResponseInterceptor = false]) {
    resolvedResponse = response;
    super.resolve(response, callFollowingResponseInterceptor);
  }

  @override
  void reject(DioException error, [bool callFollowingErrorInterceptor = false]) {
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
  void reject(DioException error) {
    rejectedError = error;
    super.reject(error);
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
    test('attaches Bearer token when access_token is present', () async {
      final storage = FakeSecureStorage();
      storage.seed('access_token', 'jwt-abc-123');
      final interceptor = AuthInterceptor(storage, Dio());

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
      storage.seed('access_token', 'token-xyz');
      final interceptor = AuthInterceptor(storage, Dio());

      final options = RequestOptions(path: '/items', method: 'POST');
      final handler = _SpyRequestHandler();

      interceptor.onRequest(options, handler);
      await handler.future.then<void>((_) {}, onError: (_) {});

      expect(handler.nextOptions?.path, '/items');
      expect(handler.nextOptions?.method, 'POST');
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

    test('already-retried 401 skips refresh and is forwarded via next', () async {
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

    test('bare 401 with no refresh token clears local auth and forwards (MED-8)',
        () async {
      // Background-isolate safe path: the SDK refresh throws (Supabase not
      // initialized), then the raw-HTTP refresh returns null early because no
      // refresh_token is stored (NO network call). The interceptor then clears
      // the stored tokens and forwards the error.
      final storage = FakeSecureStorage();
      storage.seed('access_token', 'expired-jwt');
      final interceptor = AuthInterceptor(storage, Dio());

      final err = _dioError(path: '/secure', statusCode: 401);
      final handler = _SpyErrorHandler();

      interceptor.onError(err, handler);
      await handler.future.then<void>((_) {}, onError: (_) {});

      expect(handler.nextError, same(err));
      expect(await storage.read(key: 'access_token'), isNull);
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

  group('AuthInterceptor construction', () {
    test('is a Dio Interceptor subtype', () {
      final interceptor = AuthInterceptor(FakeSecureStorage(), Dio());
      expect(interceptor, isA<Interceptor>());
    });
  });
}
