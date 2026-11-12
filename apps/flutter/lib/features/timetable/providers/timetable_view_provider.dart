import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/auth/role_implications.dart';
import '../../../core/database/database_provider.dart';
import '../data/timetable_cache.dart';
import 'timetable_current_sync.dart';

/// Administrative roles that read the school-scope view (`scope=school`);
/// historically the tenant-wide entries feed.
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

/// The current timetable for the signed-in user (FR-013, FR-014, FR-016).
///
/// Every role reads `GET /timetables/current`, the projection of the ONE
/// currently published (or superseding) version; the server applies the view
/// capability and relationship re-check and answers revoked or foreign
/// requests with the same generic `TIMETABLE.NO_PUBLISHED_VERSION`.
/// - administrative staff ask for the school scope (`scope=school`);
/// - every other role asks for its own projection (`scope=mine`);
/// - a parent-only account has no own timetable and this endpoint has no
///   child selector, so the guardian view stays disabled (generic
///   "unavailable", no request) until the spec names that operation.
///
/// The offline copy is kept per user, school and feed kind, in custody: see
/// [syncCurrentTimetable] and [timetableFeedAfterFailure].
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
  if (userId == null || tenantId == null || feedKind == 'parent') {
    return const TimetableFeed.blocked(TimetableFeedStatus.unavailable);
  }
  final feedScope = '$userId:${organizationId ?? 'no-organization'}:$feedKind';
  bool requestIsCurrent() {
    if (!ref.mounted) return false;
    final current = ref.read(authProvider);
    return current.tenantId == tenantId &&
        current.user?.id == userId &&
        current.organizationId == organizationId;
  }

  final feed = await syncCurrentTimetable(
    api: api,
    dao: dao,
    tenantId: tenantId,
    feedScope: feedScope,
    scope: feedKind == 'staff' ? 'school' : 'mine',
    now: DateTime.now().toUtc(),
    isCurrent: requestIsCurrent,
  );
  if (!requestIsCurrent()) {
    return const TimetableFeed.live(<Map<String, dynamic>>[]);
  }
  return feed;
});

/// Rows-only compatibility view used by the teacher dashboard and existing
/// consumers that do not render cache-source metadata.
final timetableProvider =
    FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  return (await ref.watch(timetableFeedProvider.future)).rows;
});
