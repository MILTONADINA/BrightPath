import 'package:shared_preferences/shared_preferences.dart';

/// Storage abstraction for caching the last version-check result.
/// Lifted out of `update_checker.dart` for Q-10 — keeps that file
/// focused on the version-check evaluation logic while this file
/// owns the SharedPreferences-backed implementation.
abstract class UpdateCheckerCache {
  Future<String?> readJson();
  Future<int?> readTimestamp();
  Future<void> write(String json, int timestampMs);
}

/// SharedPreferences-backed default implementation. Used by the
/// production `UpdateChecker` constructor; tests substitute via the
/// `UpdateChecker.withDeps` constructor.
class SharedPreferencesUpdateCheckerCache implements UpdateCheckerCache {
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
