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

/// Unwrap the backend's standard response envelope `{success, data, meta}`.
/// The global ResponseInterceptor wraps every payload that lacks a `success`
/// key, so `/auth/roles` and `/users/me/profile` arrive enveloped. Tolerates a
/// bare (un-enveloped) object for back-compat. Mirrors update_checker.dart.
Map<String, dynamic> _unwrap(dynamic data) {
  if (data is Map && data['data'] is Map) {
    return Map<String, dynamic>.from(data['data'] as Map);
  }
  if (data is Map) return Map<String, dynamic>.from(data);
  return const <String, dynamic>{};
}

/// Pure: extract the roles list from the `/auth/roles` response shape.
List<String> parseRoles(dynamic data) {
  final inner = _unwrap(data);
  if (inner['roles'] is List) {
    return (inner['roles'] as List).map((r) => r.toString()).toList();
  }
  return const <String>[];
}

/// Pure: extract the tenant id from the `/users/me/profile` response.
String? parseTenantId(dynamic data) {
  final raw = _unwrap(data)['tenant_id'];
  return raw?.toString();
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
