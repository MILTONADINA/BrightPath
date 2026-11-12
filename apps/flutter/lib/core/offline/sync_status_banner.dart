import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/services.dart';
import '../../offline/local_pending_notice.dart';
import '../../features/offline_outbox/offline_outbox_entry.dart';
import '../auth/auth_service.dart';
import '../auth/sync_session_fence.dart';
import 'intent_status/intent_status_panel.dart';
import '../router/app_router.dart' show routerProvider;
import '../../features/offline_attention/offline_attention_routes_paths.dart';
import 'sync_failed_operations_copy.dart';
import 'sync_failure_banner_view.dart';
import 'sync_queue.dart';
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

/// Production-ready banner that appears at the top of the screen when sync
/// operations have permanently failed (exceeded max retries).
///
/// - Shows: "{N} changes couldn't sync" with Retry and Copy recovery actions.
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
        if (showBanner)
          SyncFailureBannerView(
            failedCount: syncState.failedCount,
            profileUnavailableCount: syncState.profileUnavailableCount,
            onRetry: () => _retrySyncOperations(ref),
            onCopy: () => _copyFailedOperations(context, ref),
            onDiscard: () => _discardFailedOperations(context, ref),
            onDismiss: () {
              ref.read(_bannerDismissedProvider.notifier).dismiss();
            },
            // The banner sits above the Navigator (MaterialApp.builder), so it
            // navigates through the stable router instance.
            onReview: () => ref.read(routerProvider).push(offlineAttentionPath),
          ),
        IntentStatusPanel(
          padTop: !showBanner,
          onRetryFailed: () => _retrySyncOperations(ref),
        ),
        Expanded(child: child),
      ],
    );
  }

  Future<void> _retrySyncOperations(WidgetRef ref) async {
    // F-007: actually resurrect the permanently-failed ops first
    // (failed→pending, retries=0) — processQueue alone only iterates `pending`
    // and would no-op for failed ops. Then drain.
    try {
      final userId = SyncSessionFence.userId;
      final tenantId = SyncSessionFence.tenantId;
      // An untouched fence is the legacy/test-unfenced mode. Once auth has
      // initialized, signed-out or half-hydrated scope must fail closed.
      if (SyncSessionFence.hasKnownSessionScope &&
          (userId == null || tenantId == null)) {
        return;
      }
      await ref
          .read(syncQueueProvider)
          .requeueFailed(userId: userId, tenantId: tenantId);
      ref.read(syncServiceProvider).processQueue(force: true);
    } catch (_) {
      // syncServiceProvider may throw if API client isn't ready yet;
      // the periodic sync will pick the requeued ops up next cycle regardless.
    }
  }

  Future<void> _copyFailedOperations(
    BuildContext context,
    WidgetRef ref,
  ) async {
    final auth = ref.read(authProvider);
    final userId = auth.user?.id;
    final tenantId = auth.tenantId;
    final copyText = userId == null || tenantId == null
        ? null
        : buildFailedOperationsCopyText(
            operations: ref.read(syncQueueProvider).all,
            tenantId: tenantId,
            userId: userId,
          );
    if (copyText == null) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed change details unavailable')),
        );
      }
      return;
    }
    await Clipboard.setData(ClipboardData(text: copyText));
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Failed change details copied')),
      );
    }
  }

  Future<void> _discardFailedOperations(
    BuildContext context,
    WidgetRef ref,
  ) async {
    final confirmed = await showDialog<bool>(
          context: context,
          builder: (dialogContext) => AlertDialog(
            title: const Text('Discard failed changes?'),
            content: const Text(
              'Copy the details first if you may need them. Discarding cannot '
              'be undone.',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(dialogContext, false),
                child: const Text('Cancel'),
              ),
              FilledButton(
                onPressed: () => Navigator.pop(dialogContext, true),
                child: const Text('Discard'),
              ),
            ],
          ),
        ) ??
        false;
    if (!confirmed) return;
    final auth = ref.read(authProvider);
    final userId = auth.user?.id;
    final tenantId = auth.tenantId;
    if (userId == null || tenantId == null) return;
    await ref
        .read(syncQueueProvider)
        .discardFailed(userId: userId, tenantId: tenantId);
  }
}
