import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/offline/connectivity_monitor.dart';
import '../providers/round_providers.dart';
import 'manual_procedure_panel.dart';

/// Pins the manual-procedure panel (FR-008) on a security screen whenever the
/// device is offline or the backend is unavailable. Online and reachable, it
/// renders nothing. It never shows "all clear" or completion language.
class SecurityOutagePanel extends ConsumerWidget {
  const SecurityOutagePanel({super.key, this.queuedSummary});

  /// Exactly which captures are queued (spec: the offline banner states it).
  final String? queuedSummary;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (!ref.watch(securityOutageProvider)) return const SizedBox.shrink();
    final online = ref.watch(isOnlineProvider);
    final reachable = ref.watch(securityBackendReachableProvider);
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SecurityManualProcedurePanel(
            connectivity: online,
            backendReachable: reachable,
          ),
          if (queuedSummary != null) ...[
            const SizedBox(height: 4),
            Row(
              children: [
                const Icon(Icons.cloud_upload_outlined, size: 20),
                const SizedBox(width: 8),
                Expanded(child: Text(queuedSummary!)),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
