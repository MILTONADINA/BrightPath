import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';

import '../../../../l10n/l10n_context.dart';

/// Entry point to the native Offline section (feature 27 US-27.4, Screen
/// Requirements "an Offline section"). Navigation only: it enables no
/// operation, and the section itself lists only admitted operations.
///
/// Touch target at least 48 dp; a TalkBack/VoiceOver label states where the
/// control goes, in text rather than by icon or colour alone.
class OfflineEntryTile extends StatelessWidget {
  const OfflineEntryTile({super.key});

  static const String route = '/offline';

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = context.l10n;
    return Semantics(
      button: true,
      label: l10n.offlineEntrySemantics,
      excludeSemantics: true,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 48),
        child: InkWell(
          key: const Key('offline-entry'),
          onTap: () => context.go(route),
          borderRadius: BorderRadius.circular(12),
          child: Container(
            constraints: const BoxConstraints(minHeight: 48),
            padding: const EdgeInsetsDirectional.symmetric(
              horizontal: 16,
              vertical: 12,
            ),
            decoration: BoxDecoration(
              border: Border.all(color: theme.colorScheme.outlineVariant),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              children: [
                Icon(
                  Icons.cloud_off_outlined,
                  color: theme.colorScheme.primary,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    l10n.offlineEntryLabel,
                    style: theme.textTheme.bodyLarge,
                  ),
                ),
                const Icon(Icons.chevron_right),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
