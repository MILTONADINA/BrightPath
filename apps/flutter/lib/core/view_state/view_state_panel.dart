import 'package:material_ui/material_ui.dart';

import 'outcome_from_code.dart';

/// Icon per outcome; always paired with text, never the only signal.
IconData iconForOutcome(UiOutcome outcome) => switch (outcome) {
      UiOutcome.unauthorized => Icons.login,
      UiOutcome.revoked => Icons.lock_outline,
      UiOutcome.disabled => Icons.do_not_disturb_on_outlined,
      UiOutcome.unsupportedVersion => Icons.system_update,
      UiOutcome.providerDegraded => Icons.hourglass_bottom,
      UiOutcome.conflicted => Icons.compare_arrows,
      UiOutcome.indeterminate => Icons.help_outline,
    };

/// Centered status panel used by [ViewStateView] for every non-data state.
///
/// The state is carried by an icon, a text label and a Semantics label, never
/// by colour alone. Action buttons meet the 48 x 48 target minimum.
class ViewStatePanel extends StatelessWidget {
  const ViewStatePanel({
    required this.semanticsLabel,
    required this.icon,
    required this.message,
    this.detail,
    this.actionLabel,
    this.onAction,
    this.busy = false,
    super.key,
  });

  final String semanticsLabel;
  final IconData icon;
  final String message;
  final String? detail;
  final String? actionLabel;
  final VoidCallback? onAction;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final label = actionLabel;
    return Semantics(
      container: true,
      liveRegion: true,
      label: semanticsLabel,
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (busy)
                const CircularProgressIndicator()
              else
                Icon(icon, size: 48, color: theme.colorScheme.onSurfaceVariant),
              const SizedBox(height: 16),
              Text(
                message,
                textAlign: TextAlign.center,
                style: theme.textTheme.bodyLarge,
              ),
              if (detail != null) ...[
                const SizedBox(height: 4),
                Text(
                  detail!,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.bodySmall
                      ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                ),
              ],
              if (label != null && onAction != null) ...[
                const SizedBox(height: 12),
                FilledButton(
                  style: FilledButton.styleFrom(
                    minimumSize: const Size(48, 48),
                  ),
                  onPressed: onAction,
                  child: Text(label),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// One-line strip above data: scope and freshness, or the offline notice.
class ViewStateStrip extends StatelessWidget {
  const ViewStateStrip({required this.text, required this.icon, super.key});

  final String text;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final color = theme.colorScheme.onSurfaceVariant;
    return Semantics(
      container: true,
      label: text,
      excludeSemantics: true,
      child: ColoredBox(
        color: theme.colorScheme.surfaceContainerHighest,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
          child: Row(
            children: [
              Icon(icon, size: 16, color: color),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  text,
                  style: theme.textTheme.bodySmall?.copyWith(color: color),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
