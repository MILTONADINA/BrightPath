import 'package:dio/dio.dart';

import '../api/api_endpoint.dart';
import 'native_logout_port.dart';
import 'native_session_authority.dart';
import 'revocation_tombstone.dart';

/// ADR-012 4.1 and 7.1: the native session lifecycle is driven through the
/// one [NativeSessionAuthority]. Kept beside the authority (200-line cap).
extension NativeSessionBinding on NativeSessionAuthority {
  /// The provider session id of the current in-memory session: the key of
  /// its capability entry. Only the id leaves here, never the credential.
  Future<String?> currentProviderSessionId() async =>
      providerSessionIdOf(await accessTokenForTransport());

  /// Bind once, after a successful sign-in ceremony. With the kill switch
  /// off nothing is sent and no capability exists (ADR-012 4.5).
  Future<bool> bindAfterSignIn(NativeLogoutPort port) async {
    if (!activationEnabled) return false;
    try {
      return await port.bindCurrentSession();
    } catch (_) {
      return false;
    }
  }
}

/// ADR-012 7.1: the capability-only revocation transport. A fresh Dio with no
/// interceptor, cookie jar or redirect following, so it has no path to any
/// Bearer token; it only ever carries the revoke-only capability.
Dio capabilityOnlyTransport({
  String? baseUrl,
  HttpClientAdapter? adapter,
}) {
  final dio = Dio(
    BaseOptions(
      baseUrl: requireTrustedHttpsEndpoint(baseUrl ?? configuredApiBaseUrl()),
      connectTimeout: const Duration(seconds: 10),
      sendTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 10),
      followRedirects: false,
      headers: {'Content-Type': 'application/json'},
    ),
  );
  if (adapter != null) dio.httpClientAdapter = adapter;
  return dio;
}
