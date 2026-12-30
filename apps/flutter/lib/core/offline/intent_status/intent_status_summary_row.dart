import 'package:material_ui/material_ui.dart';

import 'intent_status_copy.dart';

/// Header of the durable intent status panel.
///
/// It holds the panel's ONLY live region. The visible summary is always
/// current; [announcedLabel] is the throttled text assistive technology hears,
/// so a burst of queue changes produces one announcement, not one per item.
/// Targets are at least 48 x 48.
class IntentStatusSummaryRow extends StatelessWidget {
  final int unsavedCount;
  final String? announcedLabel;
  final bool expanded;
  final VoidCallback onToggle;

  /// Shown only when failed work exists and the host can re-queue it.
  final VoidCallback? onRetryFailed;

  const IntentStatusSummaryRow({
    super.key,
    required this.unsavedCount,
    required this.announcedLabel,
    required this.expanded,
    required this.onToggle,
    this.onRetryFailed,
  });

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final summary = unsavedSummaryText(unsavedCount);
    const target = Size(48, 48);
    // Wrap, not Row: with large text on a narrow phone the actions move to a
    // second line instead of overflowing.
    return Padding(
      padding: const EdgeInsets.only(left: 16, right: 4),
      child: Wrap(
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: 8,
        children: [
          Icon(
            Icons.pending_outlined,
            size: 20,
            color: scheme.onSecondaryContainer,
          ),
          Semantics(
            container: true,
            liveRegion: true,
            label: announcedLabel ?? summary,
            excludeSemantics: true,
            child: Text(
              summary,
              style: TextStyle(color: scheme.onSecondaryContainer),
            ),
          ),
          if (onRetryFailed != null)
            TextButton(
              style: TextButton.styleFrom(minimumSize: target),
              onPressed: onRetryFailed,
              child: const Text(sendFailedAgainLabel),
            ),
          TextButton(
            style: TextButton.styleFrom(minimumSize: target),
            onPressed: onToggle,
            child: Text(expanded ? hideDetailsLabel : showDetailsLabel),
          ),
        ],
      ),
    );
  }
}
