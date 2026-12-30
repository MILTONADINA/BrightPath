import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/auth_service.dart';
import '../../core/auth/sync_session_fence.dart';
import '../../core/offline/sync_failed_operations_copy.dart';
import '../../core/offline/sync_queue.dart';
import '../../core/offline/sync_service.dart' show syncQueueProvider;
import 'offline_attention_provider.dart';

/// Copy-out export for "Needs attention". Failed work goes through the
/// existing owner-scoped [buildFailedOperationsCopyText]; conflicted and
/// still-pending attention work is appended in the same shape so the user
/// can hand every unresolved change to support without retrying poison.
String? buildAttentionCopyText({
  required OfflineAttentionSnapshot snapshot,
  required String? tenantId,
  required String? userId,
  Set<String>? onlyOperationIds,
}) {
  if (snapshot.access == AttentionAccess.denied) return null;
  if (tenantId == null || userId == null) return null;
  bool selected(SyncOperation op) =>
      onlyOperationIds == null || onlyOperationIds.contains(op.id);
  final operations = snapshot.operations.values.where(selected).toList();
  final failedText = buildFailedOperationsCopyText(
    operations: operations,
    tenantId: tenantId,
    userId: userId,
  );
  final others = [
    for (final item in snapshot.items)
      if (snapshot.operations[item.operationId] case final op?)
        if (selected(op) &&
            op.status != SyncStatus.failed &&
            op.tenantId == tenantId &&
            op.userId == userId)
          {
            'operationId': op.id,
            'operationType': op.type.name,
            'table': op.table,
            'entityId': op.entityId,
            'state': item.reason.name,
            'nextAction': item.nextAction.name,
            'lastError': op.lastError,
            'payload': op.data,
          },
  ];
  if (failedText == null && others.isEmpty) return null;
  final failed = failedText == null
      ? const <String, Object?>{}
      : Map<String, Object?>.from(jsonDecode(failedText) as Map);
  return const JsonEncoder.withIndent('  ').convert({
    ...failed,
    if (others.isNotEmpty) 'otherChangesNeedingAttention': others,
  });
}

/// Copy the export to the clipboard and confirm. Nothing is deleted.
Future<void> copyAttentionDetails(
  BuildContext context,
  WidgetRef ref, {
  Set<String>? onlyOperationIds,
}) async {
  final auth = ref.read(authProvider);
  String? text;
  try {
    // Read the durable queue directly so the export works from screens that
    // do not watch the attention list (side states, support).
    final snapshot = buildAttentionSnapshot(
      ref.read(syncQueueProvider).all,
      scopeKnown: SyncSessionFence.hasKnownSessionScope,
      userId: SyncSessionFence.userId,
      tenantId: SyncSessionFence.tenantId,
    );
    text = buildAttentionCopyText(
      snapshot: snapshot,
      tenantId: auth.tenantId,
      userId: auth.user?.id,
      onlyOperationIds: onlyOperationIds,
    );
  } catch (_) {
    text = null; // queue unreadable: say so, delete nothing
  }
  final messenger = ScaffoldMessenger.maybeOf(context);
  if (text == null) {
    messenger?.showSnackBar(
      const SnackBar(content: Text('Change details unavailable')),
    );
    return;
  }
  await Clipboard.setData(ClipboardData(text: text));
  messenger?.showSnackBar(
    const SnackBar(content: Text('Change details copied for support')),
  );
}
