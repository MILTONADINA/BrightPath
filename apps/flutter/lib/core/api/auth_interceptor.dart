import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../monitoring/sentry_service.dart';
import '../offline/sync_replay_scope.dart';
import 'auth_session_clear.dart';

// ---------------------------------------------------------------------------
// Auth interceptor — attaches JWT and handles 401 token refresh
// ---------------------------------------------------------------------------

class AuthInterceptor extends Interceptor {
  final FlutterSecureStorage _storage;
  final Dio _dio;

  /// Single in-flight refresh shared by all concurrent 401s. Supabase rotates
  /// refresh tokens, so firing N parallel refreshes would invalidate all but
  /// one — the losers would null out and clear the user's session. By holding
  /// one shared Future, concurrent 401s await the same refresh and reuse its
  /// result instead of racing.
  Future<String?>? _refreshing;

  AuthInterceptor(this._storage, this._dio);

  @override
  void onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    final replayScope = currentSyncReplayScope;
    if (replayScope != null) {
      // A lost response must replay under the same durable operation key, not
      // re-apply an old create over a newer server correction.
      // Upload reservations are expiring capabilities, not durable mutations;
      // caching one for 24h would make an expired presign impossible to renew.
      if (!options.path.endsWith('/files/upload-url')) {
        options.headers['Idempotency-Key'] = replayScope.operationId;
      }
      // RolesGuard compares X-Tenant-ID with the JWT-derived tenant. Without
      // this binding, a tenant change after claim could commit old-school work
      // into the new school because replay payloads intentionally omit tenant_id.
      if (replayScope.tenantId.isNotEmpty) {
        options.headers['X-Tenant-ID'] = replayScope.tenantId;
      }
      // The backend must also validate this against JWT.sub to close the rarer
      // same-tenant account-switch race; see the audit's cross-scope follow-up.
      if (replayScope.userId.isNotEmpty) {
        options.headers['X-Sync-User-ID'] = replayScope.userId;
      }
    }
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
      final newToken = await _coalescedRefresh();
      if (newToken != null) {
        // Attach the new token and mark the request as a retry so that a
        // second 401 (e.g. server-side token revocation) does not loop.
        err.requestOptions.headers['Authorization'] = 'Bearer $newToken';
        err.requestOptions.extra['retried'] = true;
        try {
          // Re-execute the original request with the refreshed credentials.
          final retryResponse = await _dio.fetch<dynamic>(err.requestOptions);
          return handler.resolve(retryResponse);
        } on DioException catch (retryErr) {
          // A FRESH token rejected again is terminal: the identity is revoked
          // (archived/suspended/disabled profile), not the token. Previously
          // this fell through silently, leaving a revoked user "signed in" with
          // their roles and cached roster/grade/clinic data still readable.
          //
          // Only a 401 is terminal. A connectivity failure must NOT sign anyone
          // out — this app is offline-first, and dropping the session on a lost
          // 3G request would destroy the workflows it exists to support.
          if (retryErr.response?.statusCode == 401) {
            await clearLocalAuthSession(_storage);
          }
        } catch (_) {
          // Non-Dio failure — propagate without touching the session.
        }
      } else {
        // Refresh impossible (refresh token expired/revoked, or no token).
        await clearLocalAuthSession(_storage);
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

  /// Serialize refresh across concurrent 401s. The first caller installs the
  /// shared in-flight Future; every other caller awaits and reuses its result.
  /// We clear `_refreshing` once it settles so a *later* (genuinely new) 401
  /// can refresh again — but only after the current rotation has fully resolved.
  Future<String?> _coalescedRefresh() {
    return _refreshing ??= refreshAccessToken().whenComplete(() {
      _refreshing = null;
    });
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
  ///
  /// Always invoked through [_coalescedRefresh], so it never runs concurrently
  /// with itself. `@visibleForTesting` so a subclass can count invocations.
  @protected
  @visibleForTesting
  Future<String?> refreshAccessToken() async {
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
