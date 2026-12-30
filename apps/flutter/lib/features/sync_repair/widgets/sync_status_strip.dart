import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/offline/sync_state.dart';
import '../../../core/offline/sync_status_derivation.dart';
import '../../../l10n/l10n_context.dart';

/// Production sync status line (FR-025, BP-OFFLINE-STATUS-UX-001).
///
/// Renders [syncStripStatusProvider], which derives from the authenticated
/// NestJS probe and the visible queue — never from Wi-Fi presence. It is
/// hidden when there is nothing to report: synchronized, or nobody signed in
/// with an empty queue. Signed out it never claims "unreachable" (no probe
/// ran) but still shows an open conflict or pending work. For a signed-in
/// principal an unreachable server or one open conflict always shows a
/// non-synchronized line. [onReview] opens
/// conflict review (open conflicts) or sync repair (everything else).
class SyncStatusStrip extends ConsumerWidget {
  const SyncStatusStrip({super.key, this.onReview});

  final void Function(bool hasConflicts)? onReview;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final status = ref.watch(syncStripStatusProvider);
    if (status == null || allChangesSynced(status)) {
      return const SizedBox.shrink();
    }
    final hasConflicts = ref.watch(syncStateProvider).conflictedCount > 0;
    final l10n = context.l10n;
    final label = localizedSyncDisplayStatus(l10n, status);
    final scheme = Theme.of(context).colorScheme;
    final (background, foreground, icon) = switch (status) {
      SyncDisplayStatus.unreachable => (
          scheme.surfaceContainerHighest,
          scheme.onSurface,
          Icons.cloud_off_outlined,
        ),
      SyncDisplayStatus.attention => (
          scheme.tertiaryContainer,
          scheme.onTertiaryContainer,
          Icons.report_outlined,
        ),
      _ => (
          scheme.secondaryContainer,
          scheme.onSecondaryContainer,
          Icons.cloud_upload_outlined,
        ),
    };
    final showReview = onReview != null &&
        (status == SyncDisplayStatus.attention || hasConflicts);
    return Semantics(
      container: true,
      liveRegion: true,
      label: l10n.syncStatusSemantics(label),
      child: Material(
        color: background,
        child: SafeArea(
          bottom: false,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            child: Row(
              children: [
                ExcludeSemantics(
                  child: Icon(icon, size: 18, color: foreground),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: ExcludeSemantics(
                    child: Text(
                      label,
                      key: const ValueKey('sync-status-label'),
                      style: TextStyle(color: foreground),
                    ),
                  ),
                ),
                if (showReview)
                  TextButton(
                    onPressed: () => onReview!(hasConflicts),
                    child: Text(l10n.syncStatusReview),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
