import 'package:flutter/material.dart';

import '../../../core/auth/unsynced_intent_count.dart';
import '../../../l10n/app_localizations.dart';

/// ADR-012 7.1: before an explicit logout discards unsynced work, name the
/// count and require an explicit choice. Returns true only for "Log out";
/// dismissing or cancelling keeps the work and the session.
Future<bool> confirmLogoutDiscard(
  BuildContext context,
  UnsyncedIntentCount count,
) async {
  final choice = await showDialog<bool>(
    context: context,
    builder: (context) => LogoutDiscardDialog(count: count),
  );
  return choice ?? false;
}

class LogoutDiscardDialog extends StatelessWidget {
  const LogoutDiscardDialog({super.key, required this.count});

  final UnsyncedIntentCount count;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return AlertDialog(
      title: Text(l10n.syncRepairResetWarningTitle),
      content: Text(l10n.syncRepairUnsyncedCount(count.total)),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(false),
          child: Text(l10n.syncRepairCancel),
        ),
        TextButton(
          onPressed: () => Navigator.of(context).pop(true),
          child: Text(l10n.logout),
        ),
      ],
    );
  }
}
