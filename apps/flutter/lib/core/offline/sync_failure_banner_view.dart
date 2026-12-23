import 'package:material_ui/material_ui.dart';

import '../../l10n/l10n_context.dart';
import '../../l10n/sync/sync_l10n.dart';

class SyncFailureBannerView extends StatelessWidget {
  final int failedCount;

  /// How many of [failedCount] were refused as not available for the school
  /// profile (FR-003). They keep their work; the note says it was not saved.
  final int profileUnavailableCount;
  final VoidCallback onRetry;
  final VoidCallback onCopy;
  final VoidCallback onDiscard;
  final VoidCallback onDismiss;

  /// Feature 25 (FR-006): opens "Needs attention", where each retained intent
  /// shows its preserved work and one safe typed next action.
  final VoidCallback? onReview;

  const SyncFailureBannerView({
    super.key,
    required this.failedCount,
    this.profileUnavailableCount = 0,
    required this.onRetry,
    required this.onCopy,
    required this.onDiscard,
    required this.onDismiss,
    this.onReview,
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
          // Text and dismiss on one row; actions wrap below so a narrow
          // low-end phone never overflows the four actions.
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                children: [
                  Icon(Icons.sync_problem, color: onErrorColor, size: 20),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          context.syncL10n.syncBannerFailedCount(failedCount),
                          style: theme.textTheme.bodyMedium?.copyWith(
                            color: onErrorColor,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                        if (profileUnavailableCount > 0)
                          Text(
                            context.l10n.syncProfileUnavailableNote,
                            style: theme.textTheme.bodySmall
                                ?.copyWith(color: onErrorColor),
                          ),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: onDismiss,
                    icon: Icon(Icons.close, color: onErrorColor, size: 18),
                    padding: EdgeInsets.zero,
                    constraints:
                        const BoxConstraints(minWidth: 48, minHeight: 48),
                    tooltip: context.syncL10n.syncBannerDismiss,
                  ),
                ],
              ),
              Wrap(
                spacing: 4,
                children: [
                  if (onReview != null)
                    _BannerAction(
                      key: const ValueKey('sync-banner-review'),
                      label: context.l10n.syncStatusReview,
                      semanticsLabel:
                          context.syncL10n.syncBannerReviewSemantics,
                      onPressed: onReview!,
                    ),
                  _BannerAction(
                    label: context.syncL10n.syncBannerCopy,
                    onPressed: onCopy,
                  ),
                  _BannerAction(
                    label: context.l10n.retry,
                    onPressed: onRetry,
                  ),
                  _BannerAction(
                    label: context.syncL10n.syncBannerDiscard,
                    onPressed: onDiscard,
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _BannerAction extends StatelessWidget {
  final String label;
  final String? semanticsLabel;
  final VoidCallback onPressed;

  const _BannerAction({
    super.key,
    required this.label,
    required this.onPressed,
    this.semanticsLabel,
  });

  @override
  Widget build(BuildContext context) => TextButton(
        onPressed: onPressed,
        style: TextButton.styleFrom(
          foregroundColor: Theme.of(context).colorScheme.onError,
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
          minimumSize: const Size(48, 48),
        ),
        child: Text(
          label,
          semanticsLabel: semanticsLabel,
          style: const TextStyle(fontWeight: FontWeight.bold),
        ),
      );
}
