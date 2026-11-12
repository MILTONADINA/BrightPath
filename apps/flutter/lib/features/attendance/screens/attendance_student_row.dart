import 'package:flutter/material.dart';

import '../../../core/ux/bidi_identifier.dart';
import '../../../core/ux/person_name_display.dart';
import '../../../core/ux/semantic_status_badge.dart';
import '../../../core/ux/semantic_status_tokens.dart';
import 'attendance_models.dart';
import 'attendance_status_display.dart';

/// A single row in the learner attendance list (Feature 40 FR-002, FR-018,
/// US-40.3).
///
/// - The learner name renders through [PersonNameText], so a single-part
///   name shows unchanged and the full name stays the accessible name.
/// - The admission number is a Latin identifier isolated with
///   [sanitizeIdentifier]/[isolatedInline] so it keeps its order in RTL.
/// - The status is a [SemanticStatusBadge] (icon plus text from theme
///   tokens), never colour alone.
/// - The whole row is one toggle control, at least 56 dp tall (gloves
///   friendly, above the 48 dp floor) and growing with text scale instead of
///   clipping.
class AttendanceStudentRow extends StatelessWidget {
  final AttendanceStudent student;
  final bool isPresent;
  final String? status;
  final VoidCallback onToggle;

  const AttendanceStudentRow({
    super.key,
    required this.student,
    required this.isPresent,
    this.status,
    required this.onToggle,
  });

  /// Gloves-friendly row height (Screen Requirements: Native); above the
  /// 48 dp `kMinTapTarget` floor.
  static const double minRowHeight = 56;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final wire = status ?? (isPresent ? 'present' : 'absent');
    final semantic = attendanceSemanticStatus(wire);
    final label = attendanceStatusLabel(context, wire);
    final token = BrightPathStatusTokens.of(context).tokenFor(semantic);
    final admission = sanitizeIdentifier(student.admissionNumber);

    return MergeSemantics(
      child: Semantics(
        button: true,
        child: InkWell(
          onTap: onToggle,
          child: Container(
            constraints: const BoxConstraints(minHeight: minRowHeight),
            padding: const EdgeInsetsDirectional.symmetric(
              horizontal: 16,
              vertical: 6,
            ),
            decoration: BoxDecoration(
              border: Border(
                bottom: BorderSide(color: theme.dividerColor, width: 0.5),
              ),
              color: isPresent ? null : token.background,
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      PersonNameText(
                        student.name,
                        style: theme.textTheme.bodyLarge?.copyWith(
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      if (admission.isNotEmpty)
                        Text(
                          isolatedInline(admission),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          semanticsLabel: admission,
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: theme.colorScheme.onSurfaceVariant,
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                SemanticStatusBadge(status: semantic, label: label),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
