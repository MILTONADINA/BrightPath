/// Pure helpers + an [AuthIdentityFetcher] service that pulls a user's
/// roles and tenant id from the backend.
///
/// The Notifier in `auth_service.dart` previously inlined the API calls,
/// the response shape parsing, and the AuthState mutation in one method.
/// Moving the network + parsing here makes both pieces unit-testable
/// without a Riverpod ProviderScope.
library;

import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../offline/offline_error.dart';
import 'auth_compliance_requirement.dart';
import 'offline_identity_lease.dart';

/// One-shot fetch of the user's identity. The two raw response payloads
/// from `GET /auth/roles` and `GET /users/me/profile`.
typedef IdentityGet = Future<dynamic> Function(String path);

typedef UtcNow = DateTime Function();

DateTime _utcNow() => DateTime.now().toUtc();

class AuthIdentity {
  final List<String> roles;
  final String? tenantId;
  final AuthComplianceRequirement complianceRequirement;

  const AuthIdentity({
    required this.roles,
    this.tenantId,
    this.complianceRequirement = AuthComplianceRequirement.none,
  });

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
  final FlutterSecureStorage? _storage;
  final String? _userId;
  final UtcNow _now;

  AuthIdentityFetcher(
    this._get, {
    FlutterSecureStorage? storage,
    String? userId,
    UtcNow? now,
  })  : _storage = storage,
        _userId = userId,
        _now = now ?? _utcNow;

  /// Fetches roles and tenant id. Returns [AuthIdentity.empty] on
  /// failure — auth context is missing, but the caller should keep the
  /// session active rather than logging the user out.
  Future<AuthIdentity> fetch() async {
    try {
      final rolesData = await _get('/auth/roles');
      final profileData = await _get('/users/me/profile');
      final identity = AuthIdentity(
        roles: parseRoles(rolesData),
        tenantId: parseTenantId(profileData),
      );
      await _persist(identity);
      return identity;
    } catch (e) {
      debugPrint('[Auth] Failed to fetch roles/profile: $e');
      final compliance = complianceRequirementFromError(e);
      if (compliance != null) {
        return AuthIdentity(
          roles: const [],
          complianceRequirement: compliance,
        );
      }
      if (isOfflineDioError(e)) {
        final cached = await _readPersisted();
        if (cached != null) {
          // Without this fallback an offline cold start has roles=[] and
          // tenantId=null: the router redirects a teacher away from Attendance,
          // and every tenant-keyed class/roster cache lookup becomes empty.
          return cached;
        }
      }
      return AuthIdentity.empty;
    }
  }

  String? get _cacheKey {
    final userId = _userId;
    return userId == null ? null : 'auth_identity_$userId';
  }

  Future<void> _persist(AuthIdentity identity) async {
    final key = _cacheKey;
    final storage = _storage;
    if (key == null || storage == null) return;
    try {
      await storage.write(
        key: key,
        value: jsonEncode(
          newOfflineIdentityLease(
            roles: identity.roles,
            tenantId: identity.tenantId,
            now: _now(),
          ),
        ),
      );
    } catch (error) {
      // Secure-storage trouble must not discard a valid live backend identity.
      debugPrint('[Auth] Failed to persist offline identity: $error');
    }
  }

  Future<AuthIdentity?> _readPersisted() async {
    final key = _cacheKey;
    final storage = _storage;
    if (key == null || storage == null) return null;
    try {
      final raw = await storage.read(key: key);
      if (raw == null) return null;
      final decision = evaluateOfflineIdentityLease(jsonDecode(raw), _now());
      if (!decision.isGranted) {
        debugPrint('[Auth] Offline identity refused: ${decision.reason}');
        return null;
      }
      // Charge the lease BEFORE serving it. An unrecorded read is an unbounded
      // lease, so a storage failure here must deny rather than authorize — the
      // throw below is caught and returns null.
      await storage.write(key: key, value: jsonEncode(decision.renewal));
      return AuthIdentity(
        roles: decision.roles,
        tenantId: decision.tenantId,
      );
    } catch (error) {
      debugPrint('[Auth] Failed to read offline identity: $error');
      return null;
    }
  }
}
