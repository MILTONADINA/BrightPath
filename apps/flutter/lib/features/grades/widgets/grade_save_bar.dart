import 'package:flutter/material.dart';
import '../providers/grade_entry_provider.dart';

/// Bottom bar showing graded student count and save button.
class GradeSaveBar extends StatelessWidget {
  final GradeEntryState gradeState;
  final VoidCallback onSave;

  const GradeSaveBar({
    super.key,
    required this.gradeState,
    required this.onSave,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Container(
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        border: Border(
          top: BorderSide(color: theme.colorScheme.outlineVariant, width: 1),
        ),
      ),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                '${gradeState.filledCount} of ${gradeState.entries.length} students graded',
                style: theme.textTheme.bodySmall?.copyWith(
                  color: theme.colorScheme.onSurfaceVariant,
                ),
              ),
              const SizedBox(height: 8),
              FilledButton.icon(
                onPressed: gradeState.isSaving || gradeState.filledCount == 0
                    ? null
                    : onSave,
                style: FilledButton.styleFrom(
                  minimumSize: const Size(double.infinity, 48),
                ),
                icon: gradeState.isSaving
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : const Icon(Icons.save),
                label: Text(
                  gradeState.isSaving ? 'Saving...' : 'Save Grades',
                  style: const TextStyle(fontSize: 16),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
