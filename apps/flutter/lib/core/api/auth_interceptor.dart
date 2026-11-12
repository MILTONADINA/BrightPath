import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../auth/native_session_authority.dart';
import '../auth/sync_session_fence.dart';
import '../monitoring/sentry_service.dart';
import '../offline/sync_replay_scope.dart';
import 'auth_retry_identity_signal.dart';
import 'auth_session_clear.dart';
import 'native_session_refresh.dart';
import 'replay_policy_guard.dart';

// ---------------------------------------------------------------------------
// Auth interceptor — the authenticated NestJS transport. FR-022: it obtains
// credentials ONLY from the native session authority, never from storage keys.
// ---------------------------------------------------------------------------

class AuthInterceptor extends Interceptor {
  final FlutterSecureStorage _storage;
  final Dio _dio;
  final NativeSessionAuthority _authority;

  /// Concurrent 401s on this interceptor share one refresh result. This avoids
  /// redundant rotations here; it is not coordination across other clients or
  /// engines, and provider reuse tolerance cannot replace that coordination.
  Future<String?>? _refreshing;

  AuthInterceptor(
    this._storage,
    this._dio, {
    NativeSessionRefresh? sessionRefresh,
    NativeSessionAuthority? authority,
  }) : _authority = authority ??
            (sessionRefresh == null
                ? NativeSessionAuthority.forStorage(_storage)
                : NativeSessionAuthority(_storage, refresher: sessionRefresh));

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
      // FR-011: record the bound intent and owner before send, so a 401
      // re-fetch is allowed only for this unchanged binding.
      options.extra[syncReplayBindingExtraKey] = SyncReplayBinding(
        operationId: replayScope.operationId,
        idempotencyKey: options.headers['Idempotency-Key'] as String?,
        principal: replayScope.userId,
        tenant: replayScope.tenantId,
      );
    }
    // The bearer goes only to the configured NestJS origin; an absolute URL to
    // any other host (e.g. a storage capability) never receives it.
    final token = _isNestTransport(options)
        ? await _authority.accessTokenForTransport()
        : null;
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
        _isNestTransport(err.requestOptions) &&
        !err.requestOptions.extra.containsKey('retried')) {
      String? newToken;
      try {
        newToken = await _coalescedRefresh();
      } catch (_) {
        // No proof of revocation: retain local identity and the original 401.
        // The sync drain pauses on 401 without consuming the intent's budget.
        handler.next(err.copyWith(error: const SessionRefreshUnavailable()));
        return;
      }
      if (newToken != null) {
        // FR-011: the 401 may follow a committed effect. Re-fetch only a safe
        // method or the bound sync intent; otherwise the caller reconciles.
        if (!await _mayRefetch(err.requestOptions)) {
          handler.next(err);
          return;
        }
        // Attach the new token and mark the request as a retry so that a
        // second 401 (e.g. server-side token revocation) does not loop.
        err.requestOptions.headers['Authorization'] = 'Bearer $newToken';
        err.requestOptions.extra['retried'] = true;
        try {
          // Re-execute the original request with the refreshed credentials.
          final retryResponse = await _dio.fetch<dynamic>(err.requestOptions);
          return handler.resolve(retryResponse);
        } on DioException catch (retryErr) {
          // A bare 401 is ambiguous: the backend also emits it when database
          // access prevents profile/session verification. Destroy local auth
          // only when the response explicitly identifies revocation/lockout.
          if (isConfirmedIdentityRevocation(retryErr.response)) {
            await clearLocalAuthSession(_storage, authority: _authority);
          }
        } catch (_) {
          // Non-Dio failure — propagate without touching the session.
        }
      } else {
        // No usable refresh credential or an explicit provider rejection.
        await clearLocalAuthSession(_storage, authority: _authority);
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
          'method': err.requestOptions.method,
          'status': err.response?.statusCode,
        },
      );
    }

    handler.next(err);
  }

  /// FR-011 decision after a successful refresh. A generated policy cannot
  /// bind yet: native session generation awaits its ADR, so current is null
  /// and such a request fails closed.
  Future<bool> _mayRefetch(RequestOptions options) async {
    final sync = options.extra[syncReplayBindingExtraKey];
    final policy = options.extra[replayPolicyExtraKey];
    final original = options.extra[replayBindingExtraKey];
    return decideClientReplay(
          trigger: ClientReplayTrigger.http401,
          method: options.method,
          policy: policy is ClientReplayPolicy ? policy : null,
          original: original is ReplayBinding ? original : null,
          syncOriginal: sync is SyncReplayBinding ? sync : null,
          syncCurrent: sync is SyncReplayBinding
              ? SyncReplayBinding(
                  operationId: sync.operationId,
                  idempotencyKey: options.headers['Idempotency-Key'] as String?,
                  principal: await _storage.read(key: syncUserIdKey),
                  tenant: await _storage.read(key: syncTenantIdKey),
                )
              : null,
        ) ==
        ReplayVerdict.replay;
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

  /// Null means no usable credential or explicit provider rejection. A failed
  /// or indeterminate refresh throws; it must never cause local sign-out.
  /// Coalescing here is per interceptor, not cross-engine serialization.
  @protected
  @visibleForTesting
  Future<String?> refreshAccessToken() => _authority.refresh();

  /// Relative paths resolve against this client's configured NestJS base; an
  /// absolute target must share that base's scheme, host and port.
  bool _isNestTransport(RequestOptions options) {
    final target = options.uri;
    if (!target.hasAuthority) return true;
    final base = Uri.tryParse(_dio.options.baseUrl);
    return base != null &&
        base.hasAuthority &&
        target.scheme == base.scheme &&
        target.host == base.host &&
        target.port == base.port;
  }
}
