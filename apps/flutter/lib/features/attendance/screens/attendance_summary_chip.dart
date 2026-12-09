import 'package:material_ui/material_ui.dart';

import '../../../core/ux/semantic_status_badge.dart';
import '../../../core/ux/semantic_status_tokens.dart';

/// A count chip such as "Present 25" (Feature 40 FR-018).
///
/// Rendered as a [SemanticStatusBadge]: icon plus text from the theme status
/// tokens. When [isActive] is false the chip is shown as
/// [SemanticStatus.neutral]; meaning never rests on colour.
class AttendanceSummaryChip extends StatelessWidget {
  final String label;
  final int count;
  final SemanticStatus status;
  final bool isActive;

  const AttendanceSummaryChip({
    super.key,
    required this.label,
    required this.count,
    required this.status,
    required this.isActive,
  });

  @override
  Widget build(BuildContext context) {
    return SemanticStatusBadge(
      status: isActive ? status : SemanticStatus.neutral,
      label: '$label $count',
    );
  }
}
