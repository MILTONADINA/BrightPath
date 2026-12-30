part of 'native_session_authority.dart';

// Custody bookkeeping for the one native session authority. It lives here, as
// a part of the authority library, only to respect the 200-line Flutter file
// cap; it is the same one entry and the same one writer.

extension NativeSessionRestore on NativeSessionAuthority {
  /// The one platform-backed secure adapter this authority custodies.
  FlutterSecureStorage get custodyAdapter => _storage;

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
    } on PlatformException catch (error) {
      // ADR-012 6/8 (F11): an unreadable entry restores no principal. Locked
      // (or unrecognised) keeps the entry for a later retry; only a positively
      // invalidated entry is deleted.
      await _onUnreadableEntry(error);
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

  /// ADR-012 section 8 "Key invalidated": treat as no credential, fence the
  /// generation, delete the unreadable entry (verified), emit a diagnostic
  /// with no identifiers. Typed sign-in follows because the next refresh finds
  /// no credential. The queue is untouched: its intents carry the old
  /// generation, so they stay fenced to their owner. The database key is
  /// ADR-011's entry and is never read or deleted here.
  Future<void> _onUnreadableEntry(PlatformException error) async {
    if (classifySecureEntryReadFailure(error) !=
        SecureEntryReadFailure.invalidated) {
      return;
    }
    _accessToken = null;
    sdkBridge.fence();
    try {
      await _writer.delete();
    } catch (_) {
      // Not observed gone: keep reporting no credential and retry next launch.
      emitSecureEntryDiagnostic(
        SecureEntryDiagnostic.sessionEntryInvalidatedDeleteFailed,
      );
      return;
    }
    emitSecureEntryDiagnostic(
      SecureEntryDiagnostic.sessionEntryInvalidatedDeleted,
    );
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
