import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/router/app_router.dart';
import 'offline_outbox_screen.dart';
import 'outbox_providers.dart';

/// Feature 39: the sync status banner's way into the typed outbox. Shown
/// only when the signed-in user has an admitted offline envelope (none in
/// FIRST_SCHOOL_PORTAL_V1), so it never advertises an offline promise that
/// does not exist. It sits above the Navigator, so it navigates through the
/// router instance rather than a route context.
class OfflineOutboxEntry extends ConsumerWidget {
  const OfflineOutboxEntry({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (ref.watch(outboxEnvelopesProvider).isEmpty) {
      return const SizedBox.shrink();
    }
    return Material(
      color: Theme.of(context).colorScheme.surfaceContainerHigh,
      child: Align(
        alignment: AlignmentDirectional.centerStart,
        child: TextButton.icon(
          key: const Key('open-offline-outbox'),
          style: TextButton.styleFrom(minimumSize: const Size(48, 48)),
          icon: const Icon(Icons.list_alt),
          label: const Text('See changes waiting on this device'),
          onPressed: () => ref.read(routerProvider).push(kOfflineOutboxRoute),
        ),
      ),
    );
  }
}
