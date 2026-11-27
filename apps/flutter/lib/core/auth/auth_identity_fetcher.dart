/// Pure helpers plus the backend-backed identity fetcher used by auth state.
library;

import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../time/tenant_clock.dart';
import 'auth_compliance_requirement.dart';
import 'auth_identity.dart';
import 'auth_identity_contract.dart';
import 'auth_identity_fallback.dart';
import 'offline_identity_lease.dart';

export 'auth_identity.dart';

/// One-shot backend identity read.
typedef IdentityGet = Future<dynamic> Function(String path);

typedef UtcNow = DateTime Function();

DateTime _utcNow() => DateTime.now().toUtc();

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
      if (unwrapAuthIdentityPayload(rolesData)['roles'] is! List ||
          !hasIdentityObjectPayload(profileData)) {
        throw const FormatException('Invalid account identity response');
      }
      final tenantId = parseTenantId(profileData);
      final organizationId = parseOrganizationId(profileData);
      final tenantTimezone = parseTenantTimezone(configData);
      if (tenantId != null && tenantTimezone == null) {
        throw const FormatException('Tenant timezone is unavailable');
      }
      if (tenantTimezone != null) TenantClock(tenantTimezone);
      final identity = AuthIdentity(
        roles: parseRoles(rolesData),
        tenantId: tenantId,
        tenantTimezone: tenantTimezone,
        organizationId: organizationId,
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

  /// The leased offline identity without any backend call: charged on read,
  /// refused on rollback or expiry exactly like the offline fallback above.
  Future<AuthIdentity?> readCachedIdentity() => _readPersisted();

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
            organizationId: identity.organizationId,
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
        organizationId: decision.organizationId,
      );
    } catch (error) {
      debugPrint('[Auth] Failed to read offline identity: $error');
      return null;
    }
  }
}
