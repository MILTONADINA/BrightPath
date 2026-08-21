/// Pure helpers plus the backend-backed identity fetcher used by auth state.
library;

import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../time/tenant_clock.dart';
import 'auth_compliance_requirement.dart';
import 'auth_identity_contract.dart';
import 'auth_identity_fallback.dart';
import 'offline_identity_lease.dart';

/// One-shot backend identity read.
typedef IdentityGet = Future<dynamic> Function(String path);

typedef UtcNow = DateTime Function();

DateTime _utcNow() => DateTime.now().toUtc();

class AuthIdentity {
  final List<String> roles;
  final String? tenantId;
  final String? tenantTimezone;
  final bool isAvailable;
  final AuthComplianceRequirement complianceRequirement;

  const AuthIdentity({
    required this.roles,
    this.tenantId,
    this.tenantTimezone,
    this.isAvailable = true,
    this.complianceRequirement = AuthComplianceRequirement.none,
  });

  static const empty = AuthIdentity(roles: <String>[]);
  static const unavailable = AuthIdentity(
    roles: <String>[],
    isAvailable: false,
  );
}

/// Unwrap the backend's standard envelope. The global interceptor wraps payloads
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

/// Extract the canonical IANA timezone from `/organization/config`.
String? parseTenantTimezone(dynamic data) {
  final raw = _unwrap(data)['timezone'];
  final value = raw?.toString().trim();
  return value == null || value.isEmpty ? null : value;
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

  /// Fetches roles, tenant id, and tenant timezone. An offline cache miss is
  /// explicitly unavailable; a valid no-role identity remains distinguishable.
  Future<AuthIdentity> fetch() async {
    var liveAuthorityObserved = false;
    try {
      final rolesData = await _get('/auth/roles');
      liveAuthorityObserved = true;
      final profileData = await _get('/users/me/profile');
      final configData = await _get('/organization/config');
      if (_unwrap(rolesData)['roles'] is! List ||
          !hasIdentityObjectPayload(profileData)) {
        throw const FormatException('Invalid account identity response');
      }
      final tenantId = parseTenantId(profileData);
      final tenantTimezone = parseTenantTimezone(configData);
      if (tenantId != null && tenantTimezone == null) {
        throw const FormatException('Tenant timezone is unavailable');
      }
      if (tenantTimezone != null) TenantClock(tenantTimezone);
      final identity = AuthIdentity(
        roles: parseRoles(rolesData),
        tenantId: tenantId,
        tenantTimezone: tenantTimezone,
      );
      await _persist(identity);
      return identity;
    } catch (e, stackTrace) {
      debugPrint('[Auth] Failed to fetch roles/profile: $e');
      final compliance = complianceRequirementFromError(e);
      if (compliance != null) {
        return AuthIdentity(
          roles: const [],
          complianceRequirement: compliance,
        );
      }
      if (mayRestoreCachedIdentity(
        e,
        liveAuthorityObserved: liveAuthorityObserved,
      )) {
        final cached = await _readPersisted();
        if (cached != null) {
          // Without this fallback an offline cold start has roles=[] and
          // tenantId=null: the router redirects a teacher away from Attendance,
          // and every tenant-keyed class/roster cache lookup becomes empty.
          return cached;
        }
        return AuthIdentity.unavailable;
      }
      Error.throwWithStackTrace(e, stackTrace);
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
            tenantTimezone: identity.tenantTimezone,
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
      if (decision.tenantTimezone != null) {
        TenantClock(decision.tenantTimezone!);
      }
      // Charge the lease BEFORE serving it. An unrecorded read is an unbounded
      // lease, so a storage failure here must deny rather than authorize — the
      // throw below is caught and returns null.
      await storage.write(key: key, value: jsonEncode(decision.renewal));
      return AuthIdentity(
        roles: decision.roles,
        tenantId: decision.tenantId,
        tenantTimezone: decision.tenantTimezone,
      );
    } catch (error) {
      debugPrint('[Auth] Failed to read offline identity: $error');
      return null;
    }
  }
}
