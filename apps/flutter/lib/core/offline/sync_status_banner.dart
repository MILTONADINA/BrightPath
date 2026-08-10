import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../auth/auth_service.dart';
import '../auth/sync_session_fence.dart';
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
/// - Shows: "{N} changes couldn't sync. Tap to retry."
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
        if (showBanner)
          _SyncFailureBanner(
            failedCount: syncState.failedCount,
            onRetry: () => _retrySyncOperations(ref),
            onDismiss: () {
              ref.read(_bannerDismissedProvider.notifier).dismiss();
            },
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
}

class _SyncFailureBanner extends StatelessWidget {
  final int failedCount;
  final VoidCallback onRetry;
  final VoidCallback onDismiss;

  const _SyncFailureBanner({
    required this.failedCount,
    required this.onRetry,
    required this.onDismiss,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final errorColor = theme.colorScheme.error;
    final onErrorColor = theme.colorScheme.onError;

    return Material(
      elevation: 2,
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        color: errorColor,
        child: SafeArea(
          bottom: false,
          child: Row(
            children: [
              Icon(Icons.sync_problem, color: onErrorColor, size: 20),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  '$failedCount ${failedCount == 1 ? 'change' : 'changes'}'
                  ' couldn\'t sync. Tap to retry.',
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: onErrorColor,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              TextButton(
                onPressed: onRetry,
                style: TextButton.styleFrom(
                  foregroundColor: onErrorColor,
                  padding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                  minimumSize: Size.zero,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                ),
                child: const Text(
                  'Retry',
                  style: TextStyle(fontWeight: FontWeight.bold),
                ),
              ),
              const SizedBox(width: 4),
              IconButton(
                onPressed: onDismiss,
                icon: Icon(Icons.close, color: onErrorColor, size: 18),
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                tooltip: 'Dismiss',
              ),
            ],
          ),
        ),
      ),
    );
  }
}
