import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../api/api_client.dart';
import 'update_types.dart';

// Re-export the domain types so callers importing update_checker.dart keep
// seeing UpdateStatus, UpdateCheckState, and VersionCheckResult.
export 'update_types.dart'
    show UpdateStatus, UpdateCheckState, VersionCheckResult;

// ---------------------------------------------------------------------------
// DI typedefs — let tests inject fakes without touching platform channels.
// ---------------------------------------------------------------------------

/// Returns the current app version, e.g. "1.2.3+42".
typedef VersionProvider = Future<String> Function();

/// Storage abstraction for caching the last version-check result.
abstract class UpdateCheckerCache {
  Future<String?> readJson();
  Future<int?> readTimestamp();
  Future<void> write(String json, int timestampMs);
}

/// Posts to the version-check endpoint. Returns null on transport failure;
/// `check()` treats that as "up to date" so the app never blocks on outage.
typedef VersionCheckFetch = Future<Map<String, dynamic>?> Function(
    String platform, String currentVersion,);

/// Names the current target platform — defaults to a reading of
/// [defaultTargetPlatform], but tests can swap a fixed value.
typedef PlatformLabel = String Function();

class _SharedPreferencesCache implements UpdateCheckerCache {
  static const String _cacheKey = 'update_checker_last_result';
  static const String _cacheTimeKey = 'update_checker_last_checked_at';

  @override
  Future<String?> readJson() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_cacheKey);
  }

  @override
  Future<int?> readTimestamp() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getInt(_cacheTimeKey);
  }

  @override
  Future<void> write(String json, int timestampMs) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_cacheKey, json);
    await prefs.setInt(_cacheTimeKey, timestampMs);
  }
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

class UpdateChecker {
  final VersionProvider _versionProvider;
  final UpdateCheckerCache _cache;
  final VersionCheckFetch _fetch;
  final PlatformLabel _platform;

  static const Duration _checkInterval = Duration(hours: 1);

  /// Production constructor: wires in package_info_plus, SharedPreferences,
  /// and an [ApiClient] from Riverpod.
  UpdateChecker(ApiClient api)
      : _versionProvider = (() async => (await PackageInfo.fromPlatform()).version),
        _cache = _SharedPreferencesCache(),
        _fetch = ((platform, currentVersion) async {
          final response = await api.get<Map<String, dynamic>>(
            '/app/version-check',
            queryParameters: {
              'platform': platform,
              'currentVersion': currentVersion,
            },
          );
          return response.data;
        }),
        _platform = _defaultPlatformLabel;

  /// Test-only constructor with explicit dependencies.
  @visibleForTesting
  UpdateChecker.withDeps({
    required VersionProvider versionProvider,
    required UpdateCheckerCache cache,
    required VersionCheckFetch fetch,
    required PlatformLabel platform,
  })  : _versionProvider = versionProvider,
        _cache = cache,
        _fetch = fetch,
        _platform = platform;

  static String _defaultPlatformLabel() {
    if (defaultTargetPlatform == TargetPlatform.android) return 'android';
    if (defaultTargetPlatform == TargetPlatform.iOS) return 'ios';
    if (defaultTargetPlatform == TargetPlatform.windows) return 'windows';
    if (defaultTargetPlatform == TargetPlatform.macOS) return 'macos';
    return 'unknown';
  }

  /// Checks the backend for a newer / minimum required version.
  ///
  /// - Caches the last result and skips the network call if we checked less
  ///   than [_checkInterval] ago.
  /// - On network failure: returns [UpdateStatus.upToDate] so the app does
  ///   not block users when the server is unreachable.
  Future<UpdateCheckState> check() async {
    final version = await _versionProvider();
    // Strip build-number suffix (e.g. "1.2.3+42" → "1.2.3")
    final appVersion = version.split('+').first;

    // ---- Cache check -------------------------------------------------------
    final lastCheckedMs = await _cache.readTimestamp();
    if (lastCheckedMs != null) {
      final lastChecked = DateTime.fromMillisecondsSinceEpoch(lastCheckedMs);
      if (DateTime.now().difference(lastChecked) < _checkInterval) {
        final cached = await _cache.readJson();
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
    final platform = _platform();
    try {
      final data = await _fetch(platform, appVersion);

      if (data == null) {
        return UpdateCheckState(
            status: UpdateStatus.upToDate, appVersion: appVersion,);
      }

      final result = VersionCheckResult.fromJson(data);

      // Persist in cache
      await _cache.write(
        jsonEncode({
          'currentVersion': result.currentVersion,
          'minimumVersion': result.minimumVersion,
          'updateUrl': result.updateUrl,
          'isForceUpdate': result.isForceUpdate,
        }),
        DateTime.now().millisecondsSinceEpoch,
      );

      return _evaluate(appVersion, result);
    } catch (e) {
      debugPrint('[UpdateChecker] Version check failed (non-blocking): $e');
      return UpdateCheckState(
          status: UpdateStatus.upToDate, appVersion: appVersion,);
    }
  }

  UpdateCheckState _evaluate(String appVersion, VersionCheckResult result) {
    // Is our version below the hard minimum?
    if (compareSemver(appVersion, result.minimumVersion) < 0) {
      return UpdateCheckState(
        status: UpdateStatus.forceUpdate,
        appVersion: appVersion,
        result: result,
      );
    }

    // Is there a newer version available?
    if (compareSemver(appVersion, result.currentVersion) < 0) {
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
}

// ---------------------------------------------------------------------------
// Riverpod providers
// ---------------------------------------------------------------------------

final updateCheckerProvider = Provider<UpdateChecker>((ref) {
  return UpdateChecker(ref.watch(apiClientProvider));
});

/// Resolved once on app start. The UI can watch this to conditionally show
/// update dialogs before the main shell is shown.
final updateCheckStateProvider = FutureProvider<UpdateCheckState>((ref) {
  return ref.watch(updateCheckerProvider).check();
});
