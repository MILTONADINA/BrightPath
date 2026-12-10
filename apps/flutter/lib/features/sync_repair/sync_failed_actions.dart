import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/auth_service.dart';
import '../../core/auth/sync_session_fence.dart';
import '../../core/offline/sync_failed_operations_copy.dart';
import '../../core/offline/sync_queue.dart';
import '../../core/offline/sync_reset_disclosure.dart';
import '../../core/offline/sync_service.dart';

/// Failed-intent actions behind the production [SyncStatusBanner]. Extracted
/// from core/offline/sync_status_banner.dart (Flutter file cap) without
/// changing behaviour: every action is fenced to the signed-in principal.

/// F-007: resurrect permanently-failed ops (failed→pending, retries=0) and
/// drain. An untouched fence is the legacy/test-unfenced mode; once auth has
/// initialized, signed-out or half-hydrated scope fails closed.
Future<void> retryFailedSyncOperations(WidgetRef ref) async {
  try {
    final userId = SyncSessionFence.userId;
    final tenantId = SyncSessionFence.tenantId;
    if (SyncSessionFence.hasKnownSessionScope &&
        (userId == null || tenantId == null)) {
      return;
    }
    await ref
        .read(syncQueueProvider)
        .requeueFailed(userId: userId, tenantId: tenantId);
    ref.read(syncServiceProvider).processQueue(force: true);
  } catch (_) {
    // syncServiceProvider may throw if the API client is not ready yet; the
    // periodic sync picks the requeued ops up next cycle regardless.
  }
}

/// Copies the principal's own failed-intent details (export, FR-023).
Future<void> copyFailedSyncOperations(
  BuildContext context,
  WidgetRef ref,
) async {
  final auth = ref.read(authProvider);
  final userId = auth.user?.id;
  final tenantId = auth.tenantId;
  final copyText = userId == null || tenantId == null
      ? null
      : buildFailedOperationsCopyText(
          operations: ref.read(syncQueueProvider).all,
          tenantId: tenantId,
          userId: userId,
        );
  if (copyText == null) {
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Failed change details unavailable')),
      );
    }
    return;
  }
  await Clipboard.setData(ClipboardData(text: copyText));
  if (context.mounted) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Failed change details copied')),
    );
  }
}

/// Discards the principal's own failed intents after an accessible warning
/// that names the unsynced loss (FR-023, FR-025).
Future<void> discardFailedSyncOperations(
  BuildContext context,
  WidgetRef ref,
) async {
  final auth = ref.read(authProvider);
  final userId = auth.user?.id;
  final tenantId = auth.tenantId;
  if (userId == null || tenantId == null) return;
  final disclosure = resetDisclosure(
    ref
        .read(syncQueueProvider)
        .all
        .where((op) => op.tenantId == tenantId && op.userId == userId),
    clearsAll: false,
  );
  final confirmed = await showDialog<bool>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: const Text('Discard failed changes?'),
          content: Semantics(
            liveRegion: true,
            child: Text(disclosure.warningText),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogContext, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(dialogContext, true),
              child: const Text('Discard'),
            ),
          ],
        ),
      ) ??
      false;
  if (!confirmed) return;
  await ref
      .read(syncQueueProvider)
      .discardFailed(userId: userId, tenantId: tenantId);
}
