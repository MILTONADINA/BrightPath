// Feature 40 FR-018 / FR-002: status shown with icon AND text, never
// colour alone. Colours come from [BrightPathStatusTokens] (changeable,
// contrast-checked); the label comes from the caller's l10n.
import 'package:material_ui/material_ui.dart';

import 'semantic_status_tokens.dart';

class SemanticStatusBadge extends StatelessWidget {
  const SemanticStatusBadge({
    super.key,
    required this.status,
    required this.label,
  });

  /// Build from a wire value; unrecognised values become
  /// [SemanticStatus.unknown] rather than a guessed status.
  factory SemanticStatusBadge.fromWire(
    String? wireStatus, {
    Key? key,
    required String label,
  }) => SemanticStatusBadge(
    key: key,
    status: semanticStatusFromWire(wireStatus),
    label: label,
  );

  final SemanticStatus status;

  /// Localized status text; required so meaning never rests on colour.
  final String label;

  @override
  Widget build(BuildContext context) {
    final token = BrightPathStatusTokens.of(context).tokenFor(status);
    // The icon is decorative (the text carries the meaning), so it is
    // excluded from semantics to avoid a double announcement. Row mirrors
    // automatically in right-to-left: the icon stays on the leading side.
    return Semantics(
      container: true,
      label: label,
      excludeSemantics: true,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: token.background,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: token.foreground),
        ),
        child: Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(8, 4, 12, 4),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(token.icon, size: 18, color: token.foreground),
              const SizedBox(width: 6),
              Flexible(
                child: Text(
                  label,
                  style: TextStyle(
                    color: token.foreground,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
