// ---------------------------------------------------------------------------
// Domain model
// ---------------------------------------------------------------------------

/// Result returned by GET /api/v1/app/version-check
class VersionCheckResult {
  final String currentVersion;
  final String minimumVersion;
  final String updateUrl;
  final bool isForceUpdate;

  const VersionCheckResult({
    required this.currentVersion,
    required this.minimumVersion,
    required this.updateUrl,
    required this.isForceUpdate,
  });

  factory VersionCheckResult.fromJson(Map<String, dynamic> json) {
    return VersionCheckResult(
      currentVersion: json['currentVersion'] as String,
      minimumVersion: json['minimumVersion'] as String,
      updateUrl: json['updateUrl'] as String,
      isForceUpdate: json['isForceUpdate'] as bool? ?? false,
    );
  }
}

/// High-level outcome communicated to the UI layer.
enum UpdateStatus {
  /// App is up-to-date — no dialog needed.
  upToDate,

  /// A newer version exists but this one still works.
  optionalUpdate,

  /// App version is below the minimum; must update to continue.
  forceUpdate,
}

class UpdateCheckState {
  final UpdateStatus status;
  final VersionCheckResult? result;
  final String appVersion;

  const UpdateCheckState({
    required this.status,
    required this.appVersion,
    this.result,
  });
}

// ---------------------------------------------------------------------------
// Version comparison helper
// ---------------------------------------------------------------------------

/// Compares two semver strings (major.minor.patch).
/// Returns -1, 0, or 1 — analogous to `Comparable.compareTo`.
int compareSemver(String a, String b) {
  int part(String v, int idx) {
    final parts = v.split('.');
    if (idx >= parts.length) return 0;
    return int.tryParse(parts[idx]) ?? 0;
  }

  for (var i = 0; i < 3; i++) {
    final diff = part(a, i) - part(b, i);
    if (diff != 0) return diff.sign;
  }
  return 0;
}
