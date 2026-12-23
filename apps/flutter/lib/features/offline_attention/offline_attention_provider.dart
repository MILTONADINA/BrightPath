import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/sync_session_fence.dart';
import '../../core/offline/sync_attention_state.dart';
import '../../core/offline/sync_queue.dart';
import '../../core/offline/sync_school_stamp.dart';
import '../../core/offline/sync_service.dart' show syncQueueProvider;

/// Feature 25 (FR-006, US-25.2): the "Needs attention" read model. It is a
/// pure projection of the durable device queue for the signed-in owner: it
/// never deletes or mutates an operation.
enum AttentionAccess { allowed, denied }

class OfflineAttentionSnapshot {
  const OfflineAttentionSnapshot({
    required this.access,
    this.items = const [],
    this.operations = const {},
    this.unmatched = const [],
  });

  const OfflineAttentionSnapshot.denied()
      : access = AttentionAccess.denied,
        items = const [],
        operations = const {},
        unmatched = const [];

  final AttentionAccess access;

  /// Retained failed, conflicted and indeterminate work, oldest first.
  final List<SyncAttentionItem> items;

  /// The queued operations behind [items], keyed by operation id.
  final Map<String, SyncOperation> operations;

  /// The person's own records of this tenant that name no school, in any
  /// state: never sent, never a school's work, never hidden (feature 27
  /// FR-005).
  final List<SyncOperation> unmatched;

  bool get isEmpty => items.isEmpty;
}

/// Scope the queue to its owner and the signed-in school, then map each
/// unresolved op through [attentionList]. A known session with no user or tenant
/// (signed out, principal switch, revoked) is denied: another principal never
/// sees the queue. A known session with no school, and a row of another school,
/// shows no school work; the person's rows with no school are listed apart. An
/// unknown scope is the legacy unfenced mode used before auth runs.
OfflineAttentionSnapshot buildAttentionSnapshot(
  Iterable<SyncOperation> all, {
  required bool scopeKnown,
  String? userId,
  String? tenantId,
  int maxRetries = SyncQueueManager.maxRetries,
}) {
  if (scopeKnown && (userId == null || tenantId == null)) {
    return const OfflineAttentionSnapshot.denied();
  }
  // Read here, so the list and the support export share one school.
  final school = SyncSessionFence.organizationId;
  final visible = scopeKnown
      ? all.where(
          (op) =>
              op.userId == userId &&
              op.tenantId == tenantId &&
              school != null &&
              school.isNotEmpty &&
              op.organizationId == school,
        )
      : all;
  final items = attentionList(visible, maxRetries: maxRetries);
  final ids = {for (final item in items) item.operationId};
  return OfflineAttentionSnapshot(
    access: AttentionAccess.allowed,
    unmatched: List.unmodifiable(
      scopeKnown
          ? all.where((op) => isUnmatchedRow(op, userId, tenantId))
          : const <SyncOperation>[],
    ),
    items: List.unmodifiable(items),
    operations: Map.unmodifiable({
      for (final op in visible)
        if (ids.contains(op.id)) op.id: op,
    }),
  );
}

final offlineAttentionProvider =
    FutureProvider.autoDispose<OfflineAttentionSnapshot>(
  (ref) async {
    final queue = ref.watch(syncQueueProvider);
    // Rebuild on every durable queue mutation so the list stays live.
    void onChange() => ref.invalidateSelf();
    queue.addListener(onChange);
    ref.onDispose(() => queue.removeListener(onChange));
    return buildAttentionSnapshot(
      queue.all,
      scopeKnown: SyncSessionFence.hasKnownSessionScope,
      userId: SyncSessionFence.userId,
      tenantId: SyncSessionFence.tenantId,
    );
  },
  // A queue that cannot be read is a typed error state, not a retry loop.
  retry: (_, __) => null,
);
