import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/auth/auth_service.dart';
import '../../../core/offline/sync_next_action.dart';
import '../../../core/offline/sync_operation.dart';
import '../../../l10n/l10n_context.dart';
import '../../sync_repair/data/sync_conflict_discard.dart';
import '../../sync_repair/providers/sync_repair_providers.dart';
import '../../offline_attention/unmatched_work_section.dart';
import '../../sync_repair/sync_repair_policy.dart';
import '../../sync_repair/widgets/sync_conflict_discard_button.dart';
import '../../sync_repair/widgets/sync_next_action_label.dart';

/// Payload key under which the drain records the server conflict id of a 409
/// (FR-021). Until the drain records it (see notes.md), a conflicted intent is
/// listed as kept-on-device without a resolve link.
const kServerConflictIdKey = '_conflict_id';

/// Server conflict id recorded on a conflicted intent, if any.
String? serverConflictIdOf(SyncOperation op) {
  final value = op.data[kServerConflictIdKey];
  return value is String && value.isNotEmpty ? value : null;
}

/// The signed-in person's conflicted intents of this tenant and school
/// (US-57.5). A resolvable intent opens the versioned conflict screen. A row the
/// server cannot resolve here (no conflict id, or the policy denies it) offers
/// the server version for that one row: confirmed, recorded on the device.
class LocalConflictsScreen extends ConsumerWidget {
  const LocalConflictsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = context.l10n;
    final auth = ref.watch(authProvider);
    final owner = conflictOwnerOf(
      auth.user?.id,
      auth.tenantId,
      auth.organizationId,
    );
    final resolves = ref.watch(syncRepairPolicyProvider).resolveConflicts;
    final conflicts = ref
        .watch(syncRepairScopeProvider)
        .attention
        .where((item) => item.nextAction == SyncNextAction.reviewConflict)
        .map((item) => item.operation)
        .where((op) => owner != null && ownsRow(owner, op))
        .toList(growable: false);
    return Scaffold(
      appBar: AppBar(title: Text(l10n.syncConflictLocalTitle)),
      // A conflict with no school is not listed here; say where it is.
      bottomNavigationBar: const SafeArea(child: UnmatchedWorkNotice()),
      body: conflicts.isEmpty
          ? Center(child: Text(l10n.syncConflictLocalEmpty))
          : ListView.separated(
              itemCount: conflicts.length,
              separatorBuilder: (_, __) => const Divider(height: 1),
              itemBuilder: (context, index) {
                final op = conflicts[index];
                final conflictId = serverConflictIdOf(op);
                final row = ListTile(
                  key: ValueKey('local-conflict-${op.id}'),
                  leading: const Icon(Icons.call_split),
                  title: Text(l10n.syncConflictLocalKept(op.table)),
                  subtitle: Text(
                    conflictId == null
                        ? l10n.syncConflictLocalNoServerId
                        : localizedSyncNextAction(
                            l10n,
                            SyncNextAction.reviewConflict,
                          ),
                  ),
                  trailing: conflictId == null || !resolves
                      ? null
                      : const Icon(Icons.chevron_right),
                  // Offered only where the release resolves conflicts: the
                  // versioned screen is refused otherwise.
                  onTap: conflictId == null || !resolves
                      ? null
                      : () => context.push(
                            '/sync/conflicts/${Uri.encodeComponent(conflictId)}',
                          ),
                );
                if (conflictId != null && resolves) return row;
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    row,
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                      child: SyncConflictDiscardButton(
                        key: ValueKey('local-conflict-use-server-${op.id}'),
                        operation: op,
                      ),
                    ),
                  ],
                );
              },
            ),
    );
  }
}
