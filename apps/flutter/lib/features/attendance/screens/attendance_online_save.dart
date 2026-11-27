import '../../../core/api/api_client.dart';
import '../data/attendance_configured_commit.dart';
import '../data/attendance_configured_roster.dart';

/// Online attendance save through the configured-session commit
/// (BP-ATTENDANCE-CAPTURE-001). POST /attendance/records/bulk is refused by the
/// server (BP-ATTENDANCE-BULK-001), so per-status batches are no longer sent:
/// one complete roster intent is committed with its roster and policy version.

/// GET through the app's authenticated NestJS transport.
ConfiguredGet configuredGetFrom(ApiClient api) =>
    (path, {query}) async =>
        (await api.get<dynamic>(path, queryParameters: query)).data;

/// POST through the app's authenticated NestJS transport.
ConfiguredPost configuredPostFrom(ApiClient api) =>
    (path, body) async => (await api.post<dynamic>(path, data: body)).data;

/// Builds the complete intent (throws [StateError] when a learner is unmarked
/// or a status is not enabled) and commits it once.
Future<AttendanceCommitOutcome> commitAttendanceOnline({
  required ConfiguredPost post,
  required ConfiguredAttendanceRoster roster,
  required Map<String, String> attendance,
  required String intentId,
}) {
  final intent = buildAttendanceCommitIntent(
    roster: roster,
    attendance: attendance,
    intentId: intentId,
  );
  return postAttendanceCommit(post: post, intent: intent);
}
