import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_service.dart';
import '../../../core/offline/sync_operation.dart';
import '../../../core/offline/sync_queue.dart' show SyncQueueScopedOps;
import '../../../core/offline/sync_service.dart' show syncQueueProvider;
import '../../../l10n/l10n_context.dart';
import '../../../l10n/sync/sync_l10n.dart';
import '../../offline_attention/unmatched_work_section.dart';
import '../data/sync_repair_api.dart';
import '../data/sync_repair_reset.dart';
import '../providers/sync_repair_providers.dart';
import '../sync_failed_actions.dart';
import '../sync_repair_policy.dart';
import '../widgets/sync_repair_reset_warning.dart';
import '../widgets/sync_repair_sections.dart';

/// Authorized local repair/reset (FR-023, FR-024, US-57.6).
///
/// Always discloses the recovery point, the unsynced count and the RPO
/// statement, and lists every own intent needing attention with its typed
/// next action. Export, quarantine and reset appear only where the release
/// policy permits (deny by default). A reset warns accessibly, needs a
/// server-acknowledged advisory first, and deletes only this principal's own
/// failed intents; another principal's intents stay locked.
class SyncRepairScreen extends ConsumerStatefulWidget {
  const SyncRepairScreen({super.key});

  @override
  ConsumerState<SyncRepairScreen> createState() => _SyncRepairScreenState();
}

class _SyncRepairScreenState extends ConsumerState<SyncRepairScreen> {
  bool _busy = false;

  Future<void> _export(Iterable<SyncOperation> operations) =>
      copyFailedSyncOperations(
        context,
        ref,
        operations: operations,
        copied: context.l10n.syncRepairExportDone,
        unavailable: context.l10n.syncRepairExportUnavailable,
      );

  Future<void> _reset() async {
    final l10n = context.l10n;
    final syncL10n = context.syncL10n;
    // Read the queue again: the warning counts what is there now.
    ref.invalidate(syncRepairScopeProvider);
    final scope = ref.read(syncRepairScopeProvider);
    final warned = ref.read(authProvider);
    final choice = await showSyncRepairResetWarning(
      context,
      scope: scope,
      offerExport: ref.read(syncRepairPolicyProvider).exportOwnDetails,
    );
    if (!mounted || choice == null) return;
    if (choice == SyncRepairResetChoice.export) {
      return _export(
        scope.ownUnsynced.where((op) => scope.failedIds.contains(op.id)),
      );
    }
    // The container outlives this screen if the user leaves mid-request.
    final container = ProviderScope.containerOf(context, listen: false);
    final pending = ref.read(pendingResetIntentProvider.notifier);
    setState(() => _busy = true);
    final SyncRepairResetResult result;
    try {
      result = await resetOwnFailedIntents(
        policy: ref.read(syncRepairPolicyProvider),
        scope: scope,
        intent: pending.forScope(scope),
        api: ref.read(syncRepairApiProvider),
        readDevice: () {
          final now = container.read(authProvider);
          return (
            operations: container.read(syncQueueProvider).all,
            tenantId: now.tenantId,
            userId: now.user?.id,
            schoolId: now.organizationId,
          );
        },
        discardOwnFailed: (userId, tenantId) =>
            container.read(syncQueueProvider).discardFailed(
                  userId: userId,
                  tenantId: tenantId,
                  ids: scope.failedIds,
                ),
        tenantId: warned.tenantId,
        userId: warned.user?.id,
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
    // A retry of either replays the same advisory.
    if (result.outcome != SyncRepairResetOutcome.notAcknowledged &&
        result.outcome != SyncRepairResetOutcome.deleteFailed) {
      pending.settle();
    }
    if (!mounted) return;
    final message = switch (result.outcome) {
      SyncRepairResetOutcome.done => l10n.syncRepairDone(result.deletedCount),
      SyncRepairResetOutcome.notAcknowledged => l10n.syncRepairAdvisoryFailed,
      SyncRepairResetOutcome.nothingToDelete => l10n.syncRepairNoAttention,
      SyncRepairResetOutcome.notPermitted => l10n.syncActionNotEnabled,
      SyncRepairResetOutcome.deleteFailed => syncL10n.syncRepairDeleteFailed,
      SyncRepairResetOutcome.changed ||
      SyncRepairResetOutcome.principalChanged =>
        null,
    };
    if (result.outcome == SyncRepairResetOutcome.changed) return _reset();
    if (message == null) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final scope = ref.watch(syncRepairScopeProvider);
    final policy = ref.watch(syncRepairPolicyProvider);
    final anyEffect =
        policy.exportOwnDetails || policy.quarantine || policy.resetFailed;
    return Scaffold(
      appBar: AppBar(title: Text(l10n.syncRepairTitle)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SyncRepairDisclosureSection(scope: scope),
          const UnmatchedWorkNotice(),
          const SizedBox(height: 24),
          SyncRepairAttentionSection(scope: scope),
          const SizedBox(height: 24),
          if (!anyEffect)
            Semantics(liveRegion: true, child: Text(l10n.syncActionNotEnabled)),
          if (_busy)
            Semantics(
              liveRegion: true,
              child: Column(
                children: [
                  const LinearProgressIndicator(),
                  Text(l10n.loading),
                ],
              ),
            ),
          if (policy.exportOwnDetails)
            OutlinedButton.icon(
              key: const ValueKey('repair-export'),
              icon: const Icon(Icons.copy),
              label: Text(l10n.syncRepairExport),
              onPressed: scope.failedCount == 0
                  ? null
                  : () => _export(scope.ownUnsynced),
            ),
          if (policy.quarantine)
            OutlinedButton.icon(
              key: const ValueKey('repair-quarantine'),
              icon: const Icon(Icons.inventory_2_outlined),
              label: Text(l10n.syncRepairQuarantine),
              // No quarantine operation is specified yet (notes.md).
              onPressed: null,
            ),
          if (policy.resetFailed)
            Semantics(
              hint: l10n.syncRepairResetWarningTitle,
              child: FilledButton.icon(
                key: const ValueKey('repair-reset'),
                icon: const Icon(Icons.delete_outline),
                label: Text(l10n.syncRepairReset),
                onPressed: _busy || scope.failedCount == 0 ? null : _reset,
              ),
            ),
        ],
      ),
    );
  }
}
