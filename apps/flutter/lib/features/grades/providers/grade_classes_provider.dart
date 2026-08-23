import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/auth/role_implications.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/class_cache.dart';
import '../data/grade_class_scope.dart';

/// Classes provider reused from attendance -- teacher's assigned classes.
///
/// Both workflows use the same persistent helper so grade entry does not fail
/// at its first selector when the teacher loses connectivity.
///
/// The identity is passed through so the shared snapshot this write also
/// replaces keeps the class-assignment marker, and grade entry now FILTERS on
/// it: grade creation IS gated on class assignment
/// (`GradesOwnershipService.assertCanImport` requires a `class_subjects` row
/// for the (class_section, subject) being written), so offering a colleague's
/// class produced a 403 online and a dead-lettered offline batch. See
/// `grade_class_scope.dart` for why the shared marker is the sound filter and
/// which roles it must not be applied to.
final gradeClassesProvider =
    FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  final auth = ref.watch(authProvider);
  final roles = expandRoleImplications(auth.roles);
  final rows = await loadClassesOfflineFirst(
    api: ref.read(apiClientProvider),
    dao: ref.read(classesDaoProvider),
    tenantId: auth.tenantId,
    roles: roles,
    userId: auth.user?.id,
  );
  return gradeEntryClasses(rows, roles);
});
