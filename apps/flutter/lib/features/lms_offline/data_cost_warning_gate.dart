import 'package:material_ui/material_ui.dart';

/// Feature 69 FR-005: the approved data-cost warning is shown before a costly
/// transfer starts. Nothing starts until the learner confirms, and the copy
/// never claims the transfer can resume; an interrupted transfer restarts.
class DataCostWarningGate extends StatelessWidget {
  const DataCostWarningGate({
    super.key,
    required this.sizeBytes,
    required this.onConfirmed,
    required this.onCancelled,
  });

  final int sizeBytes;
  final VoidCallback onConfirmed;
  final VoidCallback onCancelled;

  static String sizeLabel(int bytes) {
    if (bytes >= 1024 * 1024) {
      return '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
    }
    return '${(bytes / 1024).ceil()} KB';
  }

  @override
  Widget build(BuildContext context) {
    return Semantics(
      liveRegion: true,
      container: true,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'This will use about ${sizeLabel(sizeBytes)} of mobile data.',
              key: const Key('data-cost-warning'),
            ),
            const SizedBox(height: 8),
            const Text(
              'If it is interrupted it starts again from the beginning.',
              key: Key('data-cost-restart-note'),
            ),
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                ConstrainedBox(
                  constraints:
                      const BoxConstraints(minHeight: 48, minWidth: 48),
                  child: FilledButton(
                    key: const Key('data-cost-continue'),
                    onPressed: onConfirmed,
                    child: const Text('Continue'),
                  ),
                ),
                ConstrainedBox(
                  constraints:
                      const BoxConstraints(minHeight: 48, minWidth: 48),
                  child: OutlinedButton(
                    key: const Key('data-cost-cancel'),
                    onPressed: onCancelled,
                    child: const Text('Cancel'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
