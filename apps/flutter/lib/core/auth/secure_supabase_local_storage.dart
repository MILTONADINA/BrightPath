import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'app_secure_storage.dart';

/// A [LocalStorage] backed by [FlutterSecureStorage] (Android Keystore / iOS
/// Keychain) instead of supabase_flutter's default [SharedPreferencesLocalStorage].
///
/// The default writes the whole persisted Supabase session — INCLUDING the
/// long-lived `refresh_token` — as PLAINTEXT into shared_prefs XML. On a rooted
/// device, an adb backup, or FS-reading malware that refresh token is readable
/// and can silently mint access tokens indefinitely (account takeover). Keeping
/// the session in the hardware-backed keystore closes that hole.
///
/// The persisted value is the opaque session string gotrue hands to
/// [persistSession]; [accessToken] returns it verbatim (mirroring
/// [SharedPreferencesLocalStorage], where the recover path reads the whole
/// session string back through `accessToken`).
class SecureSupabaseLocalStorage extends LocalStorage {
  SecureSupabaseLocalStorage({
    required this.persistSessionKey,
    FlutterSecureStorage secureStorage = appSecureStorage,
  }) : _storage = secureStorage;

  /// The key under which the session string is stored. Matches the default
  /// supabase_flutter key (`sb-<ref>-auth-token`) so a legacy plaintext session
  /// written under the same key can be located and migrated on first run.
  final String persistSessionKey;

  final FlutterSecureStorage _storage;

  @override
  Future<void> initialize() => _migrateLegacyPlaintextSession();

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

  /// One-time, best-effort move of any pre-existing PLAINTEXT session out of
  /// shared_prefs and into the keystore, then scrub the plaintext copy. A fresh
  /// install has no legacy session, so this must never throw or block boot.
  Future<void> _migrateLegacyPlaintextSession() async {
    try {
      // Never clobber a session already in secure storage.
      if (await _storage.containsKey(key: persistSessionKey)) return;
      final prefs = await SharedPreferences.getInstance();
      final legacy = prefs.getString(persistSessionKey);
      if (legacy == null) return;
      await _storage.write(key: persistSessionKey, value: legacy);
      await prefs.remove(persistSessionKey);
    } catch (_) {
      // Best-effort — a migration failure must not break sign-in or boot.
    }
  }
}
