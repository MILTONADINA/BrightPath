import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../monitoring/sentry_service.dart';

// ---------------------------------------------------------------------------
// Auth interceptor — attaches JWT and handles 401 token refresh
// ---------------------------------------------------------------------------

class AuthInterceptor extends Interceptor {
  final FlutterSecureStorage _storage;
  final Dio _dio;

  AuthInterceptor(this._storage, this._dio);

  @override
  void onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    final token = await _storage.read(key: 'access_token');
    if (token != null) {
      options.headers['Authorization'] = 'Bearer $token';
    }
    handler.next(options);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) async {
    // Only attempt refresh on 401 responses that have not already been retried.
    // The 'retried' flag in requestOptions.extra prevents infinite retry loops.
    if (err.response?.statusCode == 401 &&
        !err.requestOptions.extra.containsKey('retried')) {
      try {
        final authResponse =
            await Supabase.instance.client.auth.refreshSession();
        final newToken = authResponse.session?.accessToken;

        if (newToken != null) {
          // Persist the refreshed access token for subsequent requests.
          await _storage.write(key: 'access_token', value: newToken);

          // Also persist the new refresh token if Supabase rotated it.
          final newRefreshToken = authResponse.session?.refreshToken;
          if (newRefreshToken != null) {
            await _storage.write(
                key: 'refresh_token', value: newRefreshToken,);
          }

          // Attach the new token and mark the request as a retry so that a
          // second 401 (e.g. server-side token revocation) does not loop.
          err.requestOptions.headers['Authorization'] = 'Bearer $newToken';
          err.requestOptions.extra['retried'] = true;

          // Re-execute the original request with the refreshed credentials.
          final retryResponse = await _dio.fetch<dynamic>(err.requestOptions);
          return handler.resolve(retryResponse);
        }
      } catch (_) {
        // Refresh session failed (refresh token expired or revoked).
        // Sign out to clear local auth state; the auth stream will redirect
        // the user to the login screen.
        await Supabase.instance.client.auth.signOut();
      }
    }

    // Capture server errors (5xx) to Sentry for observability
    if (err.response != null &&
        err.response!.statusCode != null &&
        err.response!.statusCode! >= 500) {
      SentryService.captureException(
        err,
        stackTrace: err.stackTrace,
        extras: {
          'url': err.requestOptions.uri.toString(),
          'method': err.requestOptions.method,
          'status': err.response?.statusCode,
        },
      );
    }

    handler.next(err);
  }
}
