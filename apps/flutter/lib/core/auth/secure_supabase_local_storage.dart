import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'app_secure_storage.dart';
import 'refresh_only_session.dart';

/// A [LocalStorage] backed by [FlutterSecureStorage] (Android Keystore / iOS
/// Keychain) instead of supabase_flutter's default [SharedPreferencesLocalStorage].
///
/// The default writes the whole persisted Supabase session — INCLUDING the
/// long-lived `refresh_token` — as PLAINTEXT into shared_prefs XML. This adapter
/// removes that plaintext copy. Platform storage reduces at-rest exposure; it
/// does not establish safety on a compromised device or prove backup policy.
///
/// FR-022: this is the ONE platform-backed secure adapter owned by the native
/// session authority. No other token store, preference, log or Drift row holds
/// a provider credential.
///
/// FR-023: [persistSession] stores only the refresh-only representation (see
/// refresh_only_session.dart) — the reusable access token is replaced by an
/// unsigned expired placeholder and stays in memory. [accessToken] returns the
/// persisted representation (mirroring [SharedPreferencesLocalStorage], where
/// the recover path reads the whole session string back through
/// `accessToken`); the SDK then refreshes before any authenticated use.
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
    // One-time FR-022 cleanup of the retired duplicate token keys and an
    // FR-023 rewrite of any session persisted before the refresh-only form.
    await migrateToSingleCustody(_storage, persistSessionKey);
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
  Future<void> persistSession(String persistSessionString) => _storage.write(
        key: persistSessionKey,
        value: toRefreshOnlyRepresentation(persistSessionString),
      );

  /// Startup must not admit Auth until obsolete plaintext is gone. A failed
  /// transfer leaves its source intact so the explicit startup retry can recover.
  Future<void> _migrateLegacyPlaintextSession() async {
    final prefs = await _legacyPreferences();
    final legacy = prefs.getString(persistSessionKey);
    if (legacy == null) return;
    final current = await _storage.read(key: persistSessionKey);
    if (current == null) {
      final migrated = toRefreshOnlyRepresentation(legacy);
      await _storage.write(key: persistSessionKey, value: migrated);
      if (await _storage.read(key: persistSessionKey) != migrated) {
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
