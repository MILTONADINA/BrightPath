import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_service.dart';
import '../../../core/offline/sync_reset_disclosure.dart';
import '../../../core/offline/sync_queue.dart' show SyncQueueScopedOps;
import '../../../core/offline/sync_service.dart' show syncQueueProvider;
import '../../../l10n/l10n_context.dart';
import '../data/sync_repair_api.dart';
import '../data/sync_repair_reset.dart';
import '../providers/sync_repair_providers.dart';
import '../sync_failed_actions.dart';
import '../sync_repair_policy.dart';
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
  /// One reset decision keeps one intent across retries (idempotent replay).
  SyncRepairIntent? _resetIntent;
  bool _busy = false;

  Future<void> _reset() async {
    final l10n = context.l10n;
    final scope = ref.read(syncRepairScopeProvider);
    final disclosure = resetDisclosure(scope.ownUnsynced, clearsAll: false);
    final confirmed = await showDialog<bool>(
          context: context,
          builder: (dialogContext) => AlertDialog(
            title: Text(l10n.syncRepairResetWarningTitle),
            content: Semantics(
              liveRegion: true,
              label: disclosure.warningText,
              child: ExcludeSemantics(
                child: Text(
                  disclosure.warningText,
                  key: const ValueKey('repair-reset-warning'),
                ),
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(dialogContext, false),
                child: Text(l10n.syncRepairCancel),
              ),
              FilledButton(
                onPressed: () => Navigator.pop(dialogContext, true),
                child: Text(l10n.syncRepairResetConfirm),
              ),
            ],
          ),
        ) ??
        false;
    if (!confirmed || !mounted) return;
    final auth = ref.read(authProvider);
    final intent = _resetIntent ??= newUserResetIntent(scope);
    setState(() => _busy = true);
    final result = await resetOwnFailedIntents(
      policy: ref.read(syncRepairPolicyProvider),
      scope: scope,
      intent: intent,
      api: ref.read(syncRepairApiProvider),
      discardOwnFailed: (userId, tenantId) => ref
          .read(syncQueueProvider)
          .discardFailed(userId: userId, tenantId: tenantId),
      tenantId: auth.tenantId,
      userId: auth.user?.id,
    );
    if (!mounted) return;
    if (result.outcome != SyncRepairResetOutcome.notAcknowledged) {
      _resetIntent = null;
    }
    setState(() => _busy = false);
    final message = switch (result.outcome) {
      SyncRepairResetOutcome.done => l10n.syncRepairDone(result.deletedCount),
      SyncRepairResetOutcome.notAcknowledged => l10n.syncRepairAdvisoryFailed,
      SyncRepairResetOutcome.nothingToDelete => l10n.syncRepairNoAttention,
      SyncRepairResetOutcome.notPermitted => l10n.syncActionNotEnabled,
    };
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
          const SizedBox(height: 24),
          SyncRepairAttentionSection(scope: scope),
          const SizedBox(height: 24),
          if (!anyEffect) Text(l10n.syncActionNotEnabled),
          if (policy.exportOwnDetails)
            OutlinedButton.icon(
              key: const ValueKey('repair-export'),
              icon: const Icon(Icons.copy),
              label: Text(l10n.syncRepairExport),
              onPressed: scope.failedCount == 0
                  ? null
                  : () => copyFailedSyncOperations(context, ref),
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
