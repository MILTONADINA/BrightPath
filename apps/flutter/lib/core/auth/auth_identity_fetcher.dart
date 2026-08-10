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

/// One-shot fetch of the user's identity. The two raw response payloads
/// from `GET /auth/roles` and `GET /users/me/profile`.
typedef IdentityGet = Future<dynamic> Function(String path);

/// A week keeps a 3G-dead campus usable across several school days, while
/// bounding the concrete symptoms: a revoked role must not keep passing route
/// guards, nor an old tenant keep selecting offline caches, for an entire term.
const offlineAuthIdentityMaxAge = Duration(days: 7);

/// Five minutes permits ordinary manual/NTP drift around save and reload, while
/// treating an RTC reset or a materially future cache timestamp as expired.
const offlineAuthIdentityClockSkewTolerance = Duration(minutes: 5);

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
        value: jsonEncode({
          'roles': identity.roles,
          'tenant_id': identity.tenantId,
          'saved_at': _now().toUtc().toIso8601String(),
        }),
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
      final data = jsonDecode(raw);
      if (data is! Map || data['roles'] is! List) return null;
      final savedAtRaw = data['saved_at'];
      if (savedAtRaw is! String) return null;
      final savedAt = DateTime.tryParse(savedAtRaw);
      if (savedAt == null) return null;
      final age = _now().toUtc().difference(savedAt.toUtc());
      if (age > offlineAuthIdentityMaxAge ||
          age < -offlineAuthIdentityClockSkewTolerance) {
        return null;
      }
      return AuthIdentity(
        roles: (data['roles'] as List).map((role) => role.toString()).toList(),
        tenantId: data['tenant_id']?.toString(),
      );
    } catch (error) {
      debugPrint('[Auth] Failed to read offline identity: $error');
      return null;
    }
  }
}
