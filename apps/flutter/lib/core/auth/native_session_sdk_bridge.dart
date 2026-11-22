import 'native_custody_activation.dart';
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
class NativeSessionSdkBridge implements NativeSessionSdkGate {
  NativeSessionSdkBridge(this._writer, this._activation);

  final NativeSessionEntryWriter _writer;
  final NativeCustodyActivation _activation;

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
        persistedRefreshToken(persisted) != null) {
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
}

/// F4: provider sign-in refused because no approved custody profile exists.
class NativeSignInUnavailable implements Exception {
  const NativeSignInUnavailable();

  @override
  String toString() => 'Sign-in is not available in this build';
}
