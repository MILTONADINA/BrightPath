import 'package:material_ui/material_ui.dart';

import '../../../core/auth/unsynced_intent_count.dart';
import '../../../l10n/app_localizations_generated/l10n/app_localizations.dart';

/// The user's choice on the logout prompt (ADR-012 7.1).
enum LogoutChoice { cancel, syncFirst, logout }

/// Runs the drain for "Sync first" and returns the count left on the device.
typedef SyncFirstDrain = Future<UnsyncedIntentCount> Function();

/// ADR-012 7.1: before an explicit logout discards unsynced work, name the
/// count and require an explicit choice. Returns true only for "Log out", or
/// for "Sync first" once nothing is left unsynced. Dismissing or cancelling
/// keeps the work and the session.
///
/// Step 2 of 7.1: when [isOnline] says the device is online and [syncFirst] is
/// given, "Sync first" is offered beside the other choices. It runs the drain,
/// then re-shows the prompt with the new count if work remains, so a failed
/// sync leaves the user signed in with the count still shown. Offline, the
/// offer is absent and the prompt is the original two choices.
Future<bool> confirmLogoutDiscard(
  BuildContext context,
  UnsyncedIntentCount count, {
  bool Function()? isOnline,
  SyncFirstDrain? syncFirst,
}) async {
  var current = count;
  while (true) {
    final offer =
        syncFirst != null && (isOnline?.call() ?? false) && current.total > 0;
    if (!context.mounted) return false;
    final choice = await showDialog<LogoutChoice>(
      context: context,
      builder: (context) => LogoutDiscardDialog(
        count: current,
        offerSyncFirst: offer,
      ),
    );
    switch (choice ?? LogoutChoice.cancel) {
      case LogoutChoice.logout:
        return true;
      case LogoutChoice.cancel:
        return false;
      case LogoutChoice.syncFirst:
        final drain = syncFirst;
        if (drain == null) return false;
        current = await drain();
        if (current.total == 0) return true;
    }
  }
}

class LogoutDiscardDialog extends StatelessWidget {
  const LogoutDiscardDialog({
    super.key,
    required this.count,
    this.offerSyncFirst = false,
  });

  final UnsyncedIntentCount count;
  final bool offerSyncFirst;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return AlertDialog(
      title: Text(l10n.syncRepairResetWarningTitle),
      content: Text(l10n.syncRepairUnsyncedCount(count.total)),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(LogoutChoice.cancel),
          child: Text(l10n.syncRepairCancel),
        ),
        if (offerSyncFirst)
          TextButton(
            onPressed: () => Navigator.of(context).pop(LogoutChoice.syncFirst),
            child: Text(l10n.logoutSyncFirst),
          ),
        TextButton(
          onPressed: () => Navigator.of(context).pop(LogoutChoice.logout),
          child: Text(l10n.logout),
        ),
      ],
    );
  }
}
