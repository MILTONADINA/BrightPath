import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/auth/sync_session_fence.dart';
import '../../core/offline/connectivity_monitor.dart';
import '../../core/offline/sync_queue_conflict_ops.dart';
import '../../core/offline/sync_service.dart';

/// Compact sync status indicator for the app bar
/// Per UX_SPEC.md: small icon, non-intrusive, shows pending count
///
/// R7-14: when the server returns HTTP 409 the offline op is parked as
/// `conflicted` (server-wins, the local edit is NOT replayed). Before this fix
/// the indicator still showed the green `cloud_done` "All synced" state, so a
/// teacher/nurse's dropped offline edit was completely invisible. Now a
/// conflict shows a distinct amber `sync_problem` badge that opens a resolution
/// sheet — the user can keep their change (re-apply on top of the server value)
/// or discard it (accept the server value). Conflicts are surfaced ABOVE the
/// green synced state so they are never masked.
class SyncStatusIndicator extends ConsumerWidget {
  const SyncStatusIndicator({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isOnline = ref.watch(isOnlineProvider);
    final syncState = ref.watch(syncStateProvider);

    if (!isOnline) {
      return const Tooltip(
        message: 'Offline — changes will sync when connected',
        child: Icon(Icons.cloud_off, size: 20, color: Colors.orange),
      );
    }

    if (syncState.pendingCount > 0) {
      return Tooltip(
        message: '${syncState.pendingCount} changes syncing...',
        child: Badge(
          label: Text('${syncState.pendingCount}'),
          child: const Icon(Icons.sync, size: 20),
        ),
      );
    }

    // R7-14: surface conflicts BEFORE failures/synced so a dropped offline edit
    // is never masked by the green "All synced" state. Tap to resolve.
    if (syncState.conflictedCount > 0) {
      return Tooltip(
        message: '${syncState.conflictedCount} changes need review '
            '— a newer server version exists',
        child: InkWell(
          onTap: () => _showConflictSheet(context, ref),
          child: Badge(
            label: Text('${syncState.conflictedCount}'),
            backgroundColor: Colors.amber.shade800,
            child: const Icon(Icons.merge_type, size: 20, color: Colors.amber),
          ),
        ),
      );
    }

    if (syncState.failedCount > 0) {
      return Tooltip(
        message: '${syncState.failedCount} sync failures',
        child: Badge(
          label: Text('${syncState.failedCount}'),
          backgroundColor: Colors.red,
          child: const Icon(Icons.sync_problem, size: 20, color: Colors.red),
        ),
      );
    }

    return const Tooltip(
      message: 'All synced',
      child: Icon(Icons.cloud_done, size: 20, color: Colors.green),
    );
  }

  void _showConflictSheet(BuildContext context, WidgetRef ref) {
    final userId = SyncSessionFence.userId;
    final tenantId = SyncSessionFence.tenantId;
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (sheetContext) => _SyncConflictSheet(
        count: ref.read(syncStateProvider).conflictedCount,
        onKeepMine: () async {
          final queue = ref.read(syncQueueProvider);
          if (SyncSessionFence.hasKnownSessionScope &&
              (SyncSessionFence.userId != userId ||
                  SyncSessionFence.tenantId != tenantId ||
                  userId == null ||
                  tenantId == null)) {
            return;
          }
          await queue.requeueConflicted(userId: userId, tenantId: tenantId);
          // Drain immediately so the re-applied change syncs now (best-effort;
          // the periodic timer also picks it up).
          try {
            await ref.read(syncServiceProvider).processQueue();
          } catch (_) {
            // API client may be unavailable; periodic sync replays it later.
          }
        },
        onAcceptServer: () async {
          if (SyncSessionFence.hasKnownSessionScope &&
              (SyncSessionFence.userId != userId ||
                  SyncSessionFence.tenantId != tenantId ||
                  userId == null ||
                  tenantId == null)) {
            return;
          }
          await ref
              .read(syncQueueProvider)
              .discardConflicted(userId: userId, tenantId: tenantId);
        },
      ),
    );
  }
}

/// Resolution sheet for conflicted offline writes (R7-14). Keep-mine re-applies
/// the local change on top of the server value; accept-server discards it.
class _SyncConflictSheet extends StatelessWidget {
  const _SyncConflictSheet({
    required this.count,
    required this.onKeepMine,
    required this.onAcceptServer,
  });

  final int count;
  final Future<void> Function() onKeepMine;
  final Future<void> Function() onAcceptServer;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final label = count == 1 ? 'change' : 'changes';
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Icon(Icons.merge_type, color: Colors.amber.shade800),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    'Sync conflict',
                    style: theme.textTheme.titleMedium
                        ?.copyWith(fontWeight: FontWeight.bold),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Text(
              '$count offline $label could not be saved because the server '
              'has a newer version. Choose how to resolve.',
              style: theme.textTheme.bodyMedium,
            ),
            const SizedBox(height: 20),
            FilledButton.icon(
              icon: const Icon(Icons.upload),
              label: const Text('Keep my changes'),
              onPressed: () async {
                await onKeepMine();
                if (context.mounted) Navigator.of(context).pop();
              },
            ),
            const SizedBox(height: 8),
            OutlinedButton.icon(
              icon: const Icon(Icons.cloud_download),
              label: const Text('Use the server version'),
              onPressed: () async {
                await onAcceptServer();
                if (context.mounted) Navigator.of(context).pop();
              },
            ),
          ],
        ),
      ),
    );
  }
}
