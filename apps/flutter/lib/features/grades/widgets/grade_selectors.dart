import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../l10n/l10n_context.dart';
import '../providers/grade_entry_provider.dart';

/// Class and assessment dropdown selectors shown at the top of the grade
/// entry screen.
class GradeSelectors extends StatelessWidget {
  final String? selectedClassId;
  final AsyncValue<List<Map<String, dynamic>>> classesAsync;
  final GradeEntryState gradeState;
  final void Function(String classId, String className) onClassSelected;
  final void Function(String assessmentId) onAssessmentSelected;

  const GradeSelectors({
    super.key,
    required this.selectedClassId,
    required this.classesAsync,
    required this.gradeState,
    required this.onClassSelected,
    required this.onAssessmentSelected,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Container(
      padding: const EdgeInsets.all(16),
      color: theme.colorScheme.surfaceContainerLow,
      child: Column(
        children: [
          // Class dropdown
          classesAsync.when(
            loading: () => const LinearProgressIndicator(),
            error: (_, __) => Text(context.l10n.failedLoadClasses),
            data: (classes) => DropdownButtonFormField<String>(
              initialValue: selectedClassId,
              decoration: InputDecoration(
                labelText: context.l10n.selectClass,
                isDense: true,
                border: const OutlineInputBorder(),
              ),
              items: classes.map((c) {
                final id = c['id'] as String? ?? '';
                final name = c['name'] as String? ?? context.l10n.classFallback;
                return DropdownMenuItem(value: id, child: Text(name));
              }).toList(),
              onChanged: (id) {
                if (id == null) return;
                final cls = classes.firstWhere((c) => c['id'] == id);
                onClassSelected(
                  id,
                  cls['name'] as String? ?? context.l10n.classFallback,
                );
              },
            ),
          ),
          const SizedBox(height: 12),

          // Assessment dropdown
          if (gradeState.isLoadingAssessments)
            const LinearProgressIndicator()
          else if (gradeState.assessments.isNotEmpty)
            DropdownButtonFormField<String>(
              initialValue: gradeState.selectedAssessmentId,
              decoration: InputDecoration(
                labelText: context.l10n.selectAssessmentLabel,
                isDense: true,
                border: const OutlineInputBorder(),
              ),
              items: gradeState.assessments.map((a) {
                final subject =
                    a.subjectName != null ? '${a.subjectName}, ' : '';
                return DropdownMenuItem(
                  value: a.id,
                  child: Text(
                    context.l10n.assessmentOption(
                      a.name,
                      subject,
                      a.maxMarks.toInt(),
                    ),
                  ),
                );
              }).toList(),
              onChanged: (id) {
                if (id != null) onAssessmentSelected(id);
              },
            )
          else if (selectedClassId != null && !gradeState.isLoadingAssessments)
            Text(
              context.l10n.noAssessmentsForClass,
              style: theme.textTheme.bodySmall?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
              ),
            ),
        ],
      ),
    );
  }
}
