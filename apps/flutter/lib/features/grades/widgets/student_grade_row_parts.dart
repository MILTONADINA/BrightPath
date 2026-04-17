import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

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
        keyboardType: TextInputType.number,
        inputFormatters: [
          FilteringTextInputFormatter.digitsOnly,
          LengthLimitingTextInputFormatter(
            maxMarks.toInt().toString().length + 1,
          ),
        ],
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
