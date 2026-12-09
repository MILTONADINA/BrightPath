import 'package:material_ui/material_ui.dart';

import '../../../l10n/l10n_context.dart';
import '../../../shared/utils/localized_decimal.dart';

/// Compact student identity block (number + name + admission number).
class StudentIdentityCell extends StatelessWidget {
  final int index;
  final String studentName;
  final String admissionNumber;

  const StudentIdentityCell({
    super.key,
    required this.index,
    required this.studentName,
    required this.admissionNumber,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final hasAdmission = admissionNumber.isNotEmpty;

    return Row(
      children: [
        SizedBox(
          width: 28,
          child: Text(
            '${index + 1}',
            style: theme.textTheme.bodySmall?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
        ),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                studentName,
                style: theme.textTheme.bodyMedium?.copyWith(
                  fontWeight: FontWeight.w500,
                ),
                overflow: TextOverflow.ellipsis,
              ),
              if (hasAdmission)
                Text(
                  admissionNumber,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: theme.colorScheme.onSurfaceVariant,
                    fontSize: 11,
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

/// Numeric marks input limited to the max marks value.
class MarksInputField extends StatelessWidget {
  final TextEditingController controller;
  final double maxMarks;
  final ValueChanged<String> onChanged;

  const MarksInputField({
    super.key,
    required this.controller,
    required this.maxMarks,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 72,
      child: TextField(
        controller: controller,
        keyboardType: const TextInputType.numberWithOptions(decimal: true),
        inputFormatters: const [LocalizedDecimalInputFormatter()],
        textAlign: TextAlign.center,
        decoration: InputDecoration(
          hintText: '/${maxMarks.toInt()}',
          isDense: true,
          contentPadding:
              const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
          border: const OutlineInputBorder(),
        ),
        onChanged: onChanged,
      ),
    );
  }
}

/// FR-018 / INV-TRUTH-015: explicit "Not entered" state for a blank mark.
/// Text plus an icon (never colour alone), announced to screen readers, and
/// never rendered as 0, a grade or a published state.
class GradeNotEnteredLabel extends StatelessWidget {
  const GradeNotEnteredLabel({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final label = context.l10n.gradeNotEntered;
    return Semantics(
      label: label,
      excludeSemantics: true,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            Icons.remove_circle_outline,
            size: 14,
            color: theme.colorScheme.onSurfaceVariant,
          ),
          const SizedBox(width: 4),
          Text(
            label,
            style: theme.textTheme.bodySmall?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
              fontStyle: FontStyle.italic,
            ),
          ),
        ],
      ),
    );
  }
}

/// Circular letter-grade chip. Returns an empty placeholder when null.
class LetterGradeChip extends StatelessWidget {
  final String? letterGrade;

  const LetterGradeChip({super.key, required this.letterGrade});

  Color _gradeColor(String grade) {
    switch (grade) {
      case 'A':
        return Colors.green;
      case 'B':
        return Colors.blue;
      case 'C':
        return Colors.orange;
      default:
        return Colors.red;
    }
  }

  @override
  Widget build(BuildContext context) {
    if (letterGrade == null) return const SizedBox(width: 36);

    final color = _gradeColor(letterGrade!);
    return SizedBox(
      width: 36,
      child: CircleAvatar(
        radius: 16,
        backgroundColor: color.withValues(alpha: 0.15),
        child: Text(
          letterGrade!,
          style: TextStyle(
            fontWeight: FontWeight.bold,
            fontSize: 13,
            color: color,
          ),
        ),
      ),
    );
  }
}
