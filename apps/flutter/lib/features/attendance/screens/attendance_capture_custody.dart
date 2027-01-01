/// Offline custody rules for native attendance capture (FR-008,
/// BP-ATTENDANCE-COMMIT-001, BP-BLUEPRINT-0524-R02-AC-001).
///
/// A capture kind may keep an intent on the device only when it has BOTH a
/// preload/queue bound and a custody rule. A kind without either refuses before
/// any "saved" or "available offline" UI is shown, so the teacher is never told
/// that marks were kept when nothing could keep them safely.
library;

import 'attendance_save_guard.dart';

/// The attendance capture surfaces the native app knows about.
enum AttendanceCaptureKind {
  /// Daily class register: the existing per-principal sync queue.
  classRegister,

  /// Course-session capture (tertiary/TVET). No bound or custody rule is
  /// specified yet, so it is refused offline.
  courseSession,
}

/// The bound and custody rule one capture kind runs under.
class AttendanceCaptureCustody {
  /// Most learner entries one queued intent may carry.
  final int? queueBound;

  /// Who may see, replay or purge the queued intent.
  final String? custodyRule;

  const AttendanceCaptureCustody({this.queueBound, this.custodyRule});

  bool get isComplete =>
      queueBound != null && queueBound! > 0 && (custodyRule ?? '').isNotEmpty;
}

/// Declared custody per kind. The class register reuses the queue's existing
/// entry bound and its per-principal owner scope (an intent is stamped with
/// its tenant and user and is never shown to or replayed for anyone else).
/// Course capture has none: its row stays refused until it is specified.
const Map<AttendanceCaptureKind, AttendanceCaptureCustody>
    attendanceCaptureCustody = {
  AttendanceCaptureKind.classRegister: AttendanceCaptureCustody(
    queueBound: attendanceReplayEntryLimit,
    custodyRule: 'per-principal-owner-scope',
  ),
  AttendanceCaptureKind.courseSession: AttendanceCaptureCustody(),
};

/// Refusal for an offline capture without a bound or custody rule, else null.
String? attendanceCaptureCustodyError(AttendanceCaptureKind kind) {
  final custody = attendanceCaptureCustody[kind];
  if (custody != null && custody.isComplete) return null;
  return 'This register cannot be kept on this device. Nothing was saved. '
      'Reconnect and save it online.';
}
