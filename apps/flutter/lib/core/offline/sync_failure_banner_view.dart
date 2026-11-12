import 'package:flutter/material.dart';

import '../../l10n/l10n_context.dart';

class SyncFailureBannerView extends StatelessWidget {
  final int failedCount;

  /// How many of [failedCount] were refused as not available for the school
  /// profile (FR-003). They keep their work; the note says it was not saved.
  final int profileUnavailableCount;
  final VoidCallback onRetry;
  final VoidCallback onCopy;
  final VoidCallback onDiscard;
  final VoidCallback onDismiss;

  const SyncFailureBannerView({
    super.key,
    required this.failedCount,
    this.profileUnavailableCount = 0,
    required this.onRetry,
    required this.onCopy,
    required this.onDiscard,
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
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '$failedCount ${failedCount == 1 ? 'change' : 'changes'}'
                      ' couldn\'t sync.',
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
              const SizedBox(width: 8),
              _BannerAction(label: 'Copy', onPressed: onCopy),
              const SizedBox(width: 4),
              _BannerAction(label: 'Retry', onPressed: onRetry),
              const SizedBox(width: 4),
              _BannerAction(label: 'Discard', onPressed: onDiscard),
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

class _BannerAction extends StatelessWidget {
  final String label;
  final VoidCallback onPressed;

  const _BannerAction({required this.label, required this.onPressed});

  @override
  Widget build(BuildContext context) => TextButton(
        onPressed: onPressed,
        style: TextButton.styleFrom(
          foregroundColor: Theme.of(context).colorScheme.onError,
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
          minimumSize: Size.zero,
          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
        ),
        child: Text(label, style: const TextStyle(fontWeight: FontWeight.bold)),
      );
}
