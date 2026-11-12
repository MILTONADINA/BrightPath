import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_enqueue.dart';
import '../../../core/offline/sync_owner_capture.dart';
import '../data/attendance_configured_session.dart' show ConfiguredGet;
import 'attendance_marks.dart';
import 'attendance_models.dart';
import 'attendance_offline_save.dart';
import 'attendance_online_save.dart';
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
  final ConfiguredGet _apiGet;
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
        _apiGet = _apiGetFromRef(ref),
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
    ConfiguredGet? apiGet,
  })  : _apiPost = apiPostWithResponse ??
            ((path, body) async {
              await apiPost(path, body);
              return null;
            }),
        _apiGet = apiGet ?? ((path, query) async => null),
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

  static ConfiguredGet _apiGetFromRef(WidgetRef ref) {
    final api = ref.read(apiClientProvider);
    return (path, query) async =>
        (await api.get<dynamic>(path, queryParameters: query)).data;
  }

  /// Saves the register for [classId] on the day captured by the roster load
  /// as ONE configured-session commit (FR-006, FR-007, FR-017). The legacy
  /// per-status bulk path is refused by the backend and is no longer used.
  /// [baseUpdatedAt] is kept for call-site compatibility; the configured
  /// session's roster and policy versions are the version fence now.
  Future<AttendanceSaveResult> save({
    required String classId,
    required List<AttendanceStudent> students,
    required Map<String, Object> attendance,
    String? baseUpdatedAt,
    String? configuredSessionId,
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
    // Capture the author BEFORE any network call: on a shared device the
    // session can change while a slow request is in flight.
    final owner = captureSyncOwner(_tenantIdProvider, _userIdProvider);
    if (owner == null) {
      return const AttendanceSaveResult(
        success: false,
        errorMessage: syncOwnerUnavailableMessage,
      );
    }
    final marks = <String, String>{
      for (final student in students)
        if (attendanceMarkStatuses.contains(attendance[student.id]))
          student.id: attendance[student.id]! as String,
    };
    return saveConfiguredAttendance(
      get: _apiGet,
      post: _apiPost,
      isOnline: _isOnline,
      enqueue: _enqueueSync,
      owner: owner,
      classId: classId,
      date: _loadedCalendarDay,
      marks: marks,
      configuredSessionId: configuredSessionId,
    );
  }
}
