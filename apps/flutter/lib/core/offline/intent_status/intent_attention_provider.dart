import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../auth/auth_service.dart';
import '../../database/app_database.dart' show OfflineIntent;
import '../intent/intent_partition.dart';
import '../intent/intent_providers.dart' show intentStoreProvider;

/// Live attention stream for the mounted typed-intent attention list
/// (ADR-012 F15): the same session partition the author and dispatcher use, so
/// a rejected intent is shown to the person who recorded it.
///
/// Empty when the partition cannot be derived (signed out or half-hydrated) or
/// when the host provides no database; it never widens to another partition.
final intentAttentionProvider = Provider<Stream<List<OfflineIntent>>>((ref) {
  final scope = ref.watch(
    authProvider
        .select((auth) => (auth.user?.id, auth.tenantId, auth.organizationId)),
  );
  final partition = IntentPartition.tryCreate(
    principalId: scope.$1,
    tenantId: scope.$2,
    schoolId: scope.$3,
  );
  if (partition == null) return const Stream<List<OfflineIntent>>.empty();
  try {
    return ref.watch(intentStoreProvider).watchAttention(partition);
  } catch (_) {
    return const Stream<List<OfflineIntent>>.empty();
  }
});
