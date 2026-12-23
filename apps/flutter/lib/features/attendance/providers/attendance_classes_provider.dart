import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/attendance_class_scope.dart';
import '../screens/attendance_models.dart';

/// Today's classes: the ones the backend lets this person mark, persisted after
/// each successful read.
///
/// The fallback is what keeps Attendance navigable when a teacher enters a
/// 3G-dead classroom; without it the screen stops at "Failed to load classes"
/// before the roster can even mount.
final attendanceClassesProvider =
    FutureProvider.autoDispose<List<AttendanceClassItem>>((ref) async {
  final auth = ref.watch(authProvider);
  final tenantId = auth.tenantId;
  final userId = auth.user?.id;
  final organizationId = auth.organizationId;
  final rows = await loadAttendanceClasses(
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
      .map(
        (row) => AttendanceClassItem(
          id: row['id'] as String,
          name: row['name'] as String,
          subject: row['code'] as String? ?? '',
          students: (row['capacity'] as num?)?.toInt() ?? 0,
          time: '',
          marked: false,
        ),
      )
      .toList();
});
