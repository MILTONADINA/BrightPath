import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'app_secure_storage.dart';

/// A [LocalStorage] backed by [FlutterSecureStorage] (Android Keystore / iOS
/// Keychain) instead of supabase_flutter's default [SharedPreferencesLocalStorage].
///
/// The default writes the whole persisted Supabase session — INCLUDING the
/// long-lived `refresh_token` — as PLAINTEXT into shared_prefs XML. This adapter
/// removes that plaintext copy. Platform storage reduces at-rest exposure; it
/// does not establish safety on a compromised device or prove backup policy.
///
/// The persisted value is the opaque session string gotrue hands to
/// [persistSession]; [accessToken] returns it verbatim (mirroring
/// [SharedPreferencesLocalStorage], where the recover path reads the whole
/// session string back through `accessToken`).
class SecureSupabaseLocalStorage extends LocalStorage {
  SecureSupabaseLocalStorage({
    required this.persistSessionKey,
    FlutterSecureStorage secureStorage = appSecureStorage,
    Future<SharedPreferences> Function()? legacyPreferences,
  })  : _storage = secureStorage,
        _legacyPreferences = legacyPreferences ?? SharedPreferences.getInstance;

  /// The key under which the session string is stored. Matches the default
  /// supabase_flutter key (`sb-<ref>-auth-token`) so a legacy plaintext session
  /// written under the same key can be located and migrated on first run.
  final String persistSessionKey;

  final FlutterSecureStorage _storage;
  final Future<SharedPreferences> Function() _legacyPreferences;
  bool _initialized = false;

  @override
  Future<void> initialize() async {
    if (_initialized) return;
    await _migrateLegacyPlaintextSession();
    _initialized = true;
  }

  @override
  Future<bool> hasAccessToken() => _storage.containsKey(key: persistSessionKey);

  @override
  Future<String?> accessToken() => _storage.read(key: persistSessionKey);

  @override
  Future<void> removePersistedSession() =>
      _storage.delete(key: persistSessionKey);

  @override
  Future<void> persistSession(String persistSessionString) =>
      _storage.write(key: persistSessionKey, value: persistSessionString);

  /// Startup must not admit Auth until obsolete plaintext is gone. A failed
  /// transfer leaves its source intact so the explicit startup retry can recover.
  Future<void> _migrateLegacyPlaintextSession() async {
    final prefs = await _legacyPreferences();
    final legacy = prefs.getString(persistSessionKey);
    if (legacy == null) return;
    final current = await _storage.read(key: persistSessionKey);
    if (current == null) {
      await _storage.write(key: persistSessionKey, value: legacy);
      if (await _storage.read(key: persistSessionKey) != legacy) {
        throw StateError('Secure session migration could not be verified');
      }
    }
    if (!await prefs.remove(persistSessionKey)) {
      throw StateError('Legacy session cleanup failed');
    }
    await prefs.reload();
    if (prefs.containsKey(persistSessionKey)) {
      throw StateError('Legacy session cleanup could not be verified');
    }
  }
}
