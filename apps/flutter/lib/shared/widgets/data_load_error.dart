import 'package:material_ui/material_ui.dart';

import '../../l10n/l10n_context.dart';

/// A truthful read failure with an explicit retry action.
///
/// Empty states assert that the backend returned zero rows. Reusing one for a
/// failed request tells staff that records do not exist when they are unknown.
class DataLoadError extends StatelessWidget {
  final VoidCallback onRetry;
  final bool compact;

  const DataLoadError({
    super.key,
    required this.onRetry,
    this.compact = false,
  });

  @override
  Widget build(BuildContext context) {
    final content = Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(
          Icons.cloud_off_outlined,
          size: compact ? 28 : 48,
          color: Theme.of(context).colorScheme.error,
        ),
        const SizedBox(height: 8),
        Text(context.l10n.error),
        const SizedBox(height: 4),
        Text(
          context.l10n.checkConnectionTryAgain,
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: 8),
        FilledButton.tonal(
          onPressed: onRetry,
          child: Text(context.l10n.retry),
        ),
      ],
    );
    return compact
        ? Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: content,
          )
        : Center(child: content);
  }
}
