import 'native_custody_activation.dart';
import 'native_key_hardware.dart';
import 'native_session_generation.dart';
import 'refresh_only_session.dart';
import 'secure_supabase_local_storage.dart';

/// ADR-012 4.2 and 4.5: what the provider SDK may do to the session entry.
///
/// Owned by the native session authority (one per authority) and handed to
/// the SDK only through the authority's gated adapter. It never writes
/// directly: every write is a generation compare-and-swap through the one
/// [NativeSessionEntryWriter].
///   * F4: while the kill switch is off, no sign-in ceremony opens and no SDK
///     persist reaches the platform keystore.
///   * F2(c): an SDK remove (for example after an SDK `signedOut` event)
///     deletes nothing; only the authority's clear, after [fence], removes it.
///   * F2(d): an SDK persist for a fenced or superseded generation is ignored.
///   * D4 / O4: no write unless the Keystore key is hardware-backed
///     ([NativeKeyHardwareLevel.admitsPersistence]); software or unknown
///     writes nothing and deletes nothing.
class NativeSessionSdkBridge implements NativeSessionSdkGate {
  NativeSessionSdkBridge(this._writer, this._activation, this._keyHardware);

  final NativeSessionEntryWriter _writer;
  final NativeCustodyActivation _activation;
  final NativeKeyHardwareProbe _keyHardware;

  /// Generation of the session the SDK holds in memory, and of a sign-in
  /// ceremony in progress. SDK persists are accepted only for these.
  String? _sdkGeneration;
  String? _ceremonyGeneration;

  /// Open a sign-in ceremony; the next SDK persist starts a new generation.
  void beginSignIn() {
    if (!_activation.enabled) throw const NativeSignInUnavailable();
    _ceremonyGeneration = newSessionGeneration();
  }

  void abandonSignIn() => _ceremonyGeneration = null;

  /// The key's level. Only when the first answer is unknown is the entry read
  /// once (the storage plugin creates its Keystore key on first use) and the
  /// probe asked again; iOS never reaches that read. Errors are unknown.
  Future<NativeKeyHardwareLevel> keyHardwareLevel() async {
    final first = await _level();
    if (first != NativeKeyHardwareLevel.unknown) return first;
    try {
      await _writer.read();
    } catch (_) {
      return NativeKeyHardwareLevel.unknown;
    }
    return _level();
  }

  /// The probe alone (no storage read, so a persist's own read stays the one
  /// that fences it). A throwing probe is [NativeKeyHardwareLevel.unknown].
  Future<NativeKeyHardwareLevel> _level() async {
    try {
      return await _keyHardware.level();
    } catch (_) {
      return NativeKeyHardwareLevel.unknown;
    }
  }

  /// Whether bootstrap started the SDK on the secure adapter. The probe may
  /// answer unknown at bootstrap (memory-only SDK store) and hardware later:
  /// a session signed in then would never reach the entry and would be lost
  /// at the next start, so sign-in stays refused until the next bootstrap.
  bool _sdkOnSecureStore = false;
  void sdkStartedOnSecureStore({required bool value}) =>
      _sdkOnSecureStore = value;

  /// Awaited admission before a ceremony opens: the kill switch, then O4.
  /// The typed reason lets the UI route the user to the portal/PWA.
  Future<void> admitSignIn() async {
    if (!_activation.enabled) throw const NativeSignInUnavailable();
    if (!_sdkOnSecureStore || !(await keyHardwareLevel()).admitsPersistence) {
      throw const NativeSignInUnavailable(
        NativeSignInRefusal.keyHardwareNotAdmitted,
      );
    }
  }

  /// Forget every generation this isolate's SDK could still persist under.
  void fence() {
    _sdkGeneration = null;
    _ceremonyGeneration = null;
  }

  /// An entry written before generations existed gets one here (through the
  /// compare-and-swap), so the SDK session restored from it stays persistable.
  ///
  /// The stamp fences the whole entry it read: a logout that deletes the entry
  /// in between must not be undone by writing it back, and a session another
  /// writer replaced is never handed to the SDK from the stale copy.
  @override
  Future<String?> restoreForSdk() async {
    var persisted = await _writer.read();
    if (persisted != null &&
        _activation.enabled &&
        sessionGeneration(persisted) == null &&
        persistedRefreshToken(persisted) != null &&
        (await _level()).admitsPersistence) {
      final stamped = withSessionGeneration(persisted, newSessionGeneration());
      if (await _writer.compareAndSwap(
        null,
        stamped,
        expectedEntry: persisted,
      )) {
        persisted = stamped;
      } else {
        persisted = await _writer.read();
      }
    }
    _sdkGeneration = sessionGeneration(persisted);
    return persisted;
  }

  @override
  Future<void> persistFromSdk(String persistSessionString) async {
    if (!_activation.enabled) return;
    if (!(await _level()).admitsPersistence) {
      _ceremonyGeneration = null;
      return;
    }
    final value = toRefreshOnlyRepresentation(persistSessionString);
    final stored = await _writer.read();
    final ceremony = _ceremonyGeneration;
    if (ceremony != null) {
      _ceremonyGeneration = null;
      final next = withSessionGeneration(value, ceremony);
      if (await _writer.compareAndSwap(sessionGeneration(stored), next)) {
        _sdkGeneration = ceremony;
      }
      return;
    }
    if (persistedRefreshToken(stored) == persistedRefreshToken(value)) return;
    final generation = _sdkGeneration;
    if (generation == null || sessionGeneration(stored) != generation) return;
    await _writer.compareAndSwap(
      generation,
      withSessionGeneration(value, generation),
      expectedRefreshToken: persistedRefreshToken(stored),
    );
  }

  @override
  Future<void> removeFromSdk() async {}

  /// Whether the stored entry holds a refresh credential, and its generation.
  /// Only these two facts leave here, never the credential (bind record).
  Future<({bool held, String? generation})> storedCredential() async {
    final persisted = await _writer.read();
    return (
      held: persistedRefreshToken(persisted) != null,
      generation: sessionGeneration(persisted),
    );
  }

  /// D4 / O4: the legacy plaintext migration creates the entry, so it is held
  /// to the sign-in rule. A disabled build makes no channel call and adopts
  /// nothing; software or unknown adopts nothing (the plaintext is still
  /// scrubbed by the caller).
  @override
  Future<bool> admitsLegacyAdoption() async =>
      _activation.enabled && (await keyHardwareLevel()).admitsPersistence;
}

/// Why a native sign-in is refused. Both route the user to the portal/PWA.
enum NativeSignInRefusal {
  /// F4: no approved custody profile (the kill switch is off).
  custodyDisabled,

  /// D4 / O4: the Keystore key is software-only or its level is unknown.
  keyHardwareNotAdmitted,
}

/// Provider sign-in refused before any ceremony or persist.
class NativeSignInUnavailable implements Exception {
  const NativeSignInUnavailable([
    this.reason = NativeSignInRefusal.custodyDisabled,
  ]);

  final NativeSignInRefusal reason;

  @override
  String toString() => 'Sign-in is not available in this build';
}
