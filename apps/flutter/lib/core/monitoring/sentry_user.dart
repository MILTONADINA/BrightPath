import 'package:sentry_flutter/sentry_flutter.dart';

/// User-data keys that are non-personal triage dimensions (FLT-9).
const Set<String> sentryAllowedUserDataKeys = {'tenant_id', 'roles'};

/// Allow-listed user triage data: tenant id + comma-joined roles (FLT-9).
/// Empty strings are treated as absent.
Map<String, dynamic>? buildSentryUserData({
  String? tenantId,
  List<String>? roles,
}) {
  final cleanRoles = (roles ?? const <String>[]).where((r) => r.isNotEmpty);
  final data = <String, dynamic>{
    if (tenantId != null && tenantId.isNotEmpty) 'tenant_id': tenantId,
    if (cleanRoles.isNotEmpty) 'roles': cleanRoles.join(','),
  };
  return data.isEmpty ? null : data;
}

/// Builds the only user Sentry may see: opaque [id] plus allow-listed triage
/// data. Null or empty [id] means signed out / unknown (returns null).
SentryUser? buildSentryUser({
  String? id,
  String? tenantId,
  List<String>? roles,
}) {
  if (id == null || id.isEmpty) return null;
  return SentryUser(
    id: id,
    data: buildSentryUserData(tenantId: tenantId, roles: roles),
  );
}

/// Returns [user] reduced to its opaque id plus allow-listed triage data.
/// Email, username, name, IP address, segment, geo and any other data are
/// removed. A user without an id is dropped entirely.
SentryUser? scrubSentryUser(SentryUser? user) {
  if (user == null) return null;
  final data = user.data ?? const <String, dynamic>{};
  return buildSentryUser(
    id: user.id,
    tenantId: _nonEmpty(data['tenant_id']),
    roles: _nonEmpty(data['roles'])?.split(','),
  );
}

String? _nonEmpty(Object? v) => v is String && v.isNotEmpty ? v : null;
