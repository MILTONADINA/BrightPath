import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/offline/native_offline_boundary.dart';
import 'offline_copy.dart';

/// Renders [child] only when [operationId] is ready. An unadmitted operation
/// shows the unavailable notice; an admitted one outside an admitted offline
/// envelope shows the explicit offline state and never says "saved"
/// (feature 27 FR-003; feature 39 FR-002). A ready offline operation shows the
/// device-loss RPO statement so local intent is never read as committed.
class NativeOperationGate extends ConsumerWidget {
  const NativeOperationGate({
    super.key,
    required this.operationId,
    required this.child,
  });

  final String operationId;
  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(nativeOperationStateProvider(operationId));
    if (state == NativeOperationState.ready) return child;
    final message = switch (state) {
      NativeOperationState.needsConnection => 'Needs a connection to finish.',
      NativeOperationState.locked => kLockedMessage,
      _ => 'This is not available in this release.',
    };
    return Scaffold(
      appBar: AppBar(),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Semantics(
            liveRegion: true,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  message,
                  key: Key('native-operation-gate-${state.name}'),
                  textAlign: TextAlign.center,
                ),
                if (state == NativeOperationState.needsConnection)
                  const Padding(
                    padding: EdgeInsets.only(top: 12),
                    child: Text(
                      kExplicitOfflineMessage,
                      key: Key('native-operation-gate-explicit-offline'),
                      textAlign: TextAlign.center,
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
