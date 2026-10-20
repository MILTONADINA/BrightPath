import 'package:sentry_flutter/sentry_flutter.dart';

/// User-data keys that are non-personal triage dimensions (FLT-9).
const Set<String> sentryAllowedUserDataKeys = {'tenant_id', 'roles'};

/// Role tokens of the backend `APP_ROLES` (INV-SEC-038). A role survives only
/// if it is on this closed list, so a name in a role slot cannot be sent.
/// Keep in step with `backend/src/auth/app-roles.ts`.
const Set<String> sentryAllowedRoles = {
  'vendor',
  'platform_admin',
  'owner',
  'school_owner',
  'org_admin',
  'principal',
  'deputy_principal',
  'deputy_academics',
  'director_of_studies',
  'senior_master',
  'vice_chancellor',
  'deputy_vice_chancellor',
  'registrar',
  'university_bursar',
  'dean',
  'associate_dean',
  'tvet_principal',
  'tvet_deputy',
  'tvet_registrar',
  'hod',
  'hod_tvet',
  'department_chair',
  'program_coordinator',
  'games_master',
  'discipline_master',
  'industrial_liaison',
  'attachment_coordinator',
  'admin',
  'school_admin',
  'bursar',
  'finance',
  'exam_officer',
  'class_teacher',
  'teacher',
  'professor',
  'associate_professor',
  'senior_lecturer',
  'lecturer',
  'assistant_lecturer',
  'tutorial_assistant',
  'academic_advisor',
  'research_assistant',
  'chief_instructor',
  'instructor',
  'workshop_supervisor',
  'technician',
  'librarian',
  'lab_technician',
  'nurse',
  'counselor',
  'matron',
  'patron',
  'warden',
  'security',
  'driver',
  'store_keeper',
  'transport_officer',
  'maintenance_officer',
  'cook',
  'cleaner',
  'parent',
  'student',
};

final RegExp _uuid = RegExp(
  r'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-'
  r'[0-9a-fA-F]{12}$',
);

/// Allow-listed user triage data: tenant id + comma-joined roles (FLT-9).
/// A tenant id must be a UUID and every role must be on
/// [sentryAllowedRoles]; anything else is treated as absent.
Map<String, dynamic>? buildSentryUserData({
  String? tenantId,
  List<String>? roles,
}) {
  final cleanRoles = (roles ?? const <String>[])
      .where((r) => sentryAllowedRoles.contains(r))
      .toSet();
  final data = <String, dynamic>{
    if (tenantId != null && _uuid.hasMatch(tenantId)) 'tenant_id': tenantId,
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
    tenantId: _string(data['tenant_id']),
    roles: _string(data['roles'])?.split(','),
  );
}

String? _string(Object? v) => v is String ? v : null;
