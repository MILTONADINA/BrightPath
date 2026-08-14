import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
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
            error: (_, __) => const Text('Failed to load classes'),
            data: (classes) => DropdownButtonFormField<String>(
              initialValue: selectedClassId,
              decoration: const InputDecoration(
                labelText: 'Select Class',
                isDense: true,
                border: OutlineInputBorder(),
              ),
              items: classes.map((c) {
                final id = c['id'] as String? ?? '';
                final name = c['name'] as String? ?? 'Class';
                return DropdownMenuItem(value: id, child: Text(name));
              }).toList(),
              onChanged: (id) {
                if (id == null) return;
                final cls = classes.firstWhere((c) => c['id'] == id);
                onClassSelected(id, cls['name'] as String? ?? 'Class');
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
              decoration: const InputDecoration(
                labelText: 'Select Assessment',
                isDense: true,
                border: OutlineInputBorder(),
              ),
              items: gradeState.assessments.map((a) {
                final subject =
                    a.subjectName != null ? '${a.subjectName}, ' : '';
                return DropdownMenuItem(
                  value: a.id,
                  child: Text(
                    '${a.name} (${subject}max: ${a.maxMarks.toInt()})',
                  ),
                );
              }).toList(),
              onChanged: (id) {
                if (id != null) onAssessmentSelected(id);
              },
            )
          else if (selectedClassId != null && !gradeState.isLoadingAssessments)
            Text(
              'No assessments found for this class',
              style: theme.textTheme.bodySmall?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
              ),
            ),
        ],
      ),
    );
  }
}
