import 'package:dio/dio.dart';

import '../sync_retry_policy.dart';

/// Fallback wait when a `429` carries no usable future `Retry-After`: the
/// client still refuses to retry immediately, so it can never hot-loop.
const rateLimitFallbackSeconds = 60;

/// Feature 69 FR-012 (BP-BLUEPRINT-0672-001, BP-BLUEPRINT-0678-001) on the
/// native client.
///
/// The server owns the preload/package/renewal quota (shared
/// `PostgresThrottlerStorage`, per verified principal and per registered
/// device). The client's duty is to treat its `429` + `Retry-After` as
/// authoritative: an operation inside that window is not sent at all, so the
/// phone cannot hot-loop, and the refusal is never read as lost authority, so
/// the lease is never locked or dropped for it.
///
/// One instance is one registered device scope: entries are keyed by the
/// verified principal so a second principal on a shared phone is unaffected,
/// and nothing is persisted or synced, so a deadline can never leak to
/// another principal, another device or another install.
class RateLimitDeferral {
  RateLimitDeferral({
    this.deviceScope = installDeviceScope,
    DateTime Function()? wallClock,
  }) : _wall = wallClock ?? DateTime.now;

  /// Default scope: one install is one device registration. A reinstall
  /// starts a new ledger, so a stale deadline never outlives the install.
  static const installDeviceScope = 'native-install';

  final String deviceScope;
  final DateTime Function() _wall;
  final Map<String, int> _untilMs = {};

  /// Stable key of one verified principal on this device scope.
  String keyFor(String principalId) => '${principalId.length}:$principalId'
      '|${deviceScope.length}:$deviceScope';

  /// Whole seconds still to wait, or null when the principal may send now.
  int? waitSeconds(String principalId) {
    final key = keyFor(principalId);
    final until = _untilMs[key];
    if (until == null) return null;
    final nowMs = _wall().millisecondsSinceEpoch;
    if (until <= nowMs) {
      _untilMs.remove(key);
      return null;
    }
    return ((until - nowMs) / 1000).ceil();
  }

  /// Records the server deadline of a `429` answer for [principalId].
  /// Returns true when [failure] is a rate limit and the principal is now
  /// deferred. A later, longer deadline wins; a shorter one never shortens an
  /// active deferral.
  bool recordFailure(String principalId, DioException failure) {
    final response = failure.response;
    if (response == null || response.statusCode != 429) return false;
    final now = _wall();
    final nowMs = now.millisecondsSinceEpoch;
    final parsed = SyncRetryPolicy.retryAfterAt(response.headers, now: now);
    final deadline = parsed != null && parsed > nowMs
        ? parsed
        : nowMs + rateLimitFallbackSeconds * Duration.millisecondsPerSecond;
    final key = keyFor(principalId);
    final current = _untilMs[key];
    if (current == null || deadline > current) _untilMs[key] = deadline;
    return true;
  }

  /// Drops [principalId]'s deferral (sign-out, revocation or a fresh device
  /// registration never inherits a stale server deadline).
  void clear(String principalId) => _untilMs.remove(keyFor(principalId));
}
