import 'package:material_ui/material_ui.dart';

import '../../../l10n/l10n_context.dart';
import '../../../l10n/sync/sync_l10n.dart';
import 'sync_repair_reset_warning.dart';

/// The warning before one change is dropped: it names the change and offers
/// its copy first. Cancel and dismiss give null. [title] and [warning] replace
/// the conflict words for a row that is not a conflict.
Future<SyncRepairResetChoice?> showSyncConflictDiscardWarning(
  BuildContext context, {
  required String change,
  String? title,
  String? warning,
}) {
  final l10n = context.l10n;
  final syncL10n = context.syncL10n;
  final body = warning ?? syncL10n.syncConflictDiscardWarning(change);
  return showDialog<SyncRepairResetChoice>(
    context: context,
    builder: (dialogContext) => AlertDialog(
      title: Text(title ?? syncL10n.syncConflictDiscardTitle),
      content: Semantics(
        liveRegion: true,
        label: body,
        child: ExcludeSemantics(child: Text(body)),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(dialogContext),
          child: Text(l10n.syncRepairCancel),
        ),
        OutlinedButton(
          onPressed: () =>
              Navigator.pop(dialogContext, SyncRepairResetChoice.export),
          child: Text(l10n.syncRepairExport),
        ),
        FilledButton(
          onPressed: () =>
              Navigator.pop(dialogContext, SyncRepairResetChoice.delete),
          child: Text(l10n.syncRepairResetConfirm),
        ),
      ],
    ),
  );
}
