import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart'
    show MissingPluginException, PlatformException;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart'
    show GoTrueClient, Session;

import '../api/native_session_refresh.dart';
import '../storage/secure_entry_read_failure.dart';
import 'app_secure_storage.dart';
import 'native_custody_activation.dart';
import 'native_key_hardware.dart';
import 'native_session_lock.dart';
import 'native_session_sdk_bridge.dart';
import 'refresh_only_session.dart';
import 'secure_supabase_local_storage.dart';

part 'native_session_restore.dart';

/// FR-022 (BP-NATIVE-PROVIDER-CUSTODY-001): the ONE native session authority.
///
///   * at rest: exactly one platform-backed secure adapter entry
///     ([persistSessionKey]) holds the refresh-only representation plus the
///     session generation; every write goes through [NativeSessionEntryWriter]
///     under a generation compare-and-swap (ADR-012 4.2);
///   * the access token lives only in memory (SDK session or [_accessToken])
///     and is released only through [accessTokenForTransport] (FR-023);
///   * the constructor is private: only [forStorage]/[instance] create
///     production authorities (ADR-012 4.1, F1);
///   * refresh runs under the cross-isolate [NativeSessionLock] (4.4, F3);
///   * while [NativeCustodyActivation] is off: no credential release, no
///     refresh, no sign-in ceremony and no persistence (4.5, F4).
///
/// It never logs, serializes or exposes credentials; [toString] is fixed.
class NativeSessionAuthority {
  NativeSessionAuthority._(
    this._storage, {
    String? persistSessionKey,
    NativeCustodyActivation? activation,
    NativeSessionRefresh? refresher,
    GoTrueClient? Function()? authClient,
    NativeSessionLock? lock,
    NativeKeyHardwareProbe? keyHardware,
  }) : persistSessionKey = persistSessionKey ?? nativeSessionPersistKey(),
       _activation = activation ?? NativeCustodyActivation.current,
       _authClient = authClient ?? initializedNativeAuth,
       _lock = lock ?? NativeSessionLock() {
    _writer = NativeSessionEntryWriter(_storage, this.persistSessionKey);
    final probe = keyHardware ?? PlatformKeyHardwareProbe();
    sdkBridge = NativeSessionSdkBridge(_writer, _activation, probe);
    _refresher =
        refresher ??
        NativeSessionRefresh(
          _storage,
          persistSessionKey: this.persistSessionKey,
          authClient: _authClient,
        );
  }

  /// Test seam (F1): production code must use [forStorage] or [instance].
  @visibleForTesting
  factory NativeSessionAuthority(
    FlutterSecureStorage storage, {
    String? persistSessionKey,
    NativeCustodyActivation? activation,
    NativeSessionRefresh? refresher,
    GoTrueClient? Function()? authClient,
    NativeSessionLock? lock,
    NativeKeyHardwareProbe keyHardware = FixedKeyHardwareProbe.hardwareBacked,
  }) => NativeSessionAuthority._(
    storage,
    persistSessionKey: persistSessionKey,
    activation: activation,
    refresher: refresher,
    authClient: authClient,
    lock: lock,
    keyHardware: keyHardware,
  );

  static final Expando<NativeSessionAuthority> _byStorage =
      Expando<NativeSessionAuthority>('native-session-authority');

  /// The per-isolate authority for [storage]: one in-memory credential per
  /// isolate for every interceptor, the auth notifier and background sync.
  static NativeSessionAuthority forStorage(FlutterSecureStorage storage) =>
      _byStorage[storage] ??= NativeSessionAuthority._(storage);

  /// The default authority, bound to the shared [appSecureStorage] policy.
  static NativeSessionAuthority get instance => forStorage(appSecureStorage);

  @visibleForTesting
  static void installForTesting(
    FlutterSecureStorage storage,
    NativeSessionAuthority authority,
  ) => _byStorage[storage] = authority;

  final FlutterSecureStorage _storage;
  final String persistSessionKey;
  final NativeCustodyActivation _activation;
  final GoTrueClient? Function() _authClient;
  final NativeSessionLock _lock;
  late final NativeSessionEntryWriter _writer;
  late final NativeSessionRefresh _refresher;

  /// Memory-only access token for isolates without an SDK session (FR-023).
  String? _accessToken;
  Future<String?>? _inFlight;
  bool _migrated = false;

  bool get activationEnabled => _activation.enabled;

  /// Bearer credential for the authenticated NestJS transport ONLY (FR-023).
  /// Null means no usable credential: the request goes out without a bearer and
  /// the 401 path decides (INV-SEC-025). Nothing here signs a user out.
  Future<String?> accessTokenForTransport() async {
    if (!_activation.enabled) return null;
    await _migrateOnce();
    final auth = _authClient();
    if (auth == null && isUnusableAccessToken(_accessToken)) {
      // Background isolate: refresh first; an indeterminate failure proceeds
      // unauthenticated and the 401 path decides. Never a sign-out here.
      try {
        await refresh();
      } on SessionRefreshUnavailable {
        return null;
      }
    }
    final token = auth != null ? auth.currentSession?.accessToken : _accessToken;
    return isUnusableAccessToken(token) ? null : token;
  }

  /// The single platform-backed secure adapter, gated by this authority.
  SecureSupabaseLocalStorage localStorage() => SecureSupabaseLocalStorage(
    persistSessionKey: persistSessionKey,
    secureStorage: _storage,
    gate: sdkBridge,
  );

  /// Null: no usable refresh credential or explicit provider rejection; any
  /// indeterminate outcome throws [SessionRefreshUnavailable] (INV-SEC-025).
  /// One rotation in flight per isolate, one per process/app under the lock.
  Future<String?> refresh() async {
    if (!_activation.enabled) throw const SessionRefreshUnavailable();
    try {
      return await (_inFlight ??= _lockedRefresh().whenComplete(
        () => _inFlight = null,
      ));
    } catch (_) {
      // Lock-scoped storage reads are indeterminate too, never revocation.
      throw const SessionRefreshUnavailable();
    }
  }
  Future<String?> _lockedRefresh() async {
    await _migrateOnce();
    return _lock.run((held) async {
      // A waiter re-reads under the lock. When the previous holder already
      // rotated the stored token, use its access token: no provider call.
      final stored = persistedRefreshToken(await _writer.read());
      final handed = held.handoffAccessToken;
      if (_authClient() == null &&
          stored != null &&
          stored == held.handoffRefreshToken &&
          !isUnusableAccessToken(handed) &&
          handed != _accessToken) {
        return _accessToken = handed;
      }
      final token = await _refresher.refresh();
      _accessToken = isUnusableAccessToken(token) ? null : token;
      final rotated = persistedRefreshToken(await _writer.read());
      if (_accessToken != null && rotated != null) {
        held.publish(rotated, _accessToken!);
      }
      return _accessToken;
    });
  }

  /// Hand a freshly established SDK session to the authority (memory only).
  void adoptSession(Session session) {
    final token = session.accessToken;
    _accessToken = isUnusableAccessToken(token) ? null : token;
  }

  /// F4 / ADR-012 4.5 and D4 / O4: sign-in ceremonies and SDK persists.
  late final NativeSessionSdkBridge sdkBridge;

  Future<void> retireLegacyCredentials() => _migrateOnce();

  /// Fence the generation, then drop every at-rest and in-memory trace.
  Future<void> clear() async {
    _accessToken = null;
    sdkBridge.fence();
    await _writer.delete();
    for (final key in retiredCredentialKeys) {
      await _storage.delete(key: key);
    }
  }

  @override
  String toString() => 'NativeSessionAuthority(${_activation.decision.name})';
}
