import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../models/grade_entry.dart';

/// Individual student row for grade entry.
///
/// Kept as a separate StatefulWidget to minimize rebuilds in ListView.builder.
/// Shows student name, admission number, marks input, letter grade chip,
/// and a collapsible remarks field.
class StudentGradeRow extends StatefulWidget {
  final GradeEntryModel entry;
  final double maxMarks;
  final TextEditingController controller;
  final TextEditingController remarksController;
  final ValueChanged<String> onMarksChanged;
  final ValueChanged<String> onRemarksChanged;
  final int index;

  const StudentGradeRow({
    super.key,
    required this.entry,
    required this.maxMarks,
    required this.controller,
    required this.remarksController,
    required this.onMarksChanged,
    required this.onRemarksChanged,
    required this.index,
  });

  @override
  State<StudentGradeRow> createState() => _StudentGradeRowState();
}

class _StudentGradeRowState extends State<StudentGradeRow> {
  bool _showRemarks = false;

  @override
  void initState() {
    super.initState();
    _showRemarks = widget.entry.remarks?.isNotEmpty == true;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final hasMarks = widget.entry.marksObtained != null;
    final letterGrade = widget.entry.letterGrade;
    final hasAdmission = widget.entry.admissionNumber.isNotEmpty;

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                // Student number
                SizedBox(
                  width: 28,
                  child: Text(
                    '${widget.index + 1}',
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: theme.colorScheme.onSurfaceVariant,
                    ),
                  ),
                ),

                // Student name + admission number
                Expanded(
                  flex: 3,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        widget.entry.studentName,
                        style: theme.textTheme.bodyMedium?.copyWith(
                          fontWeight: FontWeight.w500,
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                      if (hasAdmission)
                        Text(
                          widget.entry.admissionNumber,
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: theme.colorScheme.onSurfaceVariant,
                            fontSize: 11,
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),

                // Marks input
                SizedBox(
                  width: 72,
                  child: TextField(
                    controller: widget.controller,
                    keyboardType: TextInputType.number,
                    inputFormatters: [
                      FilteringTextInputFormatter.digitsOnly,
                      LengthLimitingTextInputFormatter(
                        widget.maxMarks.toInt().toString().length + 1,
                      ),
                    ],
                    textAlign: TextAlign.center,
                    decoration: InputDecoration(
                      hintText: '/${widget.maxMarks.toInt()}',
                      isDense: true,
                      contentPadding: const EdgeInsets.symmetric(
                          horizontal: 8, vertical: 10),
                      border: const OutlineInputBorder(),
                    ),
                    onChanged: widget.onMarksChanged,
                  ),
                ),
                const SizedBox(width: 8),

                // Letter grade chip
                SizedBox(
                  width: 36,
                  child: hasMarks && letterGrade != null
                      ? CircleAvatar(
                          radius: 16,
                          backgroundColor:
                              _gradeColor(letterGrade).withValues(alpha: 0.15),
                          child: Text(
                            letterGrade,
                            style: TextStyle(
                              fontWeight: FontWeight.bold,
                              fontSize: 13,
                              color: _gradeColor(letterGrade),
                            ),
                          ),
                        )
                      : const SizedBox.shrink(),
                ),

                // Remarks toggle
                SizedBox(
                  width: 32,
                  child: IconButton(
                    icon: Icon(
                      _showRemarks ? Icons.comment : Icons.comment_outlined,
                      size: 18,
                      color: _showRemarks
                          ? theme.colorScheme.primary
                          : theme.colorScheme.onSurfaceVariant,
                    ),
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(
                      minWidth: 32,
                      minHeight: 32,
                    ),
                    tooltip: 'Add remarks',
                    onPressed: () {
                      setState(() => _showRemarks = !_showRemarks);
                    },
                  ),
                ),
              ],
            ),

            // Remarks field (collapsible)
            if (_showRemarks)
              Padding(
                padding: const EdgeInsets.only(left: 28, top: 8),
                child: TextField(
                  controller: widget.remarksController,
                  decoration: const InputDecoration(
                    hintText: 'Optional remarks...',
                    isDense: true,
                    contentPadding:
                        EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                    border: OutlineInputBorder(),
                  ),
                  style: theme.textTheme.bodySmall,
                  maxLines: 1,
                  onChanged: widget.onRemarksChanged,
                ),
              ),
          ],
        ),
      ),
    );
  }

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
}
