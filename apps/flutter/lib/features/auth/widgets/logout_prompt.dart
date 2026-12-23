import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_service.dart';
import '../../../core/auth/auth_sign_out.dart';
import '../../../core/auth/unsynced_intent_count.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_service.dart';
import '../../../l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'logout_discard_dialog.dart';

/// The sign-out prompt a pre-session screen hands to
/// [AuthNotifier.signOutConfirmed] (ADR-012 7.1).
DiscardConfirmer logoutPromptFor(BuildContext context, WidgetRef ref) =>
    (count) {
      if (!count.readable) return _confirmKeepingWork(context);
      // The owner is taken before any drain: a session lost while syncing must
      // not turn the recount into "nothing left".
      final auth = ref.read(authProvider);
      final userId = auth.user?.id;
      final tenantId = auth.tenantId;
      return confirmLogoutDiscard(
        context,
        count,
        isOnline: () => ref.read(isOnlineProvider),
        syncFirst: () => _syncFirst(ref, count, userId, tenantId),
      );
    };

/// Unsent work could not be counted: say so, and that it stays on this phone,
/// before the session ends. No count and no discard are offered.
Future<bool> _confirmKeepingWork(BuildContext context) async {
  if (!context.mounted) return false;
  final l10n = AppLocalizations.of(context)!;
  final leave = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      title: const Text('Unsent work stays on this phone'),
      content: const Text(
        'We could not check for work that has not been sent. If you sign out, '
        'that work is kept on this phone. It is not deleted.',
      ),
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
    ),
  );
  return leave ?? false;
}

/// "Sync first": the same foreground drain as the reconnect and periodic
/// paths (SyncService.processQueue, which also drains typed intents). It is
/// forced because the user asked for it now, so retry backoff does not hold
/// the work back. Then the owner's unsynced work is recounted with the counter
/// the logout itself uses, typed stores included. A failed drain is logged;
/// the count then still shows. Unknown is never zero: without an owner or a
/// readable store the prompt keeps the count it [shown].
Future<UnsyncedIntentCount> _syncFirst(
  WidgetRef ref,
  UnsyncedIntentCount shown,
  String? userId,
  String? tenantId,
) async {
  if (userId == null || tenantId == null) return shown;
  // Read before the await: the screen may be gone when the drain returns.
  final recount = ref.read(unsyncedWorkCounterProvider);
  try {
    await ref.read(syncServiceProvider).processQueue(force: true);
  } catch (e) {
    debugPrint('[Auth] Sync first failed; keeping work and session: $e');
  }
  try {
    return await recount(userId, tenantId);
  } catch (e) {
    debugPrint('[Auth] Recount unavailable; keeping work and session: $e');
    return shown;
  }
}
