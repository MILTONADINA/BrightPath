/// Commit of one complete configured-session roster (BP-ATTENDANCE-CAPTURE-001).
///
/// The intent carries the client intent id, the roster version the marks were
/// taken against and the policy version, so a lost response replays to the one
/// commit and a stale roster is a typed conflict, never an overwrite.
library;

import 'package:dio/dio.dart';

import 'attendance_configured_roster.dart';

const _appToWire = {
  'present': 'PRESENT',
  'absent': 'ABSENT',
  'excused': 'EXCUSED',
};

/// One complete reviewed aggregate, retained locally until the server answers.
final class AttendanceCommitIntent {
  final String intentId;
  final String sessionId;
  final int baseRosterVersion;
  final String policyVersionId;

  /// learner id -> wire status, one per roster learner.
  final Map<String, String> marks;

  const AttendanceCommitIntent({
    required this.intentId,
    required this.sessionId,
    required this.baseRosterVersion,
    required this.policyVersionId,
    required this.marks,
  });

  Map<String, dynamic> toBody() => {
        'intent_id': intentId,
        'base_roster_version': baseRosterVersion,
        'policy_version_id': policyVersionId,
        'marks': [
          for (final e in marks.entries)
            {'learner_id': e.key, 'status': e.value},
        ],
      };
}

/// Builds the intent, or throws [StateError] with a teacher-facing reason when
/// a learner is still unmarked or a chosen status is not enabled.
AttendanceCommitIntent buildAttendanceCommitIntent({
  required ConfiguredAttendanceRoster roster,
  required Map<String, String> attendance,
  required String intentId,
}) {
  if (roster.entries.isEmpty) {
    throw StateError('No learners are on this roster. Reload before saving.');
  }
  final marks = <String, String>{};
  for (final entry in roster.entries) {
    final status = attendance[entry.learnerId] ?? 'unmarked';
    if (status == 'unmarked') {
      throw StateError('Mark every learner before saving.');
    }
    final wire = _appToWire[status];
    if (wire == null || !roster.enabledStatuses.contains(status)) {
      throw StateError(
        "A chosen status is not enabled by your school's attendance policy.",
      );
    }
    marks[entry.learnerId] = wire;
  }
  return AttendanceCommitIntent(
    intentId: intentId,
    sessionId: roster.session.id,
    baseRosterVersion: roster.session.rosterVersion,
    policyVersionId: roster.session.policyVersionId,
    marks: marks,
  );
}

/// The typed result of one commit attempt.
sealed class AttendanceCommitOutcome {
  const AttendanceCommitOutcome();
}

final class AttendanceCommitted extends AttendanceCommitOutcome {
  final String effectId;
  const AttendanceCommitted(this.effectId);
}

/// The server roster changed; [intent] is kept so nothing the teacher marked is lost.
final class AttendanceRosterConflict extends AttendanceCommitOutcome {
  final AttendanceCommitIntent intent;
  const AttendanceRosterConflict(this.intent);
}

final class AttendanceCommitRefused extends AttendanceCommitOutcome {
  final String code;
  final String message;
  const AttendanceCommitRefused(this.code, this.message);
}

const _refusals = {
  'ATTENDANCE_POLICY_NOT_CONFIGURED':
      'Your school has not published an attendance policy, so attendance cannot be saved yet.',
  'ATTENDANCE_POLICY_CONFLICT':
      'The attendance policy changed since this register was opened. Reload it.',
  'ATTENDANCE_COMMIT_INCOMPLETE':
      'Every learner on the roster must be marked exactly once.',
  'ATTENDANCE_STATUS_NOT_ENABLED':
      "A chosen status is not enabled by your school's attendance policy.",
  'ATTENDANCE_SESSION_COMMITTED':
      'This register was already saved by someone else. Reload to see it.',
  'ATTENDANCE_INTENT_CONFLICT':
      'This save conflicts with an earlier save. Reload the register.',
};

/// Posts [intent] once. Connectivity errors are rethrown to the caller, which
/// keeps the intent and retries with the SAME intent id.
Future<AttendanceCommitOutcome> postAttendanceCommit({
  required ConfiguredPost post,
  required AttendanceCommitIntent intent,
}) async {
  try {
    final body = await post(
      '/attendance/configured-sessions/${intent.sessionId}/commits',
      intent.toBody(),
    );
    final effectId = body is Map ? body['effect_id'] : null;
    return AttendanceCommitted(effectId is String ? effectId : '');
  } on DioException catch (error) {
    final code = attendanceErrorCode(error);
    if (code == 'ATTENDANCE_ROSTER_CONFLICT') {
      return AttendanceRosterConflict(intent);
    }
    final message = code == null ? null : _refusals[code];
    if (message != null) return AttendanceCommitRefused(code!, message);
    rethrow;
  }
}
