import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/self_scope.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/offline_error.dart';
import '../data/timetable_cache.dart';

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
final timetableFeedProvider =
    FutureProvider.autoDispose<TimetableFeed>((ref) async {
  final api = ref.read(apiClientProvider);
  final auth = ref.watch(authProvider);
  final roles = auth.roles;
  final userId = auth.user?.id;
  final tenantId = auth.tenantId;
  final dao = ref.read(timetableDaoProvider);

  final isStudent = roles.contains('student');
  final isParent = roles.contains('parent');
  final isStaff = roles.any(_staffTimetableRoles.contains);
  final feedKind = isStudent
      ? 'student'
      : isParent
          ? 'parent'
          : isStaff
              ? 'staff'
              : 'other';
  final feedScope = userId == null ? null : '$userId:$feedKind';

  try {
    List<Map<String, dynamic>> rows;
    if (isStaff && !isStudent && !isParent) {
      // Staff (and not also a student/parent) keep the entries feed.
      final response = await api.get<dynamic>('/timetables/entries');
      rows = unwrapList(response.data);
    } else if (isStudent && userId != null) {
      final classSectionId = await resolveOwnClassSectionId(api, userId);
      if (classSectionId == null) {
        return const TimetableFeed.live(<Map<String, dynamic>>[]);
      }
      final response =
          await api.get<dynamic>('/timetables/class/$classSectionId/schedule');
      rows = unwrapList(response.data);
    } else {
      return const TimetableFeed.live(<Map<String, dynamic>>[]);
    }
    // Offline-first (rule 6): cache the fresh schedule so it still renders when
    // the device later drops to no connectivity.
    if (tenantId != null && feedScope != null) {
      await cacheTimetableRows(
        dao,
        tenantId,
        rows,
        feedScope: feedScope,
      );
    }
    return TimetableFeed.live(rows);
  } on Object catch (e) {
    // Connectivity failure → serve the last-synced schedule instead of the
    // 'Failed to load timetable' error on a mandated offline daily-reference.
    if (tenantId != null && feedScope != null && isOfflineDioError(e)) {
      final cached = await readCachedTimetable(
        dao,
        tenantId,
        feedScope: feedScope,
      );
      if (cached.rows.isNotEmpty) return cached;
    }
    rethrow;
  }
});

/// Rows-only compatibility view used by the teacher dashboard and existing
/// consumers that do not render cache-source metadata.
final timetableProvider =
    FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  return (await ref.watch(timetableFeedProvider.future)).rows;
});
