part of 'native_session_authority.dart';

// Custody bookkeeping for the one native session authority. It lives here, as
// a part of the authority library, only to respect the 200-line Flutter file
// cap; it is the same one entry and the same one writer.

extension NativeSessionRestore on NativeSessionAuthority {
  /// ADR-012 4.3: the authority — never the provider SDK — reads the one entry.
  ///
  /// The stored value is the last-known local session with every reusable
  /// token stripped, so it grants nothing until a refresh succeeds. It exists
  /// so a launch can identify the principal while the provider is unreachable
  /// (ADR-012 6) without ever handing the SDK a restorable session. Null when
  /// the kill switch is off, no entry exists, or the entry cannot be parsed.
  Future<Session?> restoredSession() async {
    if (!_activation.enabled) return null;
    await _migrateOnce();
    final String? persisted;
    try {
      persisted = await _writer.read();
    } on PlatformException {
      // ADR-012 6/8: an entry the platform refuses to read restores no
      // principal and is never deleted for the read failure (F11).
      return null;
    } on MissingPluginException {
      return null;
    }
    final decoded = persistedSessionMap(persisted);
    if (decoded == null) return null;
    try {
      return Session.fromJson(decoded);
    } catch (_) {
      // A malformed entry restores no principal; boot fails closed.
      return null;
    }
  }

  /// One-time FR-022/FR-023 migration; retried on the next call after a locked
  /// keychain (bootstrap refuses Auth instead of admitting a duplicate).
  Future<void> _migrateOnce() async {
    if (_migrated) return;
    try {
      await migrateToSingleCustody(_storage, persistSessionKey);
      _migrated = true;
    } catch (_) {
      // Locked keychain: retry next call. Bootstrap refuses Auth instead.
    }
  }
}
