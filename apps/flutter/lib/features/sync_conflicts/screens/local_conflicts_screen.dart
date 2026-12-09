import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/offline/sync_next_action.dart';
import '../../../core/offline/sync_operation.dart';
import '../../../l10n/l10n_context.dart';
import '../../sync_repair/providers/sync_repair_providers.dart';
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

/// The signed-in principal's conflicted intents (US-57.5). Each stays queued
/// on this device with an explicit conflict; this screen offers no generic
/// keep-mine/server-wins discard, because that would erase evidence. A
/// resolvable intent opens the versioned conflict screen.
class LocalConflictsScreen extends ConsumerWidget {
  const LocalConflictsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = context.l10n;
    final conflicts = ref
        .watch(syncRepairScopeProvider)
        .attention
        .where((item) => item.nextAction == SyncNextAction.reviewConflict)
        .map((item) => item.operation)
        .toList(growable: false);
    return Scaffold(
      appBar: AppBar(title: Text(l10n.syncConflictLocalTitle)),
      body: conflicts.isEmpty
          ? Center(child: Text(l10n.syncConflictLocalEmpty))
          : ListView.separated(
              itemCount: conflicts.length,
              separatorBuilder: (_, __) => const Divider(height: 1),
              itemBuilder: (context, index) {
                final op = conflicts[index];
                final conflictId = serverConflictIdOf(op);
                return ListTile(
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
                  trailing: conflictId == null
                      ? null
                      : const Icon(Icons.chevron_right),
                  onTap: conflictId == null
                      ? null
                      : () => context.push(
                            '/sync/conflicts/${Uri.encodeComponent(conflictId)}',
                          ),
                );
              },
            ),
    );
  }
}
