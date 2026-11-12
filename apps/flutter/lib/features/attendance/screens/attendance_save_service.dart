import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_enqueue.dart';
import '../../../core/offline/sync_owner_capture.dart';
import '../../../core/offline/sync_queue.dart' show SyncOperation;
import '../../../core/offline/sync_retry_policy.dart';
import 'attendance_capture_custody.dart';
import 'attendance_marks.dart';
import 'attendance_models.dart';
import 'attendance_offline_save.dart';
import 'attendance_save_result.dart';
import 'attendance_save_guard.dart';

// showAttendanceSaveSnackBar lives in attendance_save_feedback.dart
// (file-size budget); re-exported so existing imports keep working.
export 'attendance_save_feedback.dart' show showAttendanceSaveSnackBar;
export 'attendance_save_result.dart';

/// Posts an arbitrary JSON body to a path on [ApiClient].
typedef ApiPost = Future<void> Function(String path, Map<String, dynamic> body);
typedef AttendancePostWithResponse = Future<Object?> Function(
  String path,
  Map<String, dynamic> body,
);

/// Returns true when the device currently has network connectivity.
typedef IsOnline = bool Function();

/// Returns the active tenant id, or null if none.
typedef TenantIdProvider = String? Function();

const _validAttendanceStatuses = {'present', 'absent', 'late', 'excused'};

String _normalizeAttendanceStatus(Object? value) {
  if (value is String && _validAttendanceStatuses.contains(value)) return value;
  return value == true ? 'present' : 'absent';
}

String _requireLoadedCalendarDay(String value) {
  final parsed = DateTime.tryParse(value);
  if (!RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(value) || parsed == null) {
    throw ArgumentError.value(value, 'loadedCalendarDay');
  }
  return value;
}

/// Handles saving attendance records to the API or offline sync queue.
///
/// All collaborators are injected as plain functions so the service can
/// be unit-tested without a Riverpod ProviderScope or platform channels.
/// The previous `WidgetRef`-direct version forced every test to pump a
/// widget tree just to verify save logic.
class AttendanceSaveService {
  final AttendancePostWithResponse _apiPost;
  final IsOnline _isOnline;
  final AttendanceEnqueue _enqueueSync;
  final TenantIdProvider _tenantIdProvider;
  final UserIdProvider _userIdProvider;
  final String _loadedCalendarDay;

  /// Default constructor wires the service from a [WidgetRef]. Production
  /// call sites use this; tests use [AttendanceSaveService.withDeps].
  AttendanceSaveService(
    WidgetRef ref, {
    required String loadedCalendarDay,
  })  : _apiPost = _apiPostFromRef(ref),
        _isOnline = (() => ref.read(isOnlineProvider)),
        _enqueueSync = ref.read(enqueueSyncProvider),
        _tenantIdProvider = (() => ref.read(authProvider).tenantId),
        _userIdProvider = (() => ref.read(authProvider).user?.id),
        _loadedCalendarDay = _requireLoadedCalendarDay(loadedCalendarDay);

  /// Test-only constructor with explicit dependencies.
  @visibleForTesting
  AttendanceSaveService.withDeps({
    required ApiPost apiPost,
    required IsOnline isOnline,
    required AttendanceEnqueue enqueueSync,
    required TenantIdProvider tenantIdProvider,
    required String loadedCalendarDay,
    UserIdProvider? userIdProvider,
    AttendancePostWithResponse? apiPostWithResponse,
  })  : _apiPost = apiPostWithResponse ??
            ((path, body) async {
              await apiPost(path, body);
              return null;
            }),
        _isOnline = isOnline,
        _enqueueSync = enqueueSync,
        _tenantIdProvider = tenantIdProvider,
        _userIdProvider = userIdProvider ?? (() => null),
        _loadedCalendarDay = _requireLoadedCalendarDay(loadedCalendarDay);

  static AttendancePostWithResponse _apiPostFromRef(WidgetRef ref) {
    final api = ref.read(apiClientProvider);
    return (path, body) async =>
        (await api.post<dynamic>(path, data: body)).data;
  }

  /// Saves attendance for [classId] on the day captured by the roster load.
  /// Online: bulk endpoint. Offline / on failure: enqueues ONE op matching
  /// SyncPushAttendanceDto. A pure offline create uses a stable (class,date)
  /// UUID; a partial online commit reuses the returned server id/version.
  /// [baseUpdatedAt] enables stale-write detection.
  Future<AttendanceSaveResult> save({
    required String classId,
    required List<AttendanceStudent> students,
    required Map<String, Object> attendance,
    String? baseUpdatedAt,
  }) async {
    final rosterError = attendanceSaveRosterError(students.length);
    if (rosterError != null) {
      return AttendanceSaveResult(success: false, errorMessage: rosterError);
    }
    // FR-008/FR-012: a learner without a deliberate mark is never filled in.
    final unmarkedError = attendanceUnmarkedError(students, attendance);
    if (unmarkedError != null) {
      return AttendanceSaveResult(success: false, errorMessage: unmarkedError);
    }
    // `attendance_records.date` is a calendar day. It was resolved when the
    // snapshot was read and must not be re-resolved during this write
    // (INV-TIME-003).
    final dateStr = _loadedCalendarDay;
    // Capture the author BEFORE the network attempt below. The offline
    // fallback runs after that await, and on a shared device the session can
    // have changed by then — stamping at enqueue time filed one teacher's
    // marks under whoever signed in next.
    final owner = captureSyncOwner(_tenantIdProvider, _userIdProvider);
    if (owner == null) {
      return const AttendanceSaveResult(
        success: false,
        errorMessage: syncOwnerUnavailableMessage,
      );
    }
    final studentStatuses = {
      for (final student in students)
        student.id: _normalizeAttendanceStatus(attendance[student.id]),
    };
    late final SyncOperation operation;
    try {
      operation = buildAttendanceOfflineOperation(
        classId: classId,
        date: dateStr,
        statuses: studentStatuses,
        baseUpdatedAt: baseUpdatedAt,
        owner: owner,
      );
    } on StateError catch (error) {
      return AttendanceSaveResult(success: false, errorMessage: error.message);
    }
    if (_isOnline()) {
      try {
        // One server transaction owns the full roster. Status-bucket requests
        // could interleave and commit a hybrid roster submitted by no teacher.
        await _apiPost('/sync/record/attendance_records', operation.data);
        return const AttendanceSaveResult(success: true);
      } on Object catch (error) {
        if (!(error is DioException &&
            SyncRetryPolicy.isConnectivityError(error))) {
          return AttendanceSaveResult(success: false, errorMessage: '$error');
        }
      }
    }
    final custodyError =
        attendanceCaptureCustodyError(AttendanceCaptureKind.classRegister);
    if (custodyError != null) {
      return AttendanceSaveResult(success: false, errorMessage: custodyError);
    }
    try {
      await _enqueueSync(operation);
      return const AttendanceSaveResult(success: true, savedOffline: true);
    } catch (qe) {
      return AttendanceSaveResult(
        success: false,
        errorMessage: qe is StateError ? qe.message : '$qe',
      );
    }
  }
}
