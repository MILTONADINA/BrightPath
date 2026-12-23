import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/offline/sync_operation.dart';
import '../../l10n/sync/sync_l10n.dart';
import 'offline_attention_provider.dart';
import 'offline_attention_routes_paths.dart';
import 'unmatched_work_tile.dart';

/// "Cannot be matched to a school" on "Needs attention".
class UnmatchedWorkSection extends StatelessWidget {
  const UnmatchedWorkSection({super.key, required this.rows});

  final List<SyncOperation> rows;

  @override
  Widget build(BuildContext context) {
    final l10n = context.syncL10n;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          header: true,
          child: Text(
            l10n.syncUnmatchedHeading,
            style: Theme.of(context).textTheme.titleMedium,
          ),
        ),
        const SizedBox(height: 4),
        Text(l10n.syncUnmatchedExplanation),
        for (final row in rows)
          UnmatchedWorkTile(
            key: ValueKey('unmatched-${row.id}'),
            operation: row,
          ),
      ],
    );
  }
}

/// Said on the other custody screens, so a school-less row is never invisible:
/// how many there are, and where to act on them. Nothing when there are none.
class UnmatchedWorkNotice extends ConsumerWidget {
  const UnmatchedWorkNotice({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final count =
        ref.watch(offlineAttentionProvider).value?.unmatched.length ?? 0;
    if (count == 0) return const SizedBox.shrink();
    final l10n = context.syncL10n;
    return Material(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
        child: Column(
          // As a bottom bar it must take only the height of its own lines.
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(l10n.syncUnmatchedNotice(count)),
            TextButton(
              key: const ValueKey('unmatched-open'),
              onPressed: () => context.push(offlineAttentionPath),
              child: Text(l10n.syncUnmatchedOpen),
            ),
          ],
        ),
      ),
    );
  }
}
