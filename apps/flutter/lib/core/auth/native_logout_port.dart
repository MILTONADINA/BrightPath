/// ADR-012 7.1: the typed port for server-side native logout and deferred
/// revocation. The NestJS endpoints do not exist yet (backend, later), so the
/// only implementation is [UnbuiltNativeLogoutPort], which never claims a
/// revocation happened.
enum RevocationAck {
  /// The server acknowledged the cutoff and provider revocation.
  acknowledged,

  /// Timeout, 5xx, dropped connection, malformed reply, offline, or no
  /// endpoint: handled exactly like offline (pending + tombstone).
  indeterminate,
}

abstract interface class NativeLogoutPort {
  /// Authenticated native backend logout: sets the session cutoff and revokes
  /// at the provider.
  Future<RevocationAck> logoutCurrentSession();

  /// Deferred revocation authenticated ONLY by [capability]: the adapter must
  /// send no Bearer token and no cookie.
  Future<RevocationAck> revokeWithCapability(String capability);
}

/// The backend endpoints are not built; every call is indeterminate.
class UnbuiltNativeLogoutPort implements NativeLogoutPort {
  const UnbuiltNativeLogoutPort();

  @override
  Future<RevocationAck> logoutCurrentSession() async =>
      RevocationAck.indeterminate;

  @override
  Future<RevocationAck> revokeWithCapability(String capability) async =>
      RevocationAck.indeterminate;
}

/// Secure-adapter entry holding the revocation capability for [sessionId].
/// Issued at bind by NestJS (not built); deleted only after acknowledgement.
String revocationCapabilityKey(String sessionId) =>
    'native_revocation_capability.$sessionId';
