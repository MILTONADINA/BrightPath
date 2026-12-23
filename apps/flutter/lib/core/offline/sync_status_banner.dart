import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../offline/local_pending_notice.dart';
import '../../features/offline_outbox/offline_outbox_entry.dart';
import '../../features/sync_repair/sync_failed_actions.dart';
import '../../features/sync_repair/widgets/sync_status_strip.dart';
import '../auth/auth_service.dart';
import 'intent_status/intent_attention_provider.dart';
import 'intent_status/intent_attention_view.dart';
import 'intent_status/intent_status_panel.dart';
import '../router/app_router.dart' show routerProvider;
import '../../features/offline_attention/offline_attention_routes_paths.dart';
import 'sync_failure_banner_view.dart';
import 'sync_service.dart';

// ---------------------------------------------------------------------------
// Notifiers for banner dismissed state and last-seen failure count
// ---------------------------------------------------------------------------

class _BannerDismissedNotifier extends Notifier<bool> {
  @override
  bool build() {
    ref.watch(
      authProvider.select((auth) => (auth.user?.id, auth.tenantId)),
    );
    return false;
  }

  void dismiss() => state = true;
  void show() => state = false;
}

final _bannerDismissedProvider =
    NotifierProvider<_BannerDismissedNotifier, bool>(
  _BannerDismissedNotifier.new,
);

class _LastSeenFailedCountNotifier extends Notifier<int> {
  @override
  int build() {
    ref.watch(
      authProvider.select((auth) => (auth.user?.id, auth.tenantId)),
    );
    return 0;
  }

  void update(int count) => state = count;
}

/// The failed count the last time the banner was shown or dismissed.
/// Used to detect new failures and auto-un-dismiss.
final _lastSeenFailedCountProvider =
    NotifierProvider<_LastSeenFailedCountNotifier, int>(
  _LastSeenFailedCountNotifier.new,
);

/// Production-ready banner stack at the top of the screen.
///
/// - FR-025: always shows the derived sync status ([SyncStatusStrip]) unless
///   every change is synced; Wi-Fi with NestJS unreachable reads "not
///   synchronized" and one open conflict keeps "all changes synced" false.
/// - When sync operations have permanently failed (exceeded max retries):
/// - Shows: "{N} changes couldn't sync" with Retry and Copy recovery actions.
/// - Discard never deletes here: it opens the one reset path (FR-023).
/// - Retry button triggers an immediate [SyncService.processQueue].
/// - Dismiss hides until the next *new* failure.
/// - Uses the app's error color scheme for visibility.
///
/// Place this widget above the main content, typically via [MaterialApp.builder].
class SyncStatusBanner extends ConsumerWidget {
  final Widget child;

  const SyncStatusBanner({super.key, required this.child});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final syncState = ref.watch(syncStateProvider);
    final isDismissed = ref.watch(_bannerDismissedProvider);
    final lastSeenCount = ref.watch(_lastSeenFailedCountProvider);

    // When failed count changes (new failures appeared), un-dismiss the banner
    if (syncState.failedCount != lastSeenCount && syncState.failedCount > 0) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        ref.read(_lastSeenFailedCountProvider.notifier).update(
              syncState.failedCount,
            );
        ref.read(_bannerDismissedProvider.notifier).show();
      });
    }

    final showBanner = syncState.failedCount > 0 && !isDismissed;

    return Column(
      children: [
        // Feature 39 FR-002: local intent is local/pending, with device-loss RPO.
        LocalPendingNotice(pendingCount: syncState.pendingCount),
        const OfflineOutboxEntry(), // feature 39: typed outbox list
        SyncStatusStrip(
          // The banner sits above the Navigator (MaterialApp.builder), so it
          // navigates through the app router rather than its own context.
          onReview: (hasConflicts) => ref
              .read(routerProvider)
              .push(hasConflicts ? '/sync/conflicts' : '/sync/repair'),
        ),
        if (showBanner)
          // Above the Navigator there is no Overlay, and the Dismiss tooltip
          // needs one.
          Overlay.wrap(
            child: SyncFailureBannerView(
              failedCount: syncState.failedCount,
              profileUnavailableCount: syncState.profileUnavailableCount,
              onRetry: () => retryFailedSyncOperations(ref),
              onCopy: () => copyFailedSyncOperations(context, ref),
              onDiscard: () => discardFailedFromBanner(
                context,
                ref,
                openRepair: () => ref.read(routerProvider).push('/sync/repair'),
              ),
              onDismiss: () {
                ref.read(_bannerDismissedProvider.notifier).dismiss();
              },
              // The banner sits above the Navigator (MaterialApp.builder), so
              // it navigates through the stable router instance.
              onReview: () =>
                  ref.read(routerProvider).push(offlineAttentionPath),
            ),
          ),
        IntentStatusPanel(
          padTop: !showBanner,
          onRetryFailed: () => retryFailedSyncOperations(ref),
        ),
        // ADR-012 F15: a server-rejected typed intent is named here, above the
        // content, for the signed-in owner. Nothing is hidden or auto-retried.
        IntentAttentionView(attention: ref.watch(intentAttentionProvider)),
        Expanded(child: child),
      ],
    );
  }
}
