/// Native attendance save through a configured session (FR-006, FR-007,
/// FR-017). This replaces the per-status `POST /attendance/records/bulk`
/// batches, which the backend refuses (ATTENDANCE_BULK_MARKING_NOT_APPROVED)
/// and which could commit a hybrid roster no teacher submitted.
///
/// Flow: resolve the configured session from the published policy, open (or
/// select) the one aggregate for this class and loaded day, compare the
/// server roster with the marked learners, then commit the complete aggregate
/// once with a stable intent. An unconfirmed commit keeps the same intent in
/// the durable offline queue so replay targets the same aggregate.
library;

import 'package:dio/dio.dart';

import '../../../core/offline/sync_attendance_commit.dart';
import '../../../core/offline/sync_owner_scope.dart';
import '../../../core/offline/sync_retry_policy.dart';
import '../data/attendance_configured_commit.dart';
import '../data/attendance_configured_session.dart';
import 'attendance_capture_custody.dart';
import 'attendance_offline_save.dart' show AttendanceEnqueue;
import 'attendance_roster_conflict_model.dart';
import 'attendance_save_result.dart';

const _notSaved = 'Nothing was saved.';

/// Save the complete register for [classId] on [date] via a configured session.
Future<AttendanceSaveResult> saveConfiguredAttendance({
  required ConfiguredGet get,
  required ConfiguredPost post,
  required bool Function() isOnline,
  required AttendanceEnqueue enqueue,
  required SyncOwnerScope owner,
  required String classId,
  required String date,
  required Map<String, String> marks,
  String? configuredSessionId,
}) async {
  final commitMarks = configuredCommitMarks(marks);
  if (commitMarks == null) {
    return const AttendanceSaveResult(
      success: false,
      errorMessage:
          'Late is not a status in your school\'s attendance '
          'policy. Mark those learners present, absent or excused. $_notSaved',
    );
  }
  if (!isOnline()) {
    return const AttendanceSaveResult(
      success: false,
      errorMessage: 'Connect to open this attendance session. $_notSaved',
    );
  }
  final ConfiguredSessionRef session;
  try {
    final key = await resolveConfiguredSessionId(
      get,
      requested: configuredSessionId,
    );
    if (key == null) {
      return const AttendanceSaveResult(
        success: false,
        errorMessage:
            'Choose the attendance session to mark; the school '
            'policy has none, or more than one. $_notSaved',
      );
    }
    session = await openConfiguredSession(
      post,
      cohortId: classId,
      date: date,
      configuredSessionId: key,
    );
    if (!session.isOpen) {
      return const AttendanceSaveResult(
        success: false,
        errorMessage:
            'This session is already committed. Use a correction '
            'to change it. $_notSaved',
      );
    }
    final roster = await loadConfiguredRoster(get, session.id);
    final intentId = configuredCommitIntent(
      sessionId: session.id,
      userId: owner.userId,
    );
    if (roster.length != marks.length || !roster.containsAll(marks.keys)) {
      return _conflict(
        AttendanceRosterConflict(
          intentId: intentId,
          classId: classId,
          date: date,
          intentMarks: Map.unmodifiable(marks),
          serverRoster: roster,
        ),
      );
    }
    final outcome = await commitConfiguredAggregate(
      post,
      session: session,
      intentId: intentId,
      classId: classId,
      localMarks: marks,
      commitMarks: commitMarks,
    );
    return switch (outcome) {
      ConfiguredCommitted(:final effectId) => AttendanceSaveResult(
        success: true,
        effectId: effectId,
      ),
      ConfiguredRosterConflict(:final conflict) => _conflict(conflict),
      ConfiguredCommitRefused(:final message) => AttendanceSaveResult(
        success: false,
        errorMessage: '$message $_notSaved',
      ),
      ConfiguredCommitIndeterminate() => await _keepIntent(
        enqueue,
        owner,
        session,
        intentId,
        commitMarks,
      ),
    };
  } on DioException catch (error) {
    final reason = SyncRetryPolicy.isConnectivityError(error)
        ? 'The connection dropped before the session was opened.'
        : 'The attendance session could not be opened.';
    return AttendanceSaveResult(
      success: false,
      errorMessage: '$reason $_notSaved',
    );
  } on StateError catch (error) {
    return AttendanceSaveResult(
      success: false,
      errorMessage: '${error.message} $_notSaved',
    );
  }
}

AttendanceSaveResult _conflict(AttendanceRosterConflict conflict) =>
    AttendanceSaveResult(
      success: false,
      rosterConflict: conflict,
      errorMessage:
          'The class roster changed since you marked it. Your marks '
          'are kept; review the changed learners and save again.',
    );

/// Keep the same intent in the durable queue; replay reaches the same aggregate.
Future<AttendanceSaveResult> _keepIntent(
  AttendanceEnqueue enqueue,
  SyncOwnerScope owner,
  ConfiguredSessionRef session,
  String intentId,
  Map<String, String> commitMarks,
) async {
  final custodyError = attendanceCaptureCustodyError(
    AttendanceCaptureKind.classRegister,
  );
  if (custodyError != null) {
    return AttendanceSaveResult(success: false, errorMessage: custodyError);
  }
  try {
    await enqueue(
      attendanceConfiguredCommitOperation(
        sessionId: session.id,
        intentId: intentId,
        baseRosterVersion: session.rosterVersion,
        policyVersionId: session.policyVersionId,
        marks: commitMarks,
        tenantId: owner.tenantId,
        userId: owner.userId,
      ),
    );
    return const AttendanceSaveResult(success: true, savedOffline: true);
  } catch (error) {
    return AttendanceSaveResult(
      success: false,
      errorMessage: error is StateError ? error.message : '$error',
    );
  }
}
