/// ADR-012 7.1: the typed port for server-side native logout and deferred
/// revocation. Disabled profiles retain [UnbuiltNativeLogoutPort]; the HTTP
/// mechanism does not itself authorize profile activation.
enum RevocationAck {
  /// The server acknowledged the cutoff and provider revocation.
  acknowledged,

  /// Timeout, 5xx, dropped connection, malformed reply, offline, or no
  /// endpoint: handled exactly like offline (pending + tombstone).
  indeterminate,
}

abstract interface class NativeLogoutPort {
  /// Sign-in ceremony: bind this provider session to the backend session and
  /// keep its revocation capability in the secure adapter. Returns false when
  /// no capability was obtained, so the caller must treat deferred revocation
  /// as unavailable rather than assume it.
  Future<bool> bindCurrentSession();

  /// Authenticated native backend logout: sets the session cutoff and revokes
  /// at the provider.
  Future<RevocationAck> logoutCurrentSession();

  /// Deferred revocation authenticated ONLY by [capability]: the adapter must
  /// send no Bearer token and no cookie.
  Future<RevocationAck> revokeWithCapability(String capability);
}

/// Disabled profiles never send a request or claim remote revocation.
class UnbuiltNativeLogoutPort implements NativeLogoutPort {
  const UnbuiltNativeLogoutPort();

  @override
  Future<bool> bindCurrentSession() async => false;

  @override
  Future<RevocationAck> logoutCurrentSession() async =>
      RevocationAck.indeterminate;

  @override
  Future<RevocationAck> revokeWithCapability(String capability) async =>
      RevocationAck.indeterminate;
}

/// Secure-adapter entry holding the revocation capability for [sessionId].
/// The HTTP adapter stores the backend session id and capability together here,
/// indexed by provider session id. Deleted only after acknowledgement.
String revocationCapabilityKey(String sessionId) =>
    '$revocationCapabilityKeyPrefix$sessionId';

/// Every revocation-capability entry starts with this prefix.
const revocationCapabilityKeyPrefix = 'native_revocation_capability.';
