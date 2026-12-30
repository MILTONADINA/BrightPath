import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/auth_service.dart';
import '../../core/auth/sync_session_fence.dart';
import '../../core/offline/sync_failed_operations_copy.dart';
import '../../core/offline/sync_queue.dart';
import '../../core/offline/sync_service.dart';
import '../../l10n/l10n_context.dart';
import '../../l10n/sync/sync_l10n.dart';
import 'sync_repair_policy.dart';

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
/// [operations] narrows the copy to the rows a reset warning counted. The
/// message defaults are the banner's; the repair screen passes its own.
Future<void> copyFailedSyncOperations(
  BuildContext context,
  WidgetRef ref, {
  Iterable<SyncOperation>? operations,
  String? copied,
  String? unavailable,
}) async {
  final done = copied ?? context.syncL10n.syncBannerCopied;
  final missing = unavailable ?? context.syncL10n.syncBannerCopyUnavailable;
  final auth = ref.read(authProvider);
  final userId = auth.user?.id;
  final tenantId = auth.tenantId;
  // The banner's copy leaves out other schools' rows. A row with no school
  // stays in: no screen offers it, so this is the only way to keep it.
  final school = auth.organizationId;
  final copyText = userId == null || tenantId == null
      ? null
      : buildFailedOperationsCopyText(
          operations: operations ??
              ref.read(syncQueueProvider).all.where(
                    (op) =>
                        op.organizationId.isEmpty ||
                        op.organizationId == school,
                  ),
          tenantId: tenantId,
          userId: userId,
        );
  if (copyText != null) {
    await Clipboard.setData(ClipboardData(text: copyText));
  }
  if (context.mounted) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(copyText == null ? missing : done)),
    );
  }
}

/// The banner's Discard (FR-023, FR-025). It deletes nothing itself: the one
/// reset path is the Sync Repair screen, which needs the release policy, a
/// warning and a server-acknowledged advisory. [openRepair] goes through the
/// router because the banner sits above the Navigator.
void discardFailedFromBanner(
  BuildContext context,
  WidgetRef ref, {
  required VoidCallback openRepair,
}) {
  if (ref.read(syncRepairPolicyProvider).resetFailed) {
    openRepair();
    return;
  }
  ScaffoldMessenger.of(context).showSnackBar(
    SnackBar(content: Text(context.l10n.syncActionNotEnabled)),
  );
}
