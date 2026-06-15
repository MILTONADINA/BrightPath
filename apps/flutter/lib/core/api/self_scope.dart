import 'package:dio/dio.dart';

import 'api_client.dart';

/// Helpers that resolve the *signed-in* user's own domain ids from their
/// JWT-derived profile id, so student/parent screens can read their own data
/// through the existing tenant-guarded self-service endpoints instead of the
/// staff-only feeds (which 403 for them).
///
/// Each resolver reuses an already-shipped, ParentChildGuard-protected backend
/// route, so the linkage/ownership checks stay server-side and no new attack
/// surface is introduced.

/// Unwrap a backend list payload — tolerates both a raw `List` and the global
/// `{ success, data, meta }` envelope the ResponseInterceptor wraps responses
/// in.
List<Map<String, dynamic>> unwrapList(dynamic data) {
  if (data is List) return data.cast<Map<String, dynamic>>();
  if (data is Map && data['data'] is List) {
    return (data['data'] as List).cast<Map<String, dynamic>>();
  }
  return const <Map<String, dynamic>>[];
}

/// Unwrap a backend object payload (a raw object or `{ data: {...} }` envelope).
Map<String, dynamic>? unwrapObject(dynamic data) {
  if (data is Map && data['data'] is Map) {
    return (data['data'] as Map).cast<String, dynamic>();
  }
  if (data is Map) return data.cast<String, dynamic>();
  return null;
}

/// Resolve the signed-in student's own `students.id` from their profile id.
///
/// Returns null when the caller has no student record (e.g. staff/parent), so
/// the screen can fall back to a calm empty state rather than erroring.
Future<String?> resolveOwnStudentId(ApiClient api, String profileId) async {
  final Response<dynamic> res =
      await api.get<dynamic>('/students/by-profile/$profileId/id');
  final id = unwrapObject(res.data)?['id'];
  return id is String ? id : null;
}

/// Resolve the signed-in student's active `class_section_id` from their
/// profile. Prefers an active/enrolled enrollment; falls back to the first row.
Future<String?> resolveOwnClassSectionId(
  ApiClient api,
  String profileId,
) async {
  final Response<dynamic> res = await api
      .get<dynamic>('/students/by-profile/$profileId/with-enrollments');
  final student = unwrapObject(res.data);
  final enrollments = student?['student_enrollments'];
  if (enrollments is! List || enrollments.isEmpty) return null;

  Map<String, dynamic>? chosen;
  for (final e in enrollments) {
    if (e is Map) {
      final status = (e['status'] as String?)?.toLowerCase();
      if (status == 'active' || status == 'enrolled') {
        chosen = e.cast<String, dynamic>();
        break;
      }
    }
  }
  chosen ??= enrollments.first is Map
      ? (enrollments.first as Map).cast<String, dynamic>()
      : null;

  final csid = chosen?['class_section_id'];
  return csid is String ? csid : null;
}

/// Resolve a parent/guardian's linked children `students.id` list.
Future<List<String>> resolveLinkedStudentIds(
  ApiClient api,
  String parentId,
) async {
  final Response<dynamic> res =
      await api.get<dynamic>('/parents/$parentId/linked-students');
  return unwrapList(res.data).map((e) => e['id']).whereType<String>().toList();
}
