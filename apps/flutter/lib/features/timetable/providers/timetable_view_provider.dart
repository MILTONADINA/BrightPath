import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/self_scope.dart';
import '../../../core/auth/auth_service.dart';

/// Roles permitted on the staff entries feed (`GET /timetables/entries`).
/// Mirrors the backend @Roles on that route; the teacher dashboard
/// (`teacherScheduleProvider`) reuses this provider, so staff must keep it.
const _staffTimetableRoles = <String>{
  'teacher',
  'admin',
  'principal',
};

/// Timetable rows for the signed-in user, resolved by role:
/// - staff → the tenant entries feed (`GET /timetables/entries`), which also
///   backs the teacher dashboard schedule card.
/// - student → their own class section's weekly schedule from the active
///   timetable (resolve `class_section_id`, then
///   `GET /timetables/class/:id/schedule`).
///
/// Previously this always called the staff-only entries feed, so every student
/// got a hard 403. `getClassSchedule` returns the identical nested shape
/// (`subjects` + `staff.profiles`) as `/timetables/entries`, so the screen
/// renders both without change. Parents have no class section of their own and
/// the class-schedule route is student-scoped, so they get a calm empty
/// schedule rather than a 403.
final timetableProvider =
    FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  final api = ref.read(apiClientProvider);
  final auth = ref.watch(authProvider);
  final roles = auth.roles;
  final userId = auth.user?.id;

  final isStudent = roles.contains('student');
  final isParent = roles.contains('parent');
  final isStaff = roles.any(_staffTimetableRoles.contains);

  // Staff (and not also a student/parent) keep the entries feed.
  if (isStaff && !isStudent && !isParent) {
    final response = await api.get<dynamic>('/timetables/entries');
    return unwrapList(response.data);
  }

  if (isStudent && userId != null) {
    final classSectionId = await resolveOwnClassSectionId(api, userId);
    if (classSectionId == null) return const <Map<String, dynamic>>[];
    final response =
        await api.get<dynamic>('/timetables/class/$classSectionId/schedule');
    return unwrapList(response.data);
  }

  return const <Map<String, dynamic>>[];
});
