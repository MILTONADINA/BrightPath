import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/corrections/correct_with_reason_button.dart';
import '../../../core/corrections/correction_submitter.dart';
import '../../../l10n/l10n_context.dart';
import 'attendance_correction_submitter.dart';
import 'committed_attendance_mark.dart';

const committedMarksHeading = 'Committed marks';
const committedMarksExplainer =
    'A saved mark is not changed or removed here. To fix one, correct it '
    'with a reason; the earlier version stays in the history.';

String committedMarkSubtitle(String statusLabel, int version) =>
    '$statusLabel, version $version';

/// Read-only list of committed marks, each with "Correct with reason"
/// (feature 41 FR-008). Rows have no tap, toggle or undo: the only change
/// is an appended correction, after which the row shows the new version.
class AttendanceCommittedMarksList extends ConsumerStatefulWidget {
  final List<CommittedAttendanceMark> marks;

  /// Defaults to the (null, unbound) catalogue binding: deny by default.
  final String? operationId;

  /// Test seam; defaults to [AttendanceCorrectionSubmitter.api].
  final CorrectionSubmitter Function(
    CommittedAttendanceMark mark,
    void Function(CommittedAttendanceMark next) onCommitted,
  )? submitterFor;

  const AttendanceCommittedMarksList({
    super.key,
    required this.marks,
    this.operationId = attendanceMarkCorrectionOperationId,
    this.submitterFor,
  });

  @override
  ConsumerState<AttendanceCommittedMarksList> createState() =>
      _AttendanceCommittedMarksListState();
}

class _AttendanceCommittedMarksListState
    extends ConsumerState<AttendanceCommittedMarksList> {
  final Map<String, CommittedAttendanceMark> _shown = {};

  String _key(CommittedAttendanceMark m) => '${m.commitId}:${m.learnerId}';

  String _label(BuildContext context, String status) => switch (status) {
        'PRESENT' => context.l10n.present,
        'ABSENT' => context.l10n.absent,
        'EXCUSED' => context.l10n.excused,
        _ => status,
      };

  void _onCommitted(CommittedAttendanceMark next) {
    if (mounted) setState(() => _shown[_key(next)] = next);
  }

  CorrectionSubmitter _submitter(CommittedAttendanceMark mark) =>
      widget.submitterFor?.call(mark, _onCommitted) ??
      AttendanceCorrectionSubmitter.api(
        ref.read(apiClientProvider),
        mark,
        onCommitted: _onCommitted,
      );

  @override
  Widget build(BuildContext context) {
    if (widget.marks.isEmpty) return const SizedBox.shrink();
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          header: true,
          child:
              Text(committedMarksHeading, style: theme.textTheme.titleMedium),
        ),
        const SizedBox(height: 4),
        Text(committedMarksExplainer, style: theme.textTheme.bodySmall),
        const SizedBox(height: 8),
        for (final original in widget.marks) _row(context, original),
      ],
    );
  }

  Widget _row(BuildContext context, CommittedAttendanceMark original) {
    final mark = _shown[_key(original)] ?? original;
    final label = _label(context, mark.status);
    return ListTile(
      key: ValueKey('committed-mark-${_key(mark)}'),
      contentPadding: EdgeInsets.zero,
      title: Text(mark.learnerName),
      subtitle: Text(committedMarkSubtitle(label, mark.versionNo)),
      trailing: CorrectWithReasonButton(
        key: ValueKey('correct-${_key(mark)}-${mark.versionNo}'),
        target: attendanceCorrectionTarget(
          mark,
          labelOf: (s) => _label(context, s),
          operationId: widget.operationId,
        ),
        submitter: _submitter(mark),
      ),
    );
  }
}
