import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/self_scope.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/auth/role_implications.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/offline_error.dart';
import '../data/timetable_cache.dart';
import '../data/timetable_cache_enforcement.dart';
import '../timetable_cache_custody.dart';
import 'timetable_page_loader.dart';

/// Administrative roles that need the tenant-wide entries feed.
///
/// INV-CONTRACT-006: this mirrors the backend's own `TIMETABLE_READ_ROLES`
/// (`backend/src/timetable/timetable-policy.roles.ts`, enforced by
/// `@Roles(...)` on `GET /timetables/entries`) minus TEACHER, which has its own
/// server-derived branch below. `deputy_academics` and `director_of_studies`
/// are canonical, assignable roles the backend admits on that feed; while they
/// were missing here those users matched no branch, fell through to the
/// terminal `else`, and had an EMPTY week cached as "synced and empty" — a
/// durable lie that survived restarts, for a role the server would have served
/// the whole tenant timetable to.
const _administrativeTimetableRoles = <String>{
  'admin',
  'principal',
  'deputy_academics',
  'director_of_studies',
};

/// Pure role-policy seam used by the provider and its parity proof.
bool hasAdministrativeTimetableRole(Iterable<String> roles) =>
    roles.any(_administrativeTimetableRoles.contains);

/// Timetable rows for the signed-in user, resolved by role:
/// - teacher → their server-derived weekly schedule, which also backs the
///   teacher dashboard schedule card.
/// - administrative staff → the tenant entries feed (`GET /timetables/entries`).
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
  final roles = expandRoleImplications(auth.roles);
  final userId = auth.user?.id;
  final tenantId = auth.tenantId;
  final organizationId = auth.organizationId;
  final dao = ref.read(timetableDaoProvider);

  final isStudent = roles.contains('student');
  final isParent = roles.contains('parent');
  final isTeacher = roles.contains('teacher');
  final isAdministrativeStaff = hasAdministrativeTimetableRole(roles);
  final feedKind = isStudent
      ? 'student'
      : isParent
          ? 'parent'
          : isAdministrativeStaff
              ? 'staff'
              : isTeacher
                  ? 'teacher'
                  : 'other';
  final feedScope = userId == null
      ? null
      : '$userId:${organizationId ?? 'no-organization'}:$feedKind';
  bool requestIsCurrent() {
    if (!ref.mounted) return false;
    final current = ref.read(authProvider);
    return current.tenantId == tenantId &&
        current.user?.id == userId &&
        current.organizationId == organizationId;
  }

  try {
    List<Map<String, dynamic>> rows;
    if (isAdministrativeStaff && !isStudent && !isParent) {
      // Tenant-wide administration keeps the complete entries view, including
      // when the same account also carries a teacher role.
      rows = await loadAllTimetableEntries(api);
    } else if (isTeacher && !isStudent && !isParent) {
      if (userId == null) {
        rows = const <Map<String, dynamic>>[];
      } else {
        final response = await api.get<dynamic>(
          '/timetables/teacher/$userId/schedule',
        );
        rows = requireCompleteTimetableSchedule(response.data, 'teacher');
      }
    } else if (isStudent && userId != null) {
      final classSectionId = await resolveOwnClassSectionId(api, userId);
      if (classSectionId == null) {
        rows = const <Map<String, dynamic>>[];
      } else {
        final response = await api
            .get<dynamic>('/timetables/class/$classSectionId/schedule');
        rows = requireCompleteTimetableSchedule(response.data, 'class');
      }
    } else {
      rows = const <Map<String, dynamic>>[];
    }
    if (!requestIsCurrent()) {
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
    if (!requestIsCurrent()) {
      return const TimetableFeed.live(<Map<String, dynamic>>[]);
    }
    return TimetableFeed.live(rows);
  } on Object catch (e) {
    if (!requestIsCurrent()) {
      return const TimetableFeed.live(<Map<String, dynamic>>[]);
    }
    // Connectivity failure → serve the last-synced schedule instead of the
    // 'Failed to load timetable' error on a mandated offline daily-reference.
    if (tenantId != null && feedScope != null && isOfflineDioError(e)) {
      final cached = await readCachedTimetable(
        dao,
        tenantId,
        feedScope: feedScope,
      );
      // An offline read cannot have observed a remote revocation; it only
      // enforces the custody boundary the cached copy was stored with.
      if (cached.cachedAt != null) {
        return enforceTimetableCustody(
          dao: dao,
          tenantId: tenantId,
          feedScope: feedScope,
          feed: cached,
          now: DateTime.now().toUtc(),
        );
      }
    }
    if (tenantId != null &&
        feedScope != null &&
        e is DioException &&
        isAuthenticatedRevocationObservation(
          authenticated: true,
          statusCode: e.response?.statusCode,
          code: _errorCode(e.response?.data),
        )) {
      // An authenticated denial: lock and purge this account's cached scope.
      await purgeTimetableFeedScope(dao, tenantId, feedScope);
    }
    rethrow;
  }
});

String? _errorCode(Object? data) =>
    data is Map<String, dynamic> ? data['code'] as String? : null;

/// Rows-only compatibility view used by the teacher dashboard and existing
/// consumers that do not render cache-source metadata.
final timetableProvider =
    FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  return (await ref.watch(timetableFeedProvider.future)).rows;
});
