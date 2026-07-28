import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/self_scope.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/offline_error.dart';
import '../data/grades_cache.dart';
import 'grade_base_versions.dart' show unwrapPaginatedGradeList;

/// Roles permitted on the staff grade list (`GET /grades`).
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
/// - staff → the tenant's recent grade rows (`GET /grades`, entered_at desc).
/// - student → their own grades (resolve `students.id`, then
///   `GET /grades/student/:id`).
/// - parent → every linked child's grades (`/parents/:id/linked-students`
///   → `GET /grades/student/:id`).
///
/// The staff branch previously fetched `GET /grades/assessments` — the
/// assessment CATALOG (id/name/max_marks), which has no `score`,
/// `subject_name` or student, so every staff row rendered 0% with the
/// assessment title where the subject belongs. `GET /grades` returns real
/// grade rows with nested `students` + `subjects`, flattened below.
final gradesProvider =
    FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  final api = ref.read(apiClientProvider);
  final auth = ref.watch(authProvider);
  final roles = auth.roles;
  final userId = auth.user?.id;
  final tenantId = auth.tenantId;
  final dao = ref.read(gradesDaoProvider);

  final isStudent = roles.contains('student');
  final isParent = roles.contains('parent');
  final isStaff = roles.any(_staffGradeRoles.contains);
  final feedKind = isStudent
      ? 'student'
      : isParent
          ? 'parent'
          : isStaff
              ? 'staff'
              : 'other';
  final feedScope = userId == null ? null : '$userId:$feedKind';

  try {
    final rows = await _fetchGrades(
      api: api,
      userId: userId,
      isStaff: isStaff && !isStudent && !isParent,
      isStudent: isStudent,
      isParent: isParent,
    );
    if (tenantId != null && feedScope != null) {
      await cacheGradeRows(dao, tenantId, feedScope, rows);
    }
    return rows;
  } on Object catch (error) {
    // A student or parent who loses connectivity should see their last-synced
    // results, not the generic grades error that the network-only path showed.
    if (tenantId != null && feedScope != null && isOfflineDioError(error)) {
      final cached = await readCachedGrades(dao, tenantId, feedScope);
      if (cached != null) return cached.rows;
    }
    rethrow;
  }
});

Future<List<Map<String, dynamic>>> _fetchGrades({
  required ApiClient api,
  required String? userId,
  required bool isStaff,
  required bool isStudent,
  required bool isParent,
}) async {
  // Staff (and not also a student/parent): recent grades across the tenant.
  if (isStaff) {
    final response =
        await api.get<dynamic>('/grades', queryParameters: {'limit': 100});
    // GET /grades returns {data, meta} which the global interceptor wraps
    // again — rows live at body.data.data.
    return unwrapPaginatedGradeList(response.data)
        .whereType<Map<String, dynamic>>()
        .map(flattenGrade)
        .toList();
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
}

/// Flatten an enriched `/grades/student/:id` row (raw `grades` row with nested
/// `subjects` / `assessments`) into the flat keys the grades screen and the
/// parent-dashboard card render, preserving any already-flat values the backend
/// may send.
///
/// The self-service feed returns the raw `grades` row, whose score column is
/// `marks_obtained` (a Postgres `Decimal` that JSON-serializes to a string),
/// whereas the staff assessments feed aliases that column to `score`. Both the
/// grades screen and the parent dashboard read the flat `score` key, so we must
/// surface `marks_obtained` under `score` (coerced to a num) or every student
/// and parent would render 0% for every assessment.
Map<String, dynamic> flattenGrade(Map<String, dynamic> g) {
  final subjects = g['subjects'];
  final assessments = g['assessments'];
  final students = g['students'];
  final studentName = students is Map
      ? '${students['first_name'] ?? ''} ${students['last_name'] ?? ''}'.trim()
      : null;
  return {
    ...g,
    'score': _asNum(g['score']) ?? _asNum(g['marks_obtained']),
    // Raw grades rows carry their own max_marks column; the enriched
    // self-service rows nest it under assessments.max_marks.
    'total_marks': g['total_marks'] ??
        g['max_marks'] ??
        (assessments is Map ? assessments['max_marks'] : null) ??
        100,
    'subject_name':
        g['subject_name'] ?? (subjects is Map ? subjects['name'] : null),
    'name': g['name'] ?? (assessments is Map ? assessments['name'] : null),
    'teacher_name': g['teacher_name'] ?? '',
    // Staff list rows nest the student (students.first/last_name) — surface a
    // display name so the tenant-wide staff view can say whose grade it is.
    if (studentName != null && studentName.isNotEmpty)
      'student_name': g['student_name'] ?? studentName,
  };
}

/// Coerce a JSON value to a [num]. Prisma `Decimal` columns (e.g.
/// `marks_obtained`) arrive as strings like `"85.00"`, so accept both numeric
/// and string forms; anything else (incl. null) yields null.
num? _asNum(dynamic v) {
  if (v is num) return v;
  if (v is String) return num.tryParse(v);
  return null;
}
