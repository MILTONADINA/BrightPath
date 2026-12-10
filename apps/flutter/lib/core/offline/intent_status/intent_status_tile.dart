import 'package:material_ui/material_ui.dart';

import 'intent_status_copy.dart';
import 'intent_status_record.dart';

/// Icon for a status. Only a server-committed intent gets a done/check style
/// icon; no pending, failed, conflicted, indeterminate or quarantined state
/// ever shows a success tick. The icon is decorative: the text always carries
/// the status, so nothing depends on colour or icon alone.
IconData intentStatusIcon(IntentStatusKey status) {
  switch (status) {
    case IntentStatusKey.pending:
      return Icons.schedule;
    case IntentStatusKey.syncing:
      return Icons.cloud_upload_outlined;
    case IntentStatusKey.failed:
      return Icons.error_outline;
    case IntentStatusKey.conflicted:
      return Icons.call_split;
    case IntentStatusKey.indeterminate:
      return Icons.help_outline;
    case IntentStatusKey.committed:
      return Icons.cloud_done_outlined;
    case IntentStatusKey.quarantined:
      return Icons.lock_outline;
  }
}

/// One restored durable intent: status text, age, loss/revocation boundary and
/// recovery guidance. It offers no repeat, undo or discard control; failed work
/// is re-sent from the panel's single action, which reuses the same intents.
class IntentStatusTile extends StatelessWidget {
  final IntentStatusRecord record;
  final int nowMs;

  const IntentStatusTile({
    super.key,
    required this.record,
    required this.nowMs,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final textTheme = theme.textTheme;
    final recovery = recoveryText(record.recoveryActionKey);
    return Semantics(
      container: true,
      label: recordSemanticsLabel(record, nowMs),
      excludeSemantics: true,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.only(top: 2),
              child: Icon(
                intentStatusIcon(record.statusKey),
                size: 20,
                color: theme.colorScheme.onSurfaceVariant,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    statusText(record.statusKey),
                    style: textTheme.titleSmall,
                  ),
                  if (!record.presentsAsSaved)
                    Text(
                      ageText(record.ageSeconds(nowMs)),
                      style: textTheme.bodySmall,
                    ),
                  Text(
                    boundaryText(record.statusKey),
                    style: textTheme.bodySmall,
                  ),
                  if (recovery.isNotEmpty)
                    Text(recovery, style: textTheme.bodySmall),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
