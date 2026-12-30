import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../auth/native_session_authority.dart';
import '../auth/refresh_only_session.dart';
import '../auth/sync_session_fence.dart';
import '../monitoring/sentry_service.dart';
import '../network/authenticated_redirect_follow.dart';
import 'auth_replay_scope_binding.dart';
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

  /// ADR-012 4.1 (F1): the interceptor never constructs an authority; it
  /// resolves the per-isolate one for its storage (or the injected one).
  AuthInterceptor(
    this._storage,
    this._dio, {
    NativeSessionAuthority? authority,
  }) : _authority = authority ?? NativeSessionAuthority.forStorage(_storage);

  @override
  void onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    bindSyncReplayScope(options);
    // Redirects are decided here (ADR-012 4.6), never by dart:io, whose
    // header handling differs by SDK version.
    options.followRedirects = false;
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

  /// A 3xx reaches here only when a caller accepts it as a response.
  @override
  void onResponse(
    Response<dynamic> response,
    ResponseInterceptorHandler handler,
  ) async {
    if (await followRedirectOnResponse(_dio, response, handler)) return;
    handler.next(response);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) async {
    // Default validateStatus rejects a 3xx as badResponse; follow it or pass on.
    if (await followRedirectOnError(_dio, err, handler)) return;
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

  /// FR-011 decision after a successful refresh. The sync binding's current
  /// generation is read from the custody entry (ADR-012 F5): a refresh keeps
  /// it, a re-login changes it, an unreadable entry yields none (fail closed).
  /// A generated policy cannot bind yet (current is null): it fails closed.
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
                  sessionGeneration: await persistedSessionGeneration(_storage),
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
