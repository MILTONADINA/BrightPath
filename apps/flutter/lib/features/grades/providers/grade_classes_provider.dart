import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/class_cache.dart';

/// Classes provider reused from attendance -- teacher's assigned classes.
///
/// Both workflows use the same persistent helper so grade entry does not fail
/// at its first selector when the teacher loses connectivity.
final gradeClassesProvider =
    FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) {
  return loadClassesOfflineFirst(
    api: ref.read(apiClientProvider),
    dao: ref.read(classesDaoProvider),
    tenantId: ref.watch(authProvider).tenantId,
  );
});
