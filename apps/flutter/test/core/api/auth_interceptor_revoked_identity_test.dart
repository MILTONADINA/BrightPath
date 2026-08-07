// R100: a revoked identity survived locally.
//
// On a 401 the interceptor refreshes and retries once. If the REFRESH itself is
// impossible it clears local auth — correct. But when refresh SUCCEEDS and the
// retried request is rejected AGAIN, the failure was swallowed by a bare
// `catch (_)` and nothing was cleared.
//
// That is exactly the archived/suspended/disabled-profile case: Supabase still
// mints a valid token because it knows nothing about the app-level revocation,
// so refresh succeeds and the backend rejects the retry. The user stayed
// "signed in" locally, keeping their roles and their cached roster, grade,
// timetable and clinic data readable — this app is offline-first, so that
// cached data is the real exposure, not the dead token.
//
// The fix must NOT over-reach: `catch (_)` also caught connectivity failures,
// and signing a teacher out because one 3G request dropped would destroy the
// offline workflows the product exists for. Only a 401 on the retry is
// terminal.

import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/auth_interceptor.dart';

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
  _FailingAdapter({this.statusCode, this.connectionError = false});

  final int? statusCode;
  final bool connectionError;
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
      Uint8List(0),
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

  @override
  void next(DioException error) => nextError = error;

  @override
  void resolve(Response<dynamic> response) => resolvedResponse = response;

  @override
  void reject(
    DioException error, [
    bool callFollowingErrorInterceptor = false,
  ]) =>
      rejectedError = error;
}

Future<FakeSecureStorage> _seeded() async {
  final storage = FakeSecureStorage();
  await storage.write(key: 'access_token', value: 'stale');
  await storage.write(key: 'refresh_token', value: 'refresh');
  return storage;
}

void main() {
  test('a retry rejected with 401 clears the revoked local session', () async {
    final storage = await _seeded();
    final adapter = _FailingAdapter(statusCode: 401);
    final interceptor = _RefreshingInterceptor(storage, _dioWith(adapter));
    final handler = _SpyErrorHandler();

    interceptor.onError(_unauthorized(), handler);
    await Future<void>.delayed(const Duration(milliseconds: 50));

    expect(adapter.fetchCount, 1, reason: 'the retry must be attempted');
    // Pre-fix both of these survived, leaving a revoked user signed in with
    // their cached tenant data still reachable.
    expect(await storage.read(key: 'access_token'), isNull);
    expect(await storage.read(key: 'refresh_token'), isNull);
  });

  test('a retry lost to CONNECTIVITY keeps the session intact', () async {
    final storage = await _seeded();
    final adapter = _FailingAdapter(connectionError: true);
    final interceptor = _RefreshingInterceptor(storage, _dioWith(adapter));
    final handler = _SpyErrorHandler();

    interceptor.onError(_unauthorized(), handler);
    await Future<void>.delayed(const Duration(milliseconds: 50));

    // Offline-first: a dropped 3G request must never sign a teacher out
    // mid-lesson. Over-reaching here would be worse than the bug being fixed.
    expect(await storage.read(key: 'access_token'), isNotNull);
    expect(await storage.read(key: 'refresh_token'), isNotNull);
  });

  test('a 500 on the retry also keeps the session intact', () async {
    final storage = await _seeded();
    final adapter = _FailingAdapter(statusCode: 500);
    final interceptor = _RefreshingInterceptor(storage, _dioWith(adapter));
    final handler = _SpyErrorHandler();

    interceptor.onError(_unauthorized(), handler);
    await Future<void>.delayed(const Duration(milliseconds: 50));

    // A server fault says nothing about the caller's authorization.
    expect(await storage.read(key: 'access_token'), isNotNull);
  });
}
