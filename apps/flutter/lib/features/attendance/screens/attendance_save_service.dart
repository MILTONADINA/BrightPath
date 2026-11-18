import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_retry_policy.dart';
import '../data/attendance_configured_commit.dart';
import '../data/attendance_configured_roster.dart';
import 'attendance_online_save.dart';
import 'attendance_save_result.dart';

// showAttendanceSaveSnackBar lives in attendance_save_feedback.dart
// (file-size budget); re-exported so existing imports keep working.
export 'attendance_save_feedback.dart' show showAttendanceSaveSnackBar;
export 'attendance_save_result.dart';

/// Returns true when the device currently has network connectivity.
typedef IsOnline = bool Function();

/// Offline saves are refused: the offline queue replays the legacy
/// /sync/record/attendance_records body, which carries no server roster or
/// policy version, so it cannot deliver one complete roster intent to the
/// configured commit endpoint (FR-002, BP-BLUEPRINT-0524).
const attendanceOfflineSaveRefusedMessage =
    'Attendance was not saved: you are offline. Your marks are kept on this '
    'screen; reconnect and save again.';

const attendanceRosterNotLoadedMessage =
    'The attendance roster is not loaded from the server. Reconnect and reload '
    'this class before saving.';

const attendanceRosterConflictMessage =
    'The roster changed on the server since you opened it. Your marks are '
    'kept; reload the roster, review, and save again.';

const attendanceConnectionLostMessage =
    'Attendance was not confirmed: the connection dropped. Your marks are kept; '
    'save again to retry the same save.';

/// Saves one complete configured-session roster (BP-ATTENDANCE-CAPTURE-001).
///
/// Collaborators are injected as plain functions so the service can be
/// unit-tested without a Riverpod ProviderScope or platform channels.
class AttendanceSaveService {
  final ConfiguredPost _post;
  final IsOnline _isOnline;

  AttendanceSaveService(WidgetRef ref)
      : _post = configuredPostFrom(ref.read(apiClientProvider)),
        _isOnline = (() => ref.read(isOnlineProvider));

  /// Test-only constructor with explicit dependencies.
  @visibleForTesting
  AttendanceSaveService.withDeps({
    required ConfiguredPost post,
    required IsOnline isOnline,
  })  : _post = post,
        _isOnline = isOnline;

  /// Commits [attendance] against [roster] with [intentId]. The caller keeps
  /// the intent id until the commit is confirmed, so a retry after a lost
  /// response replays to the same commit.
  Future<AttendanceSaveResult> save({
    required ConfiguredAttendanceRoster? roster,
    required Map<String, String> attendance,
    required String intentId,
  }) async {
    if (roster == null) {
      return const AttendanceSaveResult(
        success: false,
        errorMessage: attendanceRosterNotLoadedMessage,
      );
    }
    if (!_isOnline()) {
      return const AttendanceSaveResult(
        success: false,
        errorMessage: attendanceOfflineSaveRefusedMessage,
      );
    }
    try {
      final outcome = await commitAttendanceOnline(
        post: _post,
        roster: roster,
        attendance: attendance,
        intentId: intentId,
      );
      return switch (outcome) {
        AttendanceCommitted() => const AttendanceSaveResult(success: true),
        AttendanceRosterConflict(:final intent) => AttendanceSaveResult(
            success: false,
            errorMessage: attendanceRosterConflictMessage,
            rosterConflict: intent,
          ),
        AttendanceCommitRefused(:final message) =>
          AttendanceSaveResult(success: false, errorMessage: message),
      };
    } on StateError catch (error) {
      return AttendanceSaveResult(success: false, errorMessage: error.message);
    } on DioException catch (error) {
      if (SyncRetryPolicy.isConnectivityError(error)) {
        return const AttendanceSaveResult(
          success: false,
          errorMessage: attendanceConnectionLostMessage,
        );
      }
      return AttendanceSaveResult(success: false, errorMessage: '$error');
    }
  }
}
