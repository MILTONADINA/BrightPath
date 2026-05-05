/// Pure helpers + an [AuthIdentityFetcher] service that pulls a user's
/// roles and tenant id from the backend.
///
/// The Notifier in `auth_service.dart` previously inlined the API calls,
/// the response shape parsing, and the AuthState mutation in one method.
/// Moving the network + parsing here makes both pieces unit-testable
/// without a Riverpod ProviderScope.
library;

import 'package:flutter/foundation.dart';

/// One-shot fetch of the user's identity. The two raw response payloads
/// from `GET /auth/roles` and `GET /users/me/profile`.
typedef IdentityGet = Future<dynamic> Function(String path);

class AuthIdentity {
  final List<String> roles;
  final String? tenantId;

  const AuthIdentity({required this.roles, this.tenantId});

  static const empty = AuthIdentity(roles: <String>[]);
}

/// Pure: extract the roles list from the `/auth/roles` response shape.
List<String> parseRoles(dynamic data) {
  if (data is Map && data['roles'] is List) {
    return (data['roles'] as List).map((r) => r.toString()).toList();
  }
  return const <String>[];
}

/// Pure: extract the tenant id from the `/users/me/profile` response.
String? parseTenantId(dynamic data) {
  if (data is Map) {
    final raw = data['tenant_id'];
    return raw?.toString();
  }
  return null;
}

class AuthIdentityFetcher {
  final IdentityGet _get;

  AuthIdentityFetcher(this._get);

  /// Fetches roles and tenant id. Returns [AuthIdentity.empty] on
  /// failure — auth context is missing, but the caller should keep the
  /// session active rather than logging the user out.
  Future<AuthIdentity> fetch() async {
    try {
      final rolesData = await _get('/auth/roles');
      final profileData = await _get('/users/me/profile');
      return AuthIdentity(
        roles: parseRoles(rolesData),
        tenantId: parseTenantId(profileData),
      );
    } catch (e) {
      debugPrint('[Auth] Failed to fetch roles/profile: $e');
      return AuthIdentity.empty;
    }
  }
}
