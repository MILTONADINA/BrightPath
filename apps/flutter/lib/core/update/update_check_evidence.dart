import 'dart:convert';

import 'update_checker_cache.dart';
import 'update_types.dart';

/// Raised when the version check could not establish whether this build is
/// still supported.
///
/// INV-TRUTH-001: "unknown" must not be reported as the affirmative fact
/// `UpdateStatus.upToDate`. That value is indistinguishable from the one a
/// genuinely current build produces, so an unreachable or 500-ing version
/// endpoint silently collapsed the mandatory force-update gate — a build below
/// `minimumVersion` reported itself current and the app let the user straight
/// in.
class VersionCheckUnavailable implements Exception {
  /// The failure that prevented the check (a transport error, or a null body).
  final Object reason;

  const VersionCheckUnavailable(this.reason);

  @override
  String toString() => 'Version check unavailable: $reason';
}

/// The last version-check answer this device stored, or null if there is none
/// (or it is unreadable).
///
/// Read WITHOUT the freshness window on the failure path on purpose: a stale
/// answer is still real evidence, and `minimumVersion` only ever moves up, so a
/// build below the last known minimum is below the current minimum too. That
/// keeps the force-update gate standing through an outage instead of turning
/// every outage into a bypass.
Future<VersionCheckResult?> readCachedVersionCheck(
  UpdateCheckerCache cache,
) async {
  try {
    final cached = await cache.readJson();
    if (cached == null) return null;
    return VersionCheckResult.fromJson(
      jsonDecode(cached) as Map<String, dynamic>,
    );
  } catch (_) {
    // A corrupt cache is no evidence at all — the caller falls through to the
    // network, and then to VersionCheckUnavailable.
    return null;
  }
}
