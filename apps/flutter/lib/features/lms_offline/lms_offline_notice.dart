import 'package:material_ui/material_ui.dart';

import 'lms_offline_outcome.dart';

/// Honest refusal notice for an LMS offline outcome (feature 69 UX Content).
/// The message and the recovery path are both always shown, in one live
/// region so a screen reader announces them together, and the optional
/// action meets the 48 dp native touch target.
class LmsOfflineNotice extends StatelessWidget {
  const LmsOfflineNotice({
    super.key,
    required this.outcome,
    this.actionLabel,
    this.onAction,
  });

  final LmsOfflineOutcome outcome;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Semantics(
      liveRegion: true,
      container: true,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              outcome.message,
              key: const Key('lms-offline-message'),
              style: text.titleMedium,
            ),
            const SizedBox(height: 8),
            Text(
              outcome.recovery,
              key: const Key('lms-offline-recovery'),
              style: text.bodyMedium,
            ),
            if (actionLabel != null && onAction != null) ...[
              const SizedBox(height: 12),
              ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 48, minWidth: 48),
                child: FilledButton(
                  key: const Key('lms-offline-action'),
                  onPressed: onAction,
                  child: Text(actionLabel!),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
