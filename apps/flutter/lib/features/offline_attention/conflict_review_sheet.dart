import 'package:material_ui/material_ui.dart';

import '../../core/offline/sync_attention_state.dart';
import 'attention_copy.dart';
import 'offline_attention_card.dart';

/// Choice made in the conflict review. There is no "discard" here: a status
/// code never deletes work, and accepting the school's version belongs to the
/// owning editor, which reloads its own state first.
enum ConflictReviewChoice { keepMyChanges, copyDetails }

/// Shows the preserved local change beside a plain explanation. The server
/// version is re-read by the owning editor; this sheet never discards.
Future<ConflictReviewChoice?> showConflictReviewSheet(
  BuildContext context,
  SyncAttentionItem item,
) {
  return showModalBottomSheet<ConflictReviewChoice>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (sheetContext) => SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'Review conflict: ${recordedLabel(item.table)}',
              style: Theme.of(sheetContext).textTheme.titleLarge,
            ),
            const SizedBox(height: 8),
            const Text(
              'Someone changed this record on the server after you recorded '
              'yours. Your change is kept on this phone and is not yet saved '
              'on the server.',
            ),
            const SizedBox(height: 12),
            Text(
              'Your change',
              style: Theme.of(sheetContext).textTheme.titleSmall,
            ),
            PreservedWorkSummary(work: item.preservedWork),
            const SizedBox(height: 24),
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                key: const ValueKey('conflict-keep-mine'),
                style: FilledButton.styleFrom(minimumSize: const Size(48, 48)),
                onPressed: () => Navigator.pop(
                  sheetContext,
                  ConflictReviewChoice.keepMyChanges,
                ),
                child: const Text('Send my change again'),
              ),
            ),
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton(
                key: const ValueKey('conflict-copy'),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(48, 48),
                ),
                onPressed: () => Navigator.pop(
                  sheetContext,
                  ConflictReviewChoice.copyDetails,
                ),
                child: const Text(attentionCopyDetails),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
