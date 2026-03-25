import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../api/api_client.dart';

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
int _compareSemver(String a, String b) {
  int _part(String v, int idx) {
    final parts = v.split('.');
    if (idx >= parts.length) return 0;
    return int.tryParse(parts[idx]) ?? 0;
  }

  for (var i = 0; i < 3; i++) {
    final diff = _part(a, i) - _part(b, i);
    if (diff != 0) return diff.sign;
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

class UpdateChecker {
  final ApiClient _api;

  static const String _cacheKey = 'update_checker_last_result';
  static const String _cacheTimeKey = 'update_checker_last_checked_at';
  static const Duration _checkInterval = Duration(hours: 1);

  UpdateChecker(this._api);

  /// Checks the backend for a newer / minimum required version.
  ///
  /// - Caches the last result and skips the network call if we checked less
  ///   than [_checkInterval] ago.
  /// - On network failure: returns [UpdateStatus.upToDate] so the app does
  ///   not block users when the server is unreachable.
  Future<UpdateCheckState> check() async {
    final packageInfo = await PackageInfo.fromPlatform();
    // Strip build-number suffix (e.g. "1.2.3+42" → "1.2.3")
    final appVersion = packageInfo.version.split('+').first;

    final prefs = await SharedPreferences.getInstance();

    // ---- Cache check -------------------------------------------------------
    final lastCheckedMs = prefs.getInt(_cacheTimeKey);
    if (lastCheckedMs != null) {
      final lastChecked = DateTime.fromMillisecondsSinceEpoch(lastCheckedMs);
      if (DateTime.now().difference(lastChecked) < _checkInterval) {
        final cached = prefs.getString(_cacheKey);
        if (cached != null) {
          try {
            final result = VersionCheckResult.fromJson(
              jsonDecode(cached) as Map<String, dynamic>,
            );
            return _evaluate(appVersion, result);
          } catch (_) {
            // Corrupt cache — fall through to network call.
          }
        }
      }
    }

    // ---- Network call ------------------------------------------------------
    final platform = _detectPlatform();
    try {
      final response = await _api.get<Map<String, dynamic>>(
        '/app/version-check',
        queryParameters: {
          'platform': platform,
          'currentVersion': appVersion,
        },
      );

      final data = response.data;
      if (data == null) {
        return UpdateCheckState(status: UpdateStatus.upToDate, appVersion: appVersion);
      }

      final result = VersionCheckResult.fromJson(data);

      // Persist in cache
      await prefs.setString(_cacheKey, jsonEncode({
        'currentVersion': result.currentVersion,
        'minimumVersion': result.minimumVersion,
        'updateUrl': result.updateUrl,
        'isForceUpdate': result.isForceUpdate,
      }));
      await prefs.setInt(_cacheTimeKey, DateTime.now().millisecondsSinceEpoch);

      return _evaluate(appVersion, result);
    } catch (e) {
      debugPrint('[UpdateChecker] Version check failed (non-blocking): $e');
      return UpdateCheckState(status: UpdateStatus.upToDate, appVersion: appVersion);
    }
  }

  UpdateCheckState _evaluate(String appVersion, VersionCheckResult result) {
    // Is our version below the hard minimum?
    if (_compareSemver(appVersion, result.minimumVersion) < 0) {
      return UpdateCheckState(
        status: UpdateStatus.forceUpdate,
        appVersion: appVersion,
        result: result,
      );
    }

    // Is there a newer version available?
    if (_compareSemver(appVersion, result.currentVersion) < 0) {
      return UpdateCheckState(
        status: UpdateStatus.optionalUpdate,
        appVersion: appVersion,
        result: result,
      );
    }

    return UpdateCheckState(
      status: UpdateStatus.upToDate,
      appVersion: appVersion,
      result: result,
    );
  }

  String _detectPlatform() {
    if (defaultTargetPlatform == TargetPlatform.android) return 'android';
    if (defaultTargetPlatform == TargetPlatform.iOS) return 'ios';
    if (defaultTargetPlatform == TargetPlatform.windows) return 'windows';
    if (defaultTargetPlatform == TargetPlatform.macOS) return 'macos';
    return 'unknown';
  }
}

// ---------------------------------------------------------------------------
// Riverpod providers
// ---------------------------------------------------------------------------

final updateCheckerProvider = Provider<UpdateChecker>((ref) {
  return UpdateChecker(ref.watch(apiClientProvider));
});

/// Resolved once on app start.  The UI can watch this to conditionally show
/// update dialogs before the main shell is shown.
final updateCheckStateProvider = FutureProvider<UpdateCheckState>((ref) {
  return ref.watch(updateCheckerProvider).check();
});
