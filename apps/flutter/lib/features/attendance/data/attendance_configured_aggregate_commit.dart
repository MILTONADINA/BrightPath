/// Commit one complete configured-session aggregate (FR-006, FR-007,
/// BP-ATTENDANCE-COMMIT-001) with a stable intent_id, the base roster version
/// and the policy version the session was opened against.
///
/// The intent is derived from the session and the signed-in user, so a lost
/// response, a retry or an app restart reuses it and the server answers with
/// the same effect_id. A stale roster is a typed [AttendanceRosterConflict]
/// that keeps the teacher's marks; nothing is defaulted or dropped.
library;

import 'package:dio/dio.dart';
import 'package:uuid/uuid.dart';

import '../../../core/offline/sync_retry_policy.dart';
import '../screens/attendance_roster_conflict_model.dart';
import 'attendance_configured_session.dart';

const _uuid = Uuid();

/// Native mark -> committable policy status. `late` has no configured status
/// in the published V1 policy vocabulary, so it is refused, never mapped.
const _committable = {
  'present': 'PRESENT',
  'absent': 'ABSENT',
  'excused': 'EXCUSED',
};

/// The stable commit intent for one session and one teacher.
String configuredCommitIntent({
  required String sessionId,
  required String userId,
}) =>
    _uuid.v5(Namespace.url.value, 'attendance-commit:$sessionId:$userId');

/// Upper-case marks for the commit, or null when any mark is not committable.
Map<String, String>? configuredCommitMarks(Map<String, String> marks) {
  final out = <String, String>{};
  for (final entry in marks.entries) {
    final status = _committable[entry.value];
    if (status == null) return null;
    out[entry.key] = status;
  }
  return out;
}

/// The outcome of one commit attempt.
sealed class ConfiguredCommitOutcome {
  const ConfiguredCommitOutcome();
}

final class ConfiguredCommitted extends ConfiguredCommitOutcome {
  final String effectId;
  const ConfiguredCommitted(this.effectId);
}

final class ConfiguredRosterConflict extends ConfiguredCommitOutcome {
  final AttendanceRosterConflict conflict;
  const ConfiguredRosterConflict(this.conflict);
}

/// The policy changed after the session was opened, or another commit closed
/// the session: nothing was written and the teacher's marks are kept.
final class ConfiguredCommitRefused extends ConfiguredCommitOutcome {
  final String code;
  final String message;
  const ConfiguredCommitRefused(this.code, this.message);
}

/// The request may or may not have reached the server. Retrying with the same
/// intent reconciles it; it is never reported as saved.
final class ConfiguredCommitIndeterminate extends ConfiguredCommitOutcome {
  const ConfiguredCommitIndeterminate();
}

/// The commit body the server and the offline queue both use.
Map<String, dynamic> configuredCommitBody({
  required String intentId,
  required ConfiguredSessionRef session,
  required Map<String, String> marks,
}) =>
    {
      'intent_id': intentId,
      'base_roster_version': session.rosterVersion,
      'policy_version_id': session.policyVersionId,
      'marks': [
        for (final e in marks.entries) {'learner_id': e.key, 'status': e.value},
      ],
    };

/// POST the aggregate and classify the answer.
Future<ConfiguredCommitOutcome> commitConfiguredAggregate(
  ConfiguredPost post, {
  required ConfiguredSessionRef session,
  required String intentId,
  required String classId,
  required Map<String, String> localMarks,
  required Map<String, String> commitMarks,
}) async {
  try {
    final body = unwrapConfiguredData(
      await post(
        '/attendance/configured-sessions/${session.id}/commits',
        configuredCommitBody(
          intentId: intentId,
          session: session,
          marks: commitMarks,
        ),
      ),
    );
    final effectId = body is Map ? body['effect_id']?.toString() : null;
    if (effectId == null || effectId.isEmpty) {
      return const ConfiguredCommitIndeterminate();
    }
    return ConfiguredCommitted(effectId);
  } on DioException catch (error) {
    if (error.response == null || SyncRetryPolicy.isConnectivityError(error)) {
      return const ConfiguredCommitIndeterminate();
    }
    final status = error.response?.statusCode ?? 0;
    if (status >= 500) return const ConfiguredCommitIndeterminate();
    final data = error.response?.data;
    final conflict = AttendanceRosterConflict.fromServerError(
      data,
      intentId: intentId,
      classId: classId,
      date: session.sessionDate,
      intentMarks: localMarks,
    );
    if (conflict != null) return ConfiguredRosterConflict(conflict);
    final envelope = data is Map && data['error'] is Map ? data['error'] : data;
    final code = envelope is Map ? envelope['code']?.toString() : null;
    final message = envelope is Map ? envelope['message']?.toString() : null;
    return ConfiguredCommitRefused(
      code ?? 'HTTP_$status',
      message ?? 'The attendance commit was refused.',
    );
  }
}
