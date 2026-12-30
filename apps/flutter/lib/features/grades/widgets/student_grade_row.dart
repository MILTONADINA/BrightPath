import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import '../../../core/validation/sync_text_constraints.dart';
import '../../../l10n/l10n_context.dart';
import '../models/grade_entry.dart';
import 'student_grade_row_parts.dart';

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

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  flex: 3,
                  child: StudentIdentityCell(
                    index: widget.index,
                    studentName: widget.entry.studentName,
                    admissionNumber: widget.entry.admissionNumber,
                  ),
                ),
                const SizedBox(width: 8),
                MarksInputField(
                  controller: widget.controller,
                  maxMarks: widget.maxMarks,
                  onChanged: widget.onMarksChanged,
                ),
                const SizedBox(width: 8),
                LetterGradeChip(
                  letterGrade: hasMarks ? letterGrade : null,
                ),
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
                    tooltip: context.l10n.addRemarks,
                    onPressed: () {
                      setState(() => _showRemarks = !_showRemarks);
                    },
                  ),
                ),
              ],
            ),

            // FR-018: a blank mark is an explicit, localized "Not entered"
            // state in text — never 0, never published, not colour alone.
            if (!hasMarks)
              const Padding(
                padding: EdgeInsets.only(left: 28, top: 4),
                child: GradeNotEnteredLabel(),
              ),

            // Remarks field (collapsible)
            if (_showRemarks)
              Padding(
                padding: const EdgeInsets.only(left: 28, top: 8),
                child: TextField(
                  controller: widget.remarksController,
                  decoration: InputDecoration(
                    hintText: context.l10n.optionalRemarks,
                    isDense: true,
                    contentPadding:
                        const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                    border: const OutlineInputBorder(),
                  ),
                  style: theme.textTheme.bodySmall,
                  maxLines: 1,
                  inputFormatters: [
                    LengthLimitingTextInputFormatter(syncLongTextMaxLength),
                  ],
                  onChanged: widget.onRemarksChanged,
                ),
              ),
          ],
        ),
      ),
    );
  }
}
