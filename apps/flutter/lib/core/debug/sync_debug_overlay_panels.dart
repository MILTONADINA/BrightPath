part of 'sync_debug_overlay.dart';

class _CompactChip extends StatelessWidget {
  final int pending;
  final int failed;
  final bool isOnline;

  const _CompactChip(
      {required this.pending, required this.failed, required this.isOnline,});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: Colors.black87,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Text(
        '↑$pending ${failed > 0 ? '⚠$failed ' : ''}${isOnline ? '✓ Online' : '✗ Offline'}',
        style: const TextStyle(
            color: Colors.white, fontSize: 10, fontFamily: 'monospace',),
      ),
    );
  }
}

class _ExpandedPanel extends StatelessWidget {
  final SyncState syncState;
  final bool isOnline;
  final SyncDisplayStatus displayStatus;
  final VoidCallback onClose;
  final VoidCallback onForceSync;
  final VoidCallback onClearQueue;

  const _ExpandedPanel({
    required this.syncState,
    required this.isOnline,
    required this.displayStatus,
    required this.onClose,
    required this.onForceSync,
    required this.onClearQueue,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      color: Colors.grey.shade900,
      child: SizedBox(
        width: 220,
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Sync Debug',
                      style: TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.bold,
                          fontSize: 12,),),
                  GestureDetector(
                      onTap: onClose,
                      child: const Icon(Icons.close,
                          color: Colors.white, size: 16,),),
                ],
              ),
              const Divider(color: Colors.white24, height: 12),
              _Row('Network', isOnline ? 'Online ✓' : 'Offline ✗',
                  isOnline ? Colors.green : Colors.red,),
              _Row(
                  'Status',
                  syncDisplayStatusLabel(displayStatus),
                  displayStatus == SyncDisplayStatus.synchronized
                      ? Colors.green
                      : Colors.amber,),
              _Row('Pending', '${syncState.pendingCount}', Colors.amber),
              _Row('Failed', '${syncState.failedCount}',
                  syncState.failedCount > 0 ? Colors.red : Colors.green,),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: onForceSync,
                      style: OutlinedButton.styleFrom(
                          foregroundColor: Colors.white,
                          side: const BorderSide(color: Colors.white24),
                          padding: EdgeInsets.zero,),
                      child: const Text('Sync Now',
                          style: TextStyle(fontSize: 10),),
                    ),
                  ),
                  const SizedBox(width: 4),
                  Expanded(
                    child: OutlinedButton(
                      onPressed: onClearQueue,
                      style: OutlinedButton.styleFrom(
                          foregroundColor: Colors.red,
                          side: const BorderSide(color: Colors.red),
                          padding: EdgeInsets.zero,),
                      child:
                          const Text('Clear', style: TextStyle(fontSize: 10)),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Row extends StatelessWidget {
  final String label;
  final String value;
  final Color color;

  const _Row(this.label, this.value, this.color);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label,
              style: const TextStyle(color: Colors.white70, fontSize: 11),),
          Text(value,
              style: TextStyle(
                  color: color, fontSize: 11, fontWeight: FontWeight.bold,),),
        ],
      ),
    );
  }
}
