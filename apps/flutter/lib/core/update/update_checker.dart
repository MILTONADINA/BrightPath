import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:package_info_plus/package_info_plus.dart';
import '../api/api_client.dart';
import 'update_check_evidence.dart';
import 'update_checker_cache.dart';
import 'update_types.dart';

// Re-export domain types + the cache interface so callers importing
// update_checker.dart keep seeing UpdateStatus, UpdateCheckState,
// VersionCheckResult, UpdateCheckerCache and VersionCheckUnavailable.
export 'update_check_evidence.dart' show VersionCheckUnavailable;
export 'update_checker_cache.dart' show UpdateCheckerCache;
export 'update_types.dart'
    show UpdateStatus, UpdateCheckState, VersionCheckResult;

// DI typedefs — let tests inject fakes without touching platform channels.
typedef VersionProvider = Future<String> Function();
typedef VersionCheckFetch = Future<Map<String, dynamic>?> Function(
  String platform,
  String currentVersion,
);
typedef PlatformLabel = String Function();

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
      : _versionProvider =
            (() async => (await PackageInfo.fromPlatform()).version),
        _cache = SharedPreferencesUpdateCheckerCache(),
        _fetch = ((platform, currentVersion) async {
          final response = await api.get<Map<String, dynamic>>(
            '/app/version-check',
            queryParameters: {
              'platform': platform,
              'currentVersion': currentVersion,
            },
          );
          // Backend wraps every response in the standard {success, data, meta}
          // envelope. The version fields (currentVersion/minimumVersion/…) live
          // under data['data'], NOT at the top level. Unwrap it here — without
          // this, VersionCheckResult.fromJson reads `null as String` and throws,
          // the catch in check() returns upToDate, and the forced-update
          // kill-switch silently never fires. Tolerate a bare (unwrapped) object
          // for backward-compat / non-enveloped responses.
          return _unwrapEnvelope(response.data);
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

  /// Unwraps the standard backend `{success, data, meta}` envelope, returning
  /// the inner `data` map. If [body] is already a flat object (no `data` map),
  /// it is returned unchanged so non-enveloped / test fixtures still parse.
  @visibleForTesting
  static Map<String, dynamic>? unwrapEnvelope(Map<String, dynamic>? body) =>
      _unwrapEnvelope(body);

  static Map<String, dynamic>? _unwrapEnvelope(Map<String, dynamic>? body) {
    if (body == null) return null;
    final inner = body['data'];
    if (inner is Map<String, dynamic>) return inner;
    if (inner is Map) return Map<String, dynamic>.from(inner);
    return body;
  }

  static String _defaultPlatformLabel() {
    if (defaultTargetPlatform == TargetPlatform.android) return 'android';
    if (defaultTargetPlatform == TargetPlatform.iOS) return 'ios';
    return 'unknown';
  }

  /// Checks the backend for a newer / minimum required version.
  ///
  /// - Caches the last result and skips the network call if we checked less
  ///   than [_checkInterval] ago.
  /// - On network failure: falls back to the last cached answer, however old.
  ///   With no cached answer at all the outcome is UNKNOWN and raises
  ///   [VersionCheckUnavailable] — it is never reported as
  ///   [UpdateStatus.upToDate], which is the same value a current build
  ///   produces and therefore silently disabled the force-update gate.
  Future<UpdateCheckState> check() async {
    final version = await _versionProvider();
    // Strip build-number suffix (e.g. "1.2.3+42" → "1.2.3")
    final appVersion = version.split('+').first;

    // ---- Cache check -------------------------------------------------------
    final lastCheckedMs = await _cache.readTimestamp();
    if (lastCheckedMs != null) {
      final lastChecked = DateTime.fromMillisecondsSinceEpoch(lastCheckedMs);
      if (DateTime.now().difference(lastChecked) < _checkInterval) {
        // A corrupt cache reads as null and falls through to the network.
        final result = await readCachedVersionCheck(_cache);
        if (result != null) return _evaluate(appVersion, result);
      }
    }

    // ---- Network call ------------------------------------------------------
    final platform = _platform();
    try {
      final data = await _fetch(platform, appVersion);

      if (data == null) {
        throw const VersionCheckUnavailable(
          'version endpoint returned no version evidence',
        );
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
      // The freshness window controls normal network traffic, not whether old
      // evidence remains true during an outage. In particular, a previously
      // observed minimum version must continue to force-update this build.
      final cached = await readCachedVersionCheck(_cache);
      if (cached != null) return _evaluate(appVersion, cached);
      if (e is VersionCheckUnavailable) rethrow;
      throw VersionCheckUnavailable(e);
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

final updateCheckerProvider = Provider<UpdateChecker>(
  (ref) => UpdateChecker(ref.watch(apiClientProvider)),
);

/// Resolved once on app start. The UI can watch this to conditionally show
/// update dialogs before the main shell is shown.
///
/// UNKNOWN is terminal for this check; Riverpod must not retry it while the
/// non-blocking gate waits in loading state.
final updateCheckStateProvider = FutureProvider<UpdateCheckState>(
  (ref) => ref.watch(updateCheckerProvider).check(),
  retry: (_, __) => null,
);
