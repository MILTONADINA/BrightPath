import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/attendance_class_scope.dart';
import '../../../core/offline/class_cache.dart';
import '../screens/attendance_models.dart';

/// Today's classes, persisted after each successful `/classes` fetch.
///
/// The fallback is what keeps Attendance navigable when a teacher enters a
/// 3G-dead classroom; without it the screen stops at "Failed to load classes"
/// before the offline-capable roster/save flow can even mount.
///
/// The list is filtered to the classes the backend would actually let this user
/// mark. `GET /classes` is tenant-scoped only, so the picker used to offer every
/// class in the school while `assertCanMarkClass` refuses any a plain teacher is
/// not assigned to: online that surfaced as a raw 403 after the whole register
/// was marked, and offline the save was accepted, queued, and then dead-lettered
/// on reconnect — the day's marks lost for a class that was never hers.
final attendanceClassesProvider =
    FutureProvider.autoDispose<List<AttendanceClassItem>>((ref) async {
  final auth = ref.watch(authProvider);
  final tenantId = auth.tenantId;
  final userId = auth.user?.id;
  final organizationId = auth.organizationId;
  final rows = await loadClassesOfflineFirst(
    api: ref.read(apiClientProvider),
    dao: ref.read(classesDaoProvider),
    tenantId: tenantId,
    userId: userId,
    organizationId: organizationId,
    requestIsCurrent: () {
      if (!ref.mounted) return false;
      final current = ref.read(authProvider);
      return current.tenantId == tenantId &&
          current.user?.id == userId &&
          current.organizationId == organizationId;
    },
  );
  return rows
      .where(isAttendanceMarkable)
      .map(
        (row) => AttendanceClassItem(
          id: row['id'] as String? ?? '',
          name: row['name'] as String? ?? 'Class',
          subject: row['code'] as String? ?? '',
          students: (row['capacity'] as num?)?.toInt() ?? 0,
          time: '',
          marked: false,
        ),
      )
      .toList();
});
