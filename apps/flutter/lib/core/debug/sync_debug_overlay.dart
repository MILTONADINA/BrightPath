import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../offline/sync_service.dart';
import '../offline/connectivity_monitor.dart';
import '../offline/sync_status_derivation.dart';
import '../offline/sync_reset_disclosure.dart';

part 'sync_debug_overlay_panels.dart';

/// Debug overlay showing sync queue status.
/// Only visible when [kDebugMode] is true — never in release builds.
class SyncDebugOverlay extends ConsumerStatefulWidget {
  final Widget child;

  const SyncDebugOverlay({super.key, required this.child});

  @override
  ConsumerState<SyncDebugOverlay> createState() => _SyncDebugOverlayState();
}

class _SyncDebugOverlayState extends ConsumerState<SyncDebugOverlay> {
  bool _expanded = false;

  @override
  Widget build(BuildContext context) {
    if (!kDebugMode) return widget.child;

    final syncState = ref.watch(syncStateProvider);
    final isOnline = ref.watch(isOnlineProvider);
    final displayStatus = ref.watch(syncDisplayStatusProvider);

    return Stack(
      children: [
        widget.child,
        Positioned(
          bottom: 8,
          left: 8,
          child: GestureDetector(
            onTap: () => setState(() => _expanded = !_expanded),
            child: _expanded
                ? _ExpandedPanel(
                    syncState: syncState,
                    isOnline: isOnline,
                    displayStatus: displayStatus,
                    onClose: () => setState(() => _expanded = false),
                    onForceSync: () =>
                        ref.read(syncServiceProvider).processQueue(force: true),
                    onClearQueue: () async {
                      final disclosure = resetDisclosure(
                        ref.read(syncQueueProvider).all,
                        clearsAll: true,
                      );
                      final confirmed = await showDialog<bool>(
                        context: context,
                        builder: (ctx) => AlertDialog(
                          title: const Text('Clear sync queue?'),
                          content: Semantics(
                            liveRegion: true,
                            child: Text(disclosure.warningText),
                          ),
                          actions: [
                            TextButton(
                                onPressed: () => Navigator.pop(ctx, false),
                                child: const Text('Cancel'),),
                            FilledButton(
                                onPressed: () => Navigator.pop(ctx, true),
                                child: const Text('Clear'),),
                          ],
                        ),
                      );
                      if (confirmed == true) {
                        await ref.read(syncQueueProvider).clearAll();
                      }
                    },
                  )
                : _CompactChip(
                    pending: syncState.pendingCount,
                    failed: syncState.failedCount,
                    isOnline: isOnline,
                  ),
          ),
        ),
      ],
    );
  }
}
