// Feature 40 FR-002 (BP-UX-ACCESSIBILITY-001): one-hand reachable primary
// action.
//
// The primary action of a phone screen sits in the bottom thumb zone, spans
// the full width (so either thumb reaches it in left-to-right and
// right-to-left layouts), is at least 48 dp tall and grows with text scale
// instead of clipping its label.
import 'package:material_ui/material_ui.dart';

import 'motion_and_targets.dart';

class ReachablePrimaryAction extends StatelessWidget {
  const ReachablePrimaryAction({
    super.key,
    required this.label,
    required this.onPressed,
    this.busy = false,
    this.busyLabel,
  });

  /// Localized action label, from the caller's l10n.
  final String label;
  final VoidCallback? onPressed;

  /// While busy the button is disabled (no duplicate submission) and shows
  /// a progress indicator; the semantics label stays the action label.
  final bool busy;
  final String? busyLabel;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Semantics(
      container: true,
      button: true,
      label: busy ? (busyLabel ?? label) : label,
      excludeSemantics: true,
      enabled: !busy && onPressed != null,
      onTap: busy ? null : onPressed,
      child: FilledButton(
        onPressed: busy ? null : onPressed,
        style: FilledButton.styleFrom(
          minimumSize: const Size(double.infinity, kMinTapTarget),
          padding: const EdgeInsetsDirectional.symmetric(
            horizontal: 16,
            vertical: 12,
          ),
        ),
        child: busy
            ? SizedBox.square(
                dimension: 20,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: scheme.onPrimary,
                ),
              )
            : Text(
                label,
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 16),
              ),
      ),
    );
  }
}
