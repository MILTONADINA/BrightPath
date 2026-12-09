import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_service.dart';
import '../../../core/auth/unsynced_intent_count.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_service.dart';
import 'logout_discard_dialog.dart';

/// The sign-out prompt a pre-session screen hands to
/// [AuthNotifier.signOutConfirmed] (ADR-012 7.1).
DiscardConfirmer logoutPromptFor(BuildContext context, WidgetRef ref) =>
    (count) => confirmLogoutDiscard(
          context,
          count,
          isOnline: () => ref.read(isOnlineProvider),
          syncFirst: () => _syncFirst(ref),
        );

/// "Sync first": the same foreground drain as the reconnect and periodic
/// paths (SyncService.processQueue, which also drains typed intents). It is
/// forced because the user asked for it now, so retry backoff does not hold
/// the work back. Then the owner's unsynced count is taken with the rule the
/// logout itself uses. A failed drain is logged; the count then still shows.
Future<UnsyncedIntentCount> _syncFirst(WidgetRef ref) async {
  try {
    await ref.read(syncServiceProvider).processQueue(force: true);
  } catch (e) {
    debugPrint('[Auth] Sync first failed; keeping work and session: $e');
  }
  final auth = ref.read(authProvider);
  return UnsyncedIntentCount.of(
    ref.read(syncQueueProvider).all,
    userId: auth.user?.id,
    tenantId: auth.tenantId,
  );
}
