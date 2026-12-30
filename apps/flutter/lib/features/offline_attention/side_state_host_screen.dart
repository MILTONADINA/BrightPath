import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/offline/native_side_states.dart';
import 'offline_attention_routes_paths.dart';
import 'side_state_actions.dart';

/// Signature of the primary-action runner; replaceable in widget tests.
typedef SideStateActionRunner = Future<void> Function(
  BuildContext context,
  WidgetRef ref,
  SideStateAction action,
);

/// Hosts one of the five Feature 25 side states (FR-007, US-25.3) with its
/// own primary action and a support route. Each state is shown because the
/// backend answered with that registered code; the phone's network interface
/// is never presented as backend reachability.
class SideStateHostScreen extends ConsumerWidget {
  const SideStateHostScreen({
    super.key,
    required this.state,
    this.runAction = runSideStateAction,
  });

  final NativeSideState state;
  final SideStateActionRunner runAction;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final spec = sideStateSpecs[state]!;
    return Scaffold(
      key: ValueKey('side-state-screen-${state.name}'),
      appBar: AppBar(title: Text(spec.title)),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: Center(
                child: SingleChildScrollView(
                  child: NativeSideStateView(
                    state: state,
                    onAction: (action) => runAction(context, ref, action),
                  ),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
              child: TextButton.icon(
                key: ValueKey('side-state-support-${state.name}'),
                style: TextButton.styleFrom(minimumSize: const Size(48, 48)),
                onPressed: () => context.push(supportPathFor(state)),
                icon: const Icon(Icons.support_agent),
                label: const Text('Get help with this'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
