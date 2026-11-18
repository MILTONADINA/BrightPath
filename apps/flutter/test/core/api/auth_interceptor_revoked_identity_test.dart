// R100: a revoked identity survived locally.
//
// On a 401 the interceptor refreshes and retries once. If the REFRESH itself is
// impossible it clears local auth — correct. But when refresh SUCCEEDS and the
// retried request is rejected AGAIN, the failure was swallowed by a bare
// `catch (_)` and nothing was cleared.
//
// A fresh-token 401 is not sufficient evidence on its own: the backend also
// returns 401 when its profile/session verification database access is down.
// Explicit revocation/lockout bodies clear the session; bare and verification-
// outage 401s preserve it so valid offline work is not interrupted.
//
// The fix must NOT over-reach: `catch (_)` also caught connectivity failures,
// and signing a teacher out because one 3G request dropped would destroy the
// offline workflows the product exists for. Only a 401 on the retry is
// terminal.

import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';

import '../../helpers/fake_secure_storage.dart';

/// Refresh always succeeds; the retry outcome is supplied per test.
class _RefreshingInterceptor extends AuthInterceptor {
  _RefreshingInterceptor(super.storage, super.dio);

  @override
  Future<String?> refreshAccessToken() async => 'fresh-token';
}

/// Adapter that fails every request, so the interceptor's RETRY (`_dio.fetch`)
/// resolves into the DioException we want to exercise. Faking at the adapter
/// keeps the real Dio pipeline — and therefore the real exception shape —
/// intact, rather than stubbing `fetch` and inventing one.
class _FailingAdapter implements HttpClientAdapter {
  _FailingAdapter({
    this.statusCode,
    this.connectionError = false,
    this.responseData,
  });

  final int? statusCode;
  final bool connectionError;
  final Object? responseData;
  int fetchCount = 0;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    fetchCount++;
    if (connectionError) {
      throw DioException(
        requestOptions: options,
        type: DioExceptionType.connectionError,
      );
    }
    return ResponseBody.fromBytes(
      Uint8List.fromList(
        responseData == null ? const [] : utf8.encode(jsonEncode(responseData)),
      ),
      statusCode!,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

Dio _dioWith(_FailingAdapter adapter) {
  final dio = Dio(BaseOptions(baseUrl: 'https://example.test'));
  dio.httpClientAdapter = adapter;
  return dio;
}

DioException _unauthorized() => DioException(
      requestOptions: RequestOptions(path: '/students'),
      response: Response<dynamic>(
        requestOptions: RequestOptions(path: '/students'),
        statusCode: 401,
      ),
      type: DioExceptionType.badResponse,
    );

/// Records the terminal call WITHOUT delegating to super. The real handler
/// completes an internal completer with the error, and with no Dio call awaiting
/// it that surfaces as an unhandled async error and fails the test for reasons
/// unrelated to what is under test here.
class _SpyErrorHandler extends ErrorInterceptorHandler {
  DioException? nextError;
  Response<dynamic>? resolvedResponse;
  DioException? rejectedError;

  final Completer<void> _terminal = Completer<void>();

  /// Completes when the interceptor calls `next`, `resolve` or `reject`.
  /// `onError` is `void ... async`, so this is the only completion signal;
  /// awaiting it replaces a fixed wall-clock delay that flaked under load.
  Future<void> get terminalCall =>
      _terminal.future.timeout(const Duration(seconds: 10));

  void _signal() {
    if (!_terminal.isCompleted) _terminal.complete();
  }

  @override
  void next(DioException error) {
    nextError = error;
    _signal();
  }

  @override
  void resolve(Response<dynamic> response) {
    resolvedResponse = response;
    _signal();
  }

  @override
  void reject(
    DioException error, [
    bool callFollowingErrorInterceptor = false,
  ]) {
    rejectedError = error;
    _signal();
  }
}

const _adapterSession = '{"access_token":"placeholder","refresh_token":"refresh"}';

Future<FakeSecureStorage> _seeded() async {
  final storage = FakeSecureStorage();
  await storage.write(key: nativeSessionPersistKey(), value: _adapterSession);
  await storage.write(key: syncUserIdKey, value: 'teacher-1');
  await storage.write(key: syncTenantIdKey, value: 'tenant-1');
  return storage;
}

void main() {
  test('[R101-2 preservation] explicit disabled-account 401 clears auth',
      () async {
    final storage = await _seeded();
    final adapter = _FailingAdapter(
      statusCode: 401,
      responseData: const {
        'success': false,
        'error': {
          'code': 'UNAUTHORIZED',
          'message':
              'Account is not active. Please contact your administrator.',
        },
      },
    );
    final interceptor = _RefreshingInterceptor(storage, _dioWith(adapter));
    final handler = _SpyErrorHandler();

    interceptor.onError(_unauthorized(), handler);
    await handler.terminalCall;

    expect(adapter.fetchCount, 1, reason: 'the retry must be attempted');
    // Pre-fix both of these survived, leaving a revoked user signed in with
    // their cached tenant data still reachable.
    expect(await storage.read(key: nativeSessionPersistKey()), isNull);
    expect(await storage.read(key: 'access_token'), isNull);
    expect(await storage.read(key: 'refresh_token'), isNull);
    expect(await storage.read(key: syncUserIdKey), isNull);
    expect(await storage.read(key: syncTenantIdKey), isNull);
  });

  test('[R101-2 regression] verification-outage 401 preserves auth and fence',
      () async {
    final storage = await _seeded();
    final adapter = _FailingAdapter(
      statusCode: 401,
      responseData: const {
        'success': false,
        'error': {
          'code': 'UNAUTHORIZED',
          'message': 'Unable to verify account. Please try again later.',
        },
      },
    );
    final interceptor = _RefreshingInterceptor(storage, _dioWith(adapter));

    final handler = _SpyErrorHandler();

    interceptor.onError(_unauthorized(), handler);
    await handler.terminalCall;

    expect(adapter.fetchCount, 1);
    expect(await storage.read(key: nativeSessionPersistKey()), _adapterSession);
    expect(await storage.read(key: syncUserIdKey), 'teacher-1');
    expect(await storage.read(key: syncTenantIdKey), 'tenant-1');
  });

  test('[R101-2 preservation] a bare retried 401 is not revocation evidence',
      () async {
    final storage = await _seeded();
    final adapter = _FailingAdapter(statusCode: 401);
    final interceptor = _RefreshingInterceptor(storage, _dioWith(adapter));

    final handler = _SpyErrorHandler();

    interceptor.onError(_unauthorized(), handler);
    await handler.terminalCall;

    expect(adapter.fetchCount, 1);
    expect(await storage.read(key: nativeSessionPersistKey()), _adapterSession);
    expect(await storage.read(key: syncUserIdKey), 'teacher-1');
  });

  test('a retry lost to CONNECTIVITY keeps the session intact', () async {
    final storage = await _seeded();
    final adapter = _FailingAdapter(connectionError: true);
    final interceptor = _RefreshingInterceptor(storage, _dioWith(adapter));
    final handler = _SpyErrorHandler();

    interceptor.onError(_unauthorized(), handler);
    await handler.terminalCall;

    // Offline-first: a dropped 3G request must never sign a teacher out
    // mid-lesson. Over-reaching here would be worse than the bug being fixed.
    expect(await storage.read(key: nativeSessionPersistKey()), _adapterSession);
  });

  test('a 500 on the retry also keeps the session intact', () async {
    final storage = await _seeded();
    final adapter = _FailingAdapter(statusCode: 500);
    final interceptor = _RefreshingInterceptor(storage, _dioWith(adapter));
    final handler = _SpyErrorHandler();

    interceptor.onError(_unauthorized(), handler);
    await handler.terminalCall;

    // A server fault says nothing about the caller's authorization.
    expect(await storage.read(key: nativeSessionPersistKey()), _adapterSession);
  });
}
