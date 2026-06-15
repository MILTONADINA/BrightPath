import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/self_scope.dart';
import '../../../core/auth/auth_service.dart';

/// Roles permitted on the staff assessments feed (`GET /grades/assessments`).
/// Mirrors the backend @Roles on that route — anything outside this set would
/// 403 there, so those callers take a self-service branch instead.
const _staffGradeRoles = <String>{
  'teacher',
  'admin',
  'hod',
  'principal',
  'exam_officer',
};

/// Grades for the signed-in user, resolved by role:
/// - staff → the assessments feed backing the grade-entry workflow
///   (`GET /grades/assessments`).
/// - student → their own grades (resolve `students.id`, then
///   `GET /grades/student/:id`).
/// - parent → every linked child's grades (`/parents/:id/linked-students`
///   → `GET /grades/student/:id`).
///
/// Previously this always called the staff-only assessments feed, so every
/// student and parent (incl. the parent dashboard card) got a hard 403. The
/// self-service rows arrive enriched (nested `subjects`/`assessments`) and are
/// flattened to the keys the screen renders — no silent dead data.
final gradesProvider =
    FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  final api = ref.read(apiClientProvider);
  final auth = ref.watch(authProvider);
  final roles = auth.roles;
  final userId = auth.user?.id;

  final isStudent = roles.contains('student');
  final isParent = roles.contains('parent');
  final isStaff = roles.any(_staffGradeRoles.contains);

  // Staff (and not also a student/parent) keep the assessments feed.
  if (isStaff && !isStudent && !isParent) {
    final response = await api.get<dynamic>('/grades/assessments');
    return unwrapList(response.data);
  }

  if (userId == null) return const <Map<String, dynamic>>[];

  if (isStudent) {
    final studentId = await resolveOwnStudentId(api, userId);
    if (studentId == null) return const <Map<String, dynamic>>[];
    final response = await api.get<dynamic>('/grades/student/$studentId');
    return unwrapList(response.data).map(flattenGrade).toList();
  }

  if (isParent) {
    final childIds = await resolveLinkedStudentIds(api, userId);
    final out = <Map<String, dynamic>>[];
    for (final id in childIds) {
      final response = await api.get<dynamic>('/grades/student/$id');
      out.addAll(unwrapList(response.data).map(flattenGrade));
    }
    return out;
  }

  return const <Map<String, dynamic>>[];
});

/// Flatten an enriched `/grades/student/:id` row (nested `subjects` /
/// `assessments`) into the flat keys the grades screen renders, preserving any
/// already-flat values the backend may send.
Map<String, dynamic> flattenGrade(Map<String, dynamic> g) {
  final subjects = g['subjects'];
  final assessments = g['assessments'];
  return {
    ...g,
    'total_marks': g['total_marks'] ??
        (assessments is Map ? assessments['max_marks'] : null) ??
        100,
    'subject_name':
        g['subject_name'] ?? (subjects is Map ? subjects['name'] : null),
    'name': g['name'] ?? (assessments is Map ? assessments['name'] : null),
    'teacher_name': g['teacher_name'] ?? '',
  };
}
