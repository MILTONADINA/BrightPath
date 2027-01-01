// Feature 40 FR-018 / FR-002: attendance values shown as semantic status
// (icon plus text from theme tokens), never colour alone and never a raw
// hex. The wire carries the attendance value; this file maps it to a
// semantic status and a localized label. An unrecognised value is shown as
// [SemanticStatus.unknown] with the generic "Status" label, never guessed.
import 'package:flutter/widgets.dart';

import '../../../core/ux/semantic_status_tokens.dart';
import '../../../l10n/l10n_context.dart';

/// Attendance wire values the marking screen can produce or display.
const Set<String> kAttendanceWireValues = {
  'present',
  'absent',
  'late',
  'excused',
};

SemanticStatus attendanceSemanticStatus(String? wire) => switch (wire) {
      attendanceUnmarked => SemanticStatus.neutral,
      'present' => SemanticStatus.success,
      'absent' => SemanticStatus.error,
      'late' => SemanticStatus.warning,
      'excused' => SemanticStatus.info,
      _ => SemanticStatus.unknown,
    };

/// The app's "no deliberate mark yet" value (feature 01 FR-002: every
/// learner starts here).
const attendanceUnmarked = 'unmarked';

/// English label for the unmarked state (pending localization; see open question).
const attendanceNotMarkedLabel = 'Not marked';

String attendanceStatusLabel(BuildContext context, String? wire) {
  final l10n = context.l10n;
  return switch (wire) {
    'present' => l10n.present,
    'absent' => l10n.absent,
    'late' => l10n.late,
    'excused' => l10n.excused,
    attendanceUnmarked => attendanceNotMarkedLabel,
    _ => l10n.status,
  };
}

/// The value a tap on a learner row moves to. The row toggles only between
/// present and absent (late/excused are not set from this control); any
/// other current value toggles to present.
String nextToggledAttendance(String? current) =>
    current == 'present' || current == null ? 'absent' : 'present';
