import 'package:material_ui/material_ui.dart';

import '../../../core/offline/sync_next_action.dart';
import '../../../l10n/l10n_context.dart';
import '../../../l10n/sync/sync_l10n.dart';
import '../data/sync_repair_scope.dart';
import 'sync_next_action_label.dart';

/// Recovery point, unsynced count and the RPO statement (FR-023, FR-024).
/// It states what is only on this device and never claims lost bytes can be
/// recovered.
class SyncRepairDisclosureSection extends StatelessWidget {
  const SyncRepairDisclosureSection({super.key, required this.scope});

  final SyncRepairScope scope;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final theme = Theme.of(context);
    final point = scope.recoveryPoint;
    final material = MaterialLocalizations.of(context);
    final pointText = point == null
        ? l10n.syncRepairRecoveryPointNone
        : l10n.syncRepairRecoveryPoint(
            '${material.formatMediumDate(point)} '
            '${material.formatTimeOfDay(TimeOfDay.fromDateTime(point))}',
          );
    return Semantics(
      container: true,
      liveRegion: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Semantics(
            header: true,
            child: Text(
              l10n.syncRepairRpoHeading,
              style: theme.textTheme.titleMedium,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            l10n.syncRepairUnsyncedCount(scope.unsyncedCount),
            key: const ValueKey('repair-unsynced-count'),
          ),
          const SizedBox(height: 4),
          Text(pointText, key: const ValueKey('repair-recovery-point')),
          const SizedBox(height: 4),
          Text(
            context.syncL10n.syncRepairRpoStatement,
            key: const ValueKey('repair-rpo-statement'),
          ),
          if (scope.lockedForeignCount > 0) ...[
            const SizedBox(height: 8),
            Text(
              l10n.syncRepairLocked(scope.lockedForeignCount),
              key: const ValueKey('repair-locked-foreign'),
            ),
          ],
          if (scope.otherSchoolCount > 0) ...[
            const SizedBox(height: 8),
            Text(
              context.syncL10n.syncRepairNotThisSchool(scope.otherSchoolCount),
              key: const ValueKey('repair-other-school'),
            ),
          ],
        ],
      ),
    );
  }
}

/// Own intents needing attention (409, 401, timeout, exhausted retries,
/// indeterminate) with their typed next action. Listing never deletes.
class SyncRepairAttentionSection extends StatelessWidget {
  const SyncRepairAttentionSection({super.key, required this.scope});

  final SyncRepairScope scope;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(
          header: true,
          child: Text(
            l10n.syncRepairAttentionHeading,
            style: Theme.of(context).textTheme.titleMedium,
          ),
        ),
        if (scope.attention.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Text(l10n.syncRepairNoAttention),
          ),
        for (final item in scope.attention)
          ListTile(
            key: ValueKey('repair-attention-${item.operation.id}'),
            contentPadding: EdgeInsets.zero,
            leading: Icon(_iconFor(item.nextAction)),
            title: Text(item.operation.table),
            subtitle: Text(localizedSyncNextAction(l10n, item.nextAction)),
          ),
      ],
    );
  }
}

IconData _iconFor(SyncNextAction action) => switch (action) {
      SyncNextAction.signInAgain => Icons.lock_outline,
      SyncNextAction.reviewConflict => Icons.call_split,
      SyncNextAction.retryWhenOnline => Icons.cloud_off_outlined,
      SyncNextAction.retryLater => Icons.schedule,
      SyncNextAction.reconcileIndeterminate => Icons.help_outline,
      SyncNextAction.copyThenDiscard => Icons.report_outlined,
      SyncNextAction.none => Icons.cloud_upload_outlined,
    };
