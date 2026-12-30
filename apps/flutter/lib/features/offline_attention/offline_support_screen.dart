import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/offline/native_side_states.dart';
import 'attention_copy.dart';
import 'attention_export.dart';
import 'offline_attention_provider.dart';
import 'offline_attention_routes_paths.dart';

const Map<NativeSideState, String> _supportGuidance = {
  NativeSideState.unauthorized:
      'If signing in keeps failing, ask your school administrator to check '
      'your account. The same message is shown whether or not an account '
      'exists.',
  NativeSideState.revoked:
      'Your school administrator can restore access. Changes you recorded '
      'are kept on this phone; share their details so nothing is lost.',
  NativeSideState.profileDisabled:
      'Your school decides which features are turned on. Ask your school '
      'administrator.',
  NativeSideState.unsupportedAppVersion:
      'Update BrightPath from your app store. Changes kept on this phone are '
      'sent after the update.',
  NativeSideState.providerDegraded:
      'A partner service is slow. Nothing will be repeated. Check the status '
      'of each change in Needs attention.',
};

/// The support route of every side state and of the attention list. It
/// offers only the copy-out export; it never deletes or resends work.
class OfflineSupportScreen extends ConsumerWidget {
  const OfflineSupportScreen({super.key, this.from});

  final NativeSideState? from;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final guidance = from == null
        ? 'Your school support team can help. Share the details below; they '
              'list the changes kept on this phone and contain no password.'
        : _supportGuidance[from]!;
    final hasWork = ref.watch(offlineAttentionProvider).value?.isEmpty == false;
    return Scaffold(
      key: ValueKey('offline-support-${from?.name ?? 'general'}'),
      appBar: AppBar(title: const Text('Get help')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            Text(guidance),
            const SizedBox(height: 24),
            FilledButton.icon(
              style: FilledButton.styleFrom(minimumSize: const Size(48, 48)),
              onPressed: hasWork
                  ? () => copyAttentionDetails(context, ref)
                  : null,
              icon: const Icon(Icons.copy_all_outlined),
              label: const Text(attentionCopyDetails),
            ),
            const SizedBox(height: 12),
            OutlinedButton(
              style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48)),
              onPressed: () => context.go(offlineAttentionPath),
              child: const Text('Open Needs attention'),
            ),
          ],
        ),
      ),
    );
  }
}
