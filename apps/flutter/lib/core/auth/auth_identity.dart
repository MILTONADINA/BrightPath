import 'auth_compliance_requirement.dart';

class AuthIdentity {
  final List<String> roles;
  final String? tenantId;
  final String? tenantTimezone;
  final String? organizationId;
  final bool isAvailable;
  final AuthComplianceRequirement complianceRequirement;

  const AuthIdentity({
    required this.roles,
    this.tenantId,
    this.tenantTimezone,
    this.organizationId,
    this.isAvailable = true,
    this.complianceRequirement = AuthComplianceRequirement.none,
  });

  static const empty = AuthIdentity(roles: <String>[]);
  static const unavailable = AuthIdentity(
    roles: <String>[],
    isAvailable: false,
  );
}

/// Unwrap the backend's standard response envelope, retaining bare objects for
/// compatibility with tests and pre-interceptor deployments.
Map<String, dynamic> unwrapAuthIdentityPayload(dynamic data) {
  if (data is Map && data['data'] is Map) {
    return Map<String, dynamic>.from(data['data'] as Map);
  }
  if (data is Map) return Map<String, dynamic>.from(data);
  return const <String, dynamic>{};
}

List<String> parseRoles(dynamic data) {
  final inner = unwrapAuthIdentityPayload(data);
  if (inner['roles'] is List) {
    return (inner['roles'] as List).map((role) => role.toString()).toList();
  }
  return const <String>[];
}

String? parseTenantId(dynamic data) =>
    unwrapAuthIdentityPayload(data)['tenant_id']?.toString();

String? parseOrganizationId(dynamic data) =>
    _nonEmpty(unwrapAuthIdentityPayload(data)['organization_id']);

String? parseTenantTimezone(dynamic data) =>
    _nonEmpty(unwrapAuthIdentityPayload(data)['timezone']);

String? _nonEmpty(dynamic raw) {
  final value = raw?.toString().trim();
  return value == null || value.isEmpty ? null : value;
}
