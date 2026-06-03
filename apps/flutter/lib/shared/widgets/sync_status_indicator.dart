import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/offline/connectivity_monitor.dart';
import '../../core/offline/sync_service.dart';

/// Compact sync status indicator for the app bar
/// Per UX_SPEC.md: small icon, non-intrusive, shows pending count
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
}
