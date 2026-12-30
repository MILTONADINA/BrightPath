import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/offline/native_side_states.dart';
import '../../core/offline/sync_service.dart';
import '../../core/update/update_checker.dart';
import '../../core/update/update_force_screen.dart';
import 'attention_export.dart';
import 'offline_attention_routes_paths.dart';

/// The one primary action of each Feature 25 side state (FR-007, US-25.3).
/// None signs the user out (signing out wipes queued work) and none treats
/// the phone's network interface, a push or provider acceptance as proof.
Future<void> runSideStateAction(
  BuildContext context,
  WidgetRef ref,
  SideStateAction action,
) async {
  switch (action) {
    case SideStateAction.signIn:
      // Renew through the authenticated transport: the drain's request lets
      // the auth interceptor refresh the session. Queued work is untouched.
      try {
        ref.read(syncServiceProvider).processQueue(force: true);
      } catch (_) {}
      return _say(
        context,
        'Renewing your sign-in. Your work stays on this phone.',
      );
    case SideStateAction.accessRemovedContactAdmin:
      // Revoked: replay is denied, so the only safe action is to hand the
      // kept work to the school administrator.
      return copyAttentionDetails(context, ref);
    case SideStateAction.notAvailableForYourSchool:
      context.go('/home');
      return;
    case SideStateAction.updateTheApp:
      return openForceUpdate(context, ref);
    case SideStateAction.waitAndCheckStatus:
      // Provider acceptance is not settlement: status is read per intent.
      context.go(offlineAttentionPath);
      return;
  }
}

/// Hand off to the existing forced-update flow. The server's unsupported-
/// version answer is the signal; the store check supplies the update link.
Future<void> openForceUpdate(BuildContext context, WidgetRef ref) async {
  final navigator = Navigator.of(context);
  try {
    final state = await ref.read(updateCheckStateProvider.future);
    if (!context.mounted) return;
    await navigator.push(
      MaterialPageRoute<void>(builder: (_) => ForceUpdateScreen(state: state)),
    );
  } catch (_) {
    if (!context.mounted) return;
    _say(
      context,
      'Could not open the update. Update BrightPath from your app store. '
      'Your work stays on this phone.',
    );
  }
}

void _say(BuildContext context, String message) {
  if (!context.mounted) return;
  ScaffoldMessenger.maybeOf(context)
      ?.showSnackBar(SnackBar(content: Text(message)));
}
