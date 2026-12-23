import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/auth/role_implications.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/class_cache.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/offline_error.dart';
import '../data/grade_class_scope.dart';
import '../data/grade_entry_snapshot_cache.dart';
import '../models/grade_entry.dart';
import 'grade_assessment_loader.dart';

/// The classes grade entry offers, saved so grade entry does not fail at its
/// first selector when the teacher loses connectivity.
///
/// Grade creation is gated on class assignment
/// (`GradesOwnershipService.assertCanImport` requires a `class_subjects` row
/// for the (class_section, subject) being written), so offering a colleague's
/// class produced a 403 online and a dead-lettered offline batch. The list is
/// filtered through the backend-scoped assessment list; see
/// `grade_class_scope.dart` for the roles it must not be applied to.
final gradeClassesProvider =
    FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  final auth = ref.watch(authProvider);
  final tenantId = auth.tenantId;
  final userId = auth.user?.id;
  final organizationId = auth.organizationId;
  final roles = expandRoleImplications(auth.roles);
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
  if (rows.isEmpty) return const [];
  if (!gradeClassFilterApplies(roles)) {
    return gradeEntryClasses(rows, roles, const {});
  }
  final cache = ref.read(gradeEntrySnapshotCacheProvider);
  final authorized = <String>{};
  if (ref.read(isOnlineProvider)) {
    try {
      final assessments = await loadAllGradeAssessments(
        ref.read(apiClientProvider),
      );
      final byClass = <String, List<AssessmentInfo>>{};
      for (final assessment in assessments) {
        final classId = assessment.parentClassId;
        if (classId == null) continue;
        authorized.add(classId);
        byClass.putIfAbsent(classId, () => []).add(assessment);
      }
      if (ref.mounted &&
          ref.read(authProvider).user?.id == userId &&
          ref.read(authProvider).organizationId == organizationId) {
        for (final row in rows) {
          final classId = row['id']?.toString();
          if (classId != null) {
            await cache?.writeAssessments(
              classId,
              byClass[classId] ?? const [],
            );
          }
        }
      }
    } catch (error, stackTrace) {
      if (!isOfflineDioError(error)) {
        Error.throwWithStackTrace(error, stackTrace);
      }
      // Connectivity alone may fall through to the scoped durable catalogs.
    }
  }
  if (authorized.isEmpty) {
    for (final row in rows) {
      final classId = row['id']?.toString();
      if (classId == null) continue;
      final catalog = await cache?.readAssessments(classId);
      if (catalog?.assessments.isNotEmpty == true) authorized.add(classId);
    }
  }
  return gradeEntryClasses(rows, roles, authorized);
});
