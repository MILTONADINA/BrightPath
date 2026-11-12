import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart'
    show GoTrueClient, Session;

import '../api/native_session_refresh.dart';
import 'app_secure_storage.dart';
import 'native_custody_activation.dart';
import 'refresh_only_session.dart';
import 'secure_supabase_local_storage.dart';

/// FR-022 (BP-NATIVE-PROVIDER-CUSTODY-001): the ONE native session authority.
///
/// It is the only owner of provider credential custody in an isolate:
///   * at rest, exactly one platform-backed secure adapter entry
///     ([persistSessionKey], written by [SecureSupabaseLocalStorage]) holds the
///     refresh-only representation — no second token store, preference, log,
///     Drift row or backup path;
///   * the access token exists only in memory: the provider SDK's in-memory
///     session in the foreground, or [_accessToken] in a background isolate
///     after the authority refreshed it (FR-023);
///   * credentials are released only through [accessTokenForTransport], which
///     the authenticated NestJS transport (AuthInterceptor) calls after checking
///     the request targets its configured NestJS origin;
///   * when [NativeCustodyActivation] is disabled (the default until the
///     at-rest ADR is approved and proved), no credential is released and no
///     refresh is attempted.
///
/// The authority never logs, serializes or exposes credentials elsewhere; its
/// [toString] is fixed and carries no token.
class NativeSessionAuthority {
  NativeSessionAuthority(
    this._storage, {
    String? persistSessionKey,
    NativeCustodyActivation? activation,
    NativeSessionRefresh? refresher,
    GoTrueClient? Function()? authClient,
  }) : persistSessionKey = persistSessionKey ?? nativeSessionPersistKey(),
       _activation = activation ?? NativeCustodyActivation.current,
       _authClient = authClient ?? initializedNativeAuth {
    _refresher =
        refresher ??
        NativeSessionRefresh(
          _storage,
          persistSessionKey: this.persistSessionKey,
          authClient: _authClient,
        );
  }

  static final Expando<NativeSessionAuthority> _byStorage =
      Expando<NativeSessionAuthority>('native-session-authority');

  /// The per-isolate authority for [storage]. Every interceptor, the auth
  /// notifier and the background isolate resolve the same instance for the
  /// same storage policy, so one in-memory credential exists per isolate.
  static NativeSessionAuthority forStorage(FlutterSecureStorage storage) =>
      _byStorage[storage] ??= NativeSessionAuthority(storage);

  /// The default authority, bound to the shared [appSecureStorage] policy.
  static NativeSessionAuthority get instance => forStorage(appSecureStorage);

  /// Test seam: replace the authority resolved for [storage].
  @visibleForTesting
  static void installForTesting(
    FlutterSecureStorage storage,
    NativeSessionAuthority authority,
  ) => _byStorage[storage] = authority;

  final FlutterSecureStorage _storage;
  final String persistSessionKey;
  final NativeCustodyActivation _activation;
  final GoTrueClient? Function() _authClient;
  late final NativeSessionRefresh _refresher;

  /// Memory-only access token for isolates without an SDK session (FR-023).
  String? _accessToken;
  Future<String?>? _inFlight;
  bool _migrated = false;

  bool get activationEnabled => _activation.enabled;

  /// The single platform-backed secure adapter for the provider SDK. Bootstrap
  /// passes this to `Supabase.initialize(authOptions: ...)`.
  SecureSupabaseLocalStorage localStorage() => SecureSupabaseLocalStorage(
    persistSessionKey: persistSessionKey,
    secureStorage: _storage,
  );

  /// Bearer credential for the authenticated NestJS transport ONLY. Null when
  /// activation is disabled, nothing is held, or only the at-rest placeholder
  /// exists (the SDK has not refreshed yet).
  Future<String?> accessTokenForTransport() async {
    if (!_activation.enabled) return null;
    await _migrateOnce();
    final auth = _authClient();
    if (auth == null && isUnusableAccessToken(_accessToken)) {
      // Background isolate after start: nothing in memory yet. Refresh from
      // the adapter's representation instead of sending a request that is
      // certain to be rejected. Indeterminate failure proceeds unauthenticated
      // and the 401 path decides; it never signs the user out here.
      try {
        await refresh();
      } on SessionRefreshUnavailable {
        return null;
      }
    }
    final token = auth != null
        ? auth.currentSession?.accessToken
        : _accessToken;
    return isUnusableAccessToken(token) ? null : token;
  }

  /// Refresh through the single adapter. Null means no usable refresh
  /// credential or an explicit provider rejection; anything else indeterminate
  /// throws [SessionRefreshUnavailable] and must not sign the user out.
  /// Concurrent callers in this isolate share one rotation.
  Future<String?> refresh() async {
    if (!_activation.enabled) throw const SessionRefreshUnavailable();
    return _inFlight ??= _refreshOnce().whenComplete(() => _inFlight = null);
  }

  Future<String?> _refreshOnce() async {
    await _migrateOnce();
    final token = await _refresher.refresh();
    _accessToken = isUnusableAccessToken(token) ? null : token;
    return _accessToken;
  }

  /// Hand a freshly established SDK session to the authority. Only the memory
  /// copy is kept; the SDK persists the refresh-only form through the adapter.
  void adoptSession(Session session) {
    final token = session.accessToken;
    _accessToken = isUnusableAccessToken(token) ? null : token;
  }

  /// One-time retirement of the duplicate token keys (FR-022 migration).
  Future<void> retireLegacyCredentials() => _migrateOnce();

  /// Drop every at-rest and in-memory trace of the provider session. Works in
  /// isolates without an SDK, where SDK sign-out cannot remove the adapter
  /// entry itself.
  Future<void> clear() async {
    _accessToken = null;
    await _storage.delete(key: persistSessionKey);
    for (final key in retiredCredentialKeys) {
      await _storage.delete(key: key);
    }
  }

  Future<void> _migrateOnce() async {
    if (_migrated) return;
    try {
      await migrateToSingleCustody(_storage, persistSessionKey);
      _migrated = true;
    } catch (_) {
      // Locked keychain or unverifiable delete: retry on the next call. The
      // foreground bootstrap path (adapter initialize) refuses Auth instead.
    }
  }

  @override
  String toString() => 'NativeSessionAuthority(${_activation.decision.name})';
}
