import 'package:material_ui/material_ui.dart';

import '../../../core/offline/sync_reset_disclosure.dart';
import '../../../l10n/app_localizations_generated/l10n/app_localizations.dart';
import '../../../l10n/l10n_context.dart';
import '../data/sync_repair_scope.dart';

/// What the user picked in the warning. Cancel and dismiss give null.
enum SyncRepairResetChoice { export, delete }

/// The loss, what stays queued, and the recovery limit, in the app's language.
String _warningText(AppLocalizations l10n, ResetDisclosure disclosure) {
  if (!disclosure.requiresWarning) return l10n.syncResetWarningNothing;
  final sentences = [
    l10n.syncResetWarningLoss(disclosure.discardedCount),
    if (disclosure.keptUnsyncedCount > 0)
      l10n.syncResetWarningKept(disclosure.keptUnsyncedCount),
    l10n.syncResetWarningCopyFirst,
  ];
  return '${sentences.join(' ')}\n\n${l10n.syncRepairRpoStatement}';
}

/// The warning before a destructive reset (FR-023, FR-025): it names the loss
/// in words, and offers the export first where the policy permits it.
Future<SyncRepairResetChoice?> showSyncRepairResetWarning(
  BuildContext context, {
  required SyncRepairScope scope,
  required bool offerExport,
}) {
  final l10n = context.l10n;
  final warning = _warningText(
    l10n,
    resetDisclosure(scope.ownUnsynced, clearsAll: false),
  );
  return showDialog<SyncRepairResetChoice>(
    context: context,
    builder: (dialogContext) => AlertDialog(
      title: Text(l10n.syncRepairResetWarningTitle),
      content: Semantics(
        liveRegion: true,
        label: warning,
        child: ExcludeSemantics(
          child: Text(warning, key: const ValueKey('repair-reset-warning')),
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(dialogContext),
          child: Text(l10n.syncRepairCancel),
        ),
        if (offerExport)
          OutlinedButton(
            key: const ValueKey('repair-reset-export'),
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
