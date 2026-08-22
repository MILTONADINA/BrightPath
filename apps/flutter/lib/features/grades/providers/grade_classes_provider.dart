import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/auth/role_implications.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/class_cache.dart';

/// Classes provider reused from attendance -- teacher's assigned classes.
///
/// Both workflows use the same persistent helper so grade entry does not fail
/// at its first selector when the teacher loses connectivity.
///
/// The identity is passed through only so the shared snapshot this write also
/// replaces keeps the attendance-markable marker; grade entry itself does NOT
/// filter on it, because grade creation is not gated on class assignment
/// (`GradesOwnershipService` binds a teacher to grades they entered, not to a
/// class roster) — hiding classes here would remove work the backend accepts.
final gradeClassesProvider =
    FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) {
  final auth = ref.watch(authProvider);
  return loadClassesOfflineFirst(
    api: ref.read(apiClientProvider),
    dao: ref.read(classesDaoProvider),
    tenantId: auth.tenantId,
    roles: expandRoleImplications(auth.roles),
    userId: auth.user?.id,
  );
});
