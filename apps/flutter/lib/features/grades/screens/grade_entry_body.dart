import 'package:flutter/material.dart';
import '../../../l10n/l10n_context.dart';
import '../models/grade_entry.dart';
import '../providers/grade_entry_provider.dart';
import '../widgets/student_grade_row.dart';

/// Builds the body content area for the grade entry screen, including
/// empty / error / loading states and the student list.
class GradeEntryBody extends StatelessWidget {
  final GradeEntryState gradeState;
  final String? selectedClassId;
  final TextEditingController Function(GradeEntryModel entry) controllerFor;
  final TextEditingController Function(GradeEntryModel entry)
      remarksControllerFor;
  final void Function(String studentId, String value, double maxMarks)
      onMarksChanged;
  final void Function(String studentId, String value) onRemarksChanged;
  final VoidCallback onRetry;

  const GradeEntryBody({
    super.key,
    required this.gradeState,
    required this.selectedClassId,
    required this.controllerFor,
    required this.remarksControllerFor,
    required this.onMarksChanged,
    required this.onRemarksChanged,
    required this.onRetry,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    if (gradeState.isLoadingStudents) {
      return const Center(child: CircularProgressIndicator());
    }

    if (gradeState.error != null && gradeState.entries.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline, size: 48, color: Colors.red),
            const SizedBox(height: 16),
            Text(context.l10n.failedLoadStudents),
            const SizedBox(height: 8),
            FilledButton(
              onPressed: onRetry,
              child: Text(context.l10n.retry),
            ),
          ],
        ),
      );
    }

    if (gradeState.entries.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              Icons.edit_note,
              size: 64,
              color: theme.colorScheme.primary.withValues(alpha: 0.5),
            ),
            const SizedBox(height: 16),
            Text(
              selectedClassId == null
                  ? context.l10n.selectClassAssessment
                  : gradeState.selectedAssessmentId == null
                      ? context.l10n.selectAssessment
                      : context.l10n.noStudentsEnrolled,
              style: theme.textTheme.bodyMedium?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
              ),
            ),
          ],
        ),
      );
    }

    final maxMarks = gradeState.selectedAssessment?.maxMarks ?? 100;

    return ListView.builder(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      itemCount: gradeState.entries.length,
      itemBuilder: (context, index) {
        final entry = gradeState.entries[index];
        return StudentGradeRow(
          entry: entry,
          maxMarks: maxMarks,
          controller: controllerFor(entry),
          remarksController: remarksControllerFor(entry),
          onMarksChanged: (value) =>
              onMarksChanged(entry.studentId, value, maxMarks),
          onRemarksChanged: (value) => onRemarksChanged(entry.studentId, value),
          index: index,
        );
      },
    );
  }
}
