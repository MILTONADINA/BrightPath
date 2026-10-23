import 'package:sentry_flutter/sentry_flutter.dart';

import 'sentry_scrub_fields.dart';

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

/// Allow-listed user triage data: tenant id + comma-joined roles (FLT-9).
/// A tenant id must be a UUID (stored lower-case, so one tenant is one value
/// whatever case it arrived in) and every role must be on
/// [sentryAllowedRoles]; anything else is treated as absent.
Map<String, dynamic>? buildSentryUserData({
  String? tenantId,
  List<String>? roles,
}) {
  final cleanRoles = (roles ?? const <String>[])
      .where((r) => sentryAllowedRoles.contains(r))
      .toSet();
  final data = <String, dynamic>{
    if (isSentryUuid(tenantId)) 'tenant_id': tenantId!.toLowerCase(),
    if (cleanRoles.isNotEmpty) 'roles': cleanRoles.join(','),
  };
  return data.isEmpty ? null : data;
}

/// Builds the only user Sentry may see: opaque [id] plus allow-listed triage
/// data. The id must be a UUID (the auth provider's user id); a null, empty or
/// any other value (an e-mail, a name) means no user (returns null). The id is
/// lower-cased, so one user is one id whatever case it arrived in.
SentryUser? buildSentryUser({
  String? id,
  String? tenantId,
  List<String>? roles,
}) {
  if (!isSentryUuid(id)) return null;
  return SentryUser(
    id: id!.toLowerCase(),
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
