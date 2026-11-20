import 'dart:async';

import 'package:dio/dio.dart';

import '../../offline/offline_envelope_contract.dart' show isReachable;
import '../api/api_client.dart';
import '../auth/sync_session_fence.dart';

/// Feature 39 FR-002 (BP-BLUEPRINT-0017-001): reachability for queued writes.
///
/// Interface connectivity is only a hint. The online verdict that decides
/// whether a write goes to the server or to the local outbox comes from one
/// bounded request through the AUTHENTICATED NestJS transport (the same
/// [ApiClient] Dio with its auth interceptor). An unauthenticated `/health`
/// answer proves only that some server answered, not that this principal's
/// session can reach the business API, so it never decides queueing.

/// Authenticated read used as the probe. Working label until the operation
/// catalogue (LB-09) assigns a dedicated probe operation (open question).
const String kAuthenticatedProbePath = '/users/me/profile';

/// Upper bound for a single probe; a slower answer counts as unreachable.
const Duration kAuthenticatedProbeTimeout = Duration(seconds: 6);

/// One authenticated probe. Returns the HTTP status the server answered with,
/// or null when no answer arrived (no route, TLS failure, timeout).
typedef AuthenticatedProbe = Future<int?> Function(Duration timeout);

/// Monotonic elapsed-time source; tests inject a fake.
typedef ElapsedClock = Stopwatch Function();

Stopwatch _startStopwatch() => Stopwatch()..start();

/// Runs [probe] once within [timeout] and applies the FR-002 rule: reachable
/// only when a 2xx answer arrived in time. A 401/403 is an answer from the
/// server but proves no authenticated reachability, so it is NOT online.
Future<bool> probeAuthenticatedReachability(
  AuthenticatedProbe probe, {
  Duration timeout = kAuthenticatedProbeTimeout,
  ElapsedClock clock = _startStopwatch,
}) async {
  final watch = clock();
  int? status;
  try {
    // Re-wrap as Future<int?>: a probe closure may return a Future<int> at
    // runtime, whose onTimeout cannot yield null (runtime covariance error).
    Future<int?> attempt() async => await probe(timeout);
    status = await attempt().timeout(timeout, onTimeout: () => null);
  } catch (_) {
    status = null;
  }
  return isReachable(
    authenticatedStatus: status,
    elapsed: watch.elapsed,
    timeout: timeout,
  );
}

/// True when a signed-in principal is known. Without one there is nothing
/// to authenticate, so the probe is not sent (no refresh storm while signed
/// out) and the verdict is unreachable.
bool _hasSignedInPrincipal() {
  if (!SyncSessionFence.hasKnownSessionScope) return true; // not yet fenced
  return SyncSessionFence.userId != null && SyncSessionFence.tenantId != null;
}

/// Production probe: a timed GET through the authenticated [ApiClient].
AuthenticatedProbe apiClientAuthenticatedProbe(
  ApiClient api, {
  bool Function() hasPrincipal = _hasSignedInPrincipal,
}) {
  return (Duration timeout) async {
    if (!hasPrincipal()) return null;
    try {
      final response = await api.dio.get<void>(
        kAuthenticatedProbePath,
        options: Options(
          sendTimeout: timeout,
          receiveTimeout: timeout,
          // Never parse the profile: the probe needs the status only.
          responseType: ResponseType.plain,
        ),
      );
      return response.statusCode;
    } on DioException catch (e) {
      // An HTTP answer (401, 403, 5xx) is a status, never "reachable".
      return e.response?.statusCode;
    }
  };
}

/// Adapter to the connectivity monitor's `HealthPing` shape: interface
/// presence only triggers this probe; the probe alone decides online.
Future<bool> Function(Duration timeout) authenticatedPing(
  AuthenticatedProbe probe,
) {
  return (Duration timeout) =>
      probeAuthenticatedReachability(probe, timeout: timeout);
}
