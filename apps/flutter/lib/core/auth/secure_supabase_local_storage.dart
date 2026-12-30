import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'app_secure_storage.dart';
import 'legacy_session_migrations.dart';
import 'native_session_generation.dart';
import 'refresh_only_session.dart';

/// ADR-012 4.2: what the provider SDK may do to the session entry once the
/// native session authority owns the adapter. Implemented by the authority.
abstract interface class NativeSessionSdkGate {
  /// The stored value the SDK may restore from; records its generation.
  Future<String?> restoreForSdk();

  /// An SDK persist request; the authority decides (generation CAS).
  Future<void> persistFromSdk(String persistSessionString);

  /// An SDK remove request (for example after an SDK `signedOut` event).
  Future<void> removeFromSdk();
  /// D4 / O4: may a legacy plaintext session be adopted into the entry?
  Future<bool> admitsLegacyAdoption();
}

/// FR-022 / ADR-012 4.2: the ONE physical writer of the session entry. Every
/// write and delete of [key] in `lib/` happens here (enforced by
/// scripts/session-custody-store-scan.mjs, F1). Writes are verified by
/// read-back; [compareAndSwap] refuses when the stored generation moved.
class NativeSessionEntryWriter {
  NativeSessionEntryWriter(this._storage, this.key);

  final FlutterSecureStorage _storage;
  final String key;

  Future<String?> read() => _storage.read(key: key);

  /// The pre-R95 policy copy of the entry (ADR-012 3 "Legacy data"). The
  /// Keychain accessibility is part of the item query, so [read] cannot see
  /// what a pre-R95 release wrote under `unlocked`.
  Future<String?> readLegacyPolicy() =>
      _storage.read(key: key, iOptions: legacyWhenUnlockedIOSOptions);

  /// Write [value] and verify it by read-back. Throws [StateError] when the
  /// platform store does not return what was written.
  Future<void> writeVerified(String persistSessionString) async {
    await _storage.write(key: key, value: persistSessionString);
    if (await read() != persistSessionString) {
      throw StateError('Session entry write could not be verified');
    }
  }

  /// Write [value] only while the stored generation equals [expected] (null
  /// means an entry without a generation; an absent entry never matches a
  /// non-null [expected], so a logout is never resurrected). [expectedEntry]
  /// fences the whole entry for a migration; [expectedRefreshToken] fences the
  /// credential a rotation spent, so a rotation that another writer already
  /// replaced is never overwritten with the stale one. Returns false when a
  /// fence moved; throws when the read-back fails.
  Future<bool> compareAndSwap(
    String? expected,
    String value, {
    String? expectedEntry,
    String? expectedRefreshToken,
  }) async {
    final stored = await read();
    // Migration also fences legacy entries without a generation and refreshes
    // within the same generation, so stale credentials cannot be restored.
    if (expectedEntry != null && stored != expectedEntry) return false;
    if (expectedRefreshToken != null &&
        persistedRefreshToken(stored) != expectedRefreshToken) {
      return false;
    }
    if (expected != null && stored == null) return false;
    if (sessionGeneration(stored) != expected) return false;
    await writeVerified(value);
    return true;
  }

  /// Delete the entry and verify it is gone, including the pre-R95 policy copy
  /// a current-policy delete cannot match. Throws [StateError] when a
  /// credential copy survives, so logout/purge never reports a clean state it
  /// did not observe.
  Future<void> delete() async {
    await _storage.delete(key: key);
    if (await read() != null) {
      throw StateError('Session entry delete could not be verified');
    }
    await deleteLegacyPolicy();
  }

  /// Delete the pre-R95 policy copy and verify it is gone.
  Future<void> deleteLegacyPolicy() async {
    await _storage.delete(key: key, iOptions: legacyWhenUnlockedIOSOptions);
    if (await readLegacyPolicy() != null) {
      throw StateError('Legacy-policy session entry could not be removed');
    }
  }
}

/// FR-023 / ADR-012 4.2: migration uses the same verified CAS writer as Auth.
/// A concurrent change refuses startup; an explicit retry reads the new entry.
Future<void> migrateRefreshOnlySession(
  FlutterSecureStorage storage,
  String persistSessionKey,
) async {
  final writer = NativeSessionEntryWriter(storage, persistSessionKey);
  await migrateLegacyPolicyEntry(writer);
  final persisted = await writer.read();
  if (!carriesReusableAccessToken(persisted)) return;
  if (!await writer.compareAndSwap(
    sessionGeneration(persisted),
    toRefreshOnlyRepresentation(persisted!),
    expectedEntry: persisted,
  )) {
    throw StateError('Session entry changed during refresh-only migration');
  }
}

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
    NativeSessionSdkGate? gate,
  })  : _storage = secureStorage,
        _writer = NativeSessionEntryWriter(secureStorage, persistSessionKey),
        _gate = gate,
        _legacyPreferences = legacyPreferences ?? SharedPreferences.getInstance;

  /// The key under which the session string is stored. Matches the default
  /// supabase_flutter key (`sb-<ref>-auth-token`) so a legacy plaintext session
  /// written under the same key can be located and migrated on first run.
  final String persistSessionKey;

  final FlutterSecureStorage _storage;
  final NativeSessionEntryWriter _writer;

  /// Set only on the instance the native session authority hands the SDK:
  /// SDK persist/remove requests then go through the authority's generation
  /// check instead of writing directly (ADR-012 4.2, F2(c)(d)).
  final NativeSessionSdkGate? _gate;
  final Future<SharedPreferences> Function() _legacyPreferences;
  bool _initialized = false;

  @override
  Future<void> initialize() async {
    if (_initialized) return;
    await _migrateLegacyPlaintextSession();
    // One-time FR-022 cleanup of the retired duplicate token keys and an
    // FR-023 rewrite of any session persisted before the refresh-only form.
    // ADR-012 6/F11: an unreadable session entry defers these (nothing is
    // deleted, the database still opens on the ADR-011 key alone).
    await migrateOnAdapterInitialize(_storage, persistSessionKey);
    _initialized = true;
  }

  @override
  Future<bool> hasAccessToken() => _storage.containsKey(key: persistSessionKey);

  @override
  Future<String?> accessToken() =>
      _gate?.restoreForSdk() ?? _storage.read(key: persistSessionKey);

  @override
  Future<void> removePersistedSession() =>
      _gate?.removeFromSdk() ?? _writer.delete();

  @override
  Future<void> persistSession(String persistSessionString) =>
      _gate?.persistFromSdk(persistSessionString) ??
      _writer.writeVerified(toRefreshOnlyRepresentation(persistSessionString));

  /// Startup must not admit Auth until obsolete plaintext is gone. A failed
  /// transfer leaves its source intact so the explicit startup retry can recover.
  Future<void> _migrateLegacyPlaintextSession() async =>
      migrateLegacyPlaintextSession(
        preferences: await _legacyPreferences(),
        persistSessionKey: persistSessionKey,
        writer: _writer,
        admitsAdoption: _gate?.admitsLegacyAdoption,
      );
}
