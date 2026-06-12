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
      final newToken = await _refreshAccessToken();
      if (newToken != null) {
        // Attach the new token and mark the request as a retry so that a
        // second 401 (e.g. server-side token revocation) does not loop.
        err.requestOptions.headers['Authorization'] = 'Bearer $newToken';
        err.requestOptions.extra['retried'] = true;
        try {
          // Re-execute the original request with the refreshed credentials.
          final retryResponse = await _dio.fetch<dynamic>(err.requestOptions);
          return handler.resolve(retryResponse);
        } catch (_) {
          // Retry itself failed — fall through to propagate the error.
        }
      } else {
        // Refresh impossible (refresh token expired/revoked, or no token).
        // Clear local auth so the next foreground launch redirects to login;
        // SDK signOut is best-effort (it is unavailable in a background isolate).
        await _storage.delete(key: 'access_token');
        await _storage.delete(key: 'refresh_token');
        try {
          await Supabase.instance.client.auth.signOut();
        } catch (_) {
          // Supabase not initialized in this isolate — local clear suffices.
        }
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

  /// Refresh the access token, persisting the rotated tokens. Returns the new
  /// access token, or null if refresh is impossible.
  ///
  /// Foreground requests use the Supabase SDK so its in-memory session/auth
  /// stream stay coherent. In a background WorkManager isolate, `Supabase
  /// .instance` is NOT initialized (initialize() only runs in main()), so the
  /// SDK call throws — we then fall back to a raw HTTP refresh that needs no
  /// SDK, so an expired token can still be refreshed while the app is killed
  /// instead of burning the offline op's retry budget (audit MED-8).
  Future<String?> _refreshAccessToken() async {
    try {
      final res = await Supabase.instance.client.auth.refreshSession();
      final token = res.session?.accessToken;
      if (token != null) {
        await _storage.write(key: 'access_token', value: token);
        final refresh = res.session?.refreshToken;
        if (refresh != null) {
          await _storage.write(key: 'refresh_token', value: refresh);
        }
        return token;
      }
    } catch (_) {
      // SDK unavailable (background isolate) or SDK refresh failed — fall back.
    }
    return _refreshViaRawHttp();
  }

  /// Isolate-safe refresh: POST the stored refresh token to the Supabase token
  /// endpoint directly (no SDK). Uses a bare Dio (NOT _dio) to avoid recursing
  /// through this interceptor. The Supabase URL + anon key are compile-time
  /// constants, so they resolve in any isolate.
  Future<String?> _refreshViaRawHttp() async {
    final refreshToken = await _storage.read(key: 'refresh_token');
    if (refreshToken == null) return null;
    const supabaseUrl = String.fromEnvironment(
      'SUPABASE_URL',
      defaultValue: 'https://goyccjlekcczyyjipcqx.supabase.co',
    );
    const anonKey =
        String.fromEnvironment('SUPABASE_ANON_KEY', defaultValue: '');
    try {
      final resp = await Dio().post<Map<String, dynamic>>(
        '$supabaseUrl/auth/v1/token?grant_type=refresh_token',
        data: {'refresh_token': refreshToken},
        options: Options(
          headers: {'apikey': anonKey, 'Content-Type': 'application/json'},
        ),
      );
      final data = resp.data;
      final newAccess = data?['access_token'] as String?;
      final newRefresh = data?['refresh_token'] as String?;
      if (newAccess != null) {
        await _storage.write(key: 'access_token', value: newAccess);
        if (newRefresh != null) {
          await _storage.write(key: 'refresh_token', value: newRefresh);
        }
        return newAccess;
      }
    } catch (_) {
      // Refresh token revoked/expired or network error — refresh impossible.
    }
    return null;
  }
}
