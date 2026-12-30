import 'package:material_ui/material_ui.dart';

import '../../core/offline/conflict_resolution_retry.dart' show mayTryAgain;
import '../../core/offline/sync_queue.dart';
import '../../l10n/l10n_context.dart';

/// One conflict decision with a bounded, non-PII summary. Never render the raw
/// payload: grades, clinic visits, and messages can contain sensitive fields.
class SyncConflictRow extends StatelessWidget {
  const SyncConflictRow({
    super.key,
    required this.operation,
    required this.busy,
    required this.onKeepMine,
    required this.onReview,
  });

  final SyncOperation operation;
  final bool busy;
  final VoidCallback onKeepMine;

  /// Opens the conflicts screen. This row never discards the local change.
  final VoidCallback onReview;

  @override
  Widget build(BuildContext context) {
    final reviewLabel = context.l10n.syncNextReviewConflict;
    final label = _operationLabel(operation.table);
    final summary = _safeSummary(operation);
    final reference = _shortReference(operation.id);
    // A refused add-only record is only sent again: nothing is kept over.
    final send = mayTryAgain(operation) ? 'Try again' : 'Keep my changes';
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: Theme.of(context).textTheme.titleSmall),
            const SizedBox(height: 4),
            Text(summary),
            Text('Reference $reference'),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                _actionSemantics(
                  key: ValueKey('sync-conflict-keep-${operation.id}'),
                  label: '$send for $label, $summary, '
                      'reference $reference',
                  busy: busy,
                  onTap: onKeepMine,
                  child: FilledButton.icon(
                    icon: const Icon(Icons.upload),
                    label: Text(send),
                    onPressed: busy ? null : onKeepMine,
                  ),
                ),
                _actionSemantics(
                  key: ValueKey('sync-conflict-review-${operation.id}'),
                  label: '$reviewLabel: $label, $summary, '
                      'reference $reference',
                  busy: busy,
                  onTap: onReview,
                  child: OutlinedButton.icon(
                    icon: const Icon(Icons.call_split),
                    label: Text(reviewLabel),
                    onPressed: busy ? null : onReview,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _actionSemantics({
    required Key key,
    required String label,
    required bool busy,
    required VoidCallback onTap,
    required Widget child,
  }) =>
      Semantics(
        key: key,
        container: true,
        button: true,
        enabled: !busy,
        label: label,
        onTap: busy ? null : onTap,
        child: ExcludeSemantics(child: child),
      );
}

/// The change named for a person: its kind, a safe summary and its reference.
String describeConflictedChange(SyncOperation operation) =>
    '${_operationLabel(operation.table)}, ${_safeSummary(operation)}, '
    'reference ${_shortReference(operation.id)}';

String _safeSummary(SyncOperation operation) {
  switch (operation.table) {
    case 'grades':
      final mark = operation.data['marks_obtained'];
      final maximum = operation.data['max_marks'];
      if (mark is num && maximum is num) return 'Score $mark / $maximum';
      return 'Saved grade';
    case 'attendance':
    case 'attendance_records':
      return _safeDateSummary(operation.data['date'], 'Attendance date');
    case 'clinic_visits':
      return _safeDateSummary(operation.data['visit_date'], 'Visit date');
    case 'security_rounds':
      return _safeDateSummary(operation.data['round_time'], 'Round date');
    case 'messages':
      return 'Saved message';
    default:
      return 'Saved offline change';
  }
}

String _safeDateSummary(Object? value, String prefix) {
  if (value is String &&
      value.length >= 10 &&
      RegExp(r'^\d{4}-\d{2}-\d{2}').hasMatch(value)) {
    return '$prefix ${value.substring(0, 10)}';
  }
  return 'Saved offline change';
}

String _shortReference(String id) {
  if (id.isEmpty) return 'unknown';
  return id.length <= 8 ? id : id.substring(id.length - 8);
}

String _operationLabel(String table) {
  switch (table) {
    case 'grades':
      return 'Grade change';
    case 'attendance':
    case 'attendance_records':
      return 'Attendance change';
    case 'clinic_visits':
      return 'Clinic visit';
    case 'security_rounds':
      return 'Security round';
    case 'messages':
      return 'Message';
    default:
      return 'Offline change';
  }
}
