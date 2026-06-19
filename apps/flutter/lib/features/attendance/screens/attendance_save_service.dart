import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_enqueue.dart';
import '../../../core/offline/sync_payloads.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_retry_policy.dart';
import 'attendance_models.dart';

/// Result of an attendance save operation.
class AttendanceSaveResult {
  final bool success;
  final bool savedOffline;
  final String? errorMessage;

  const AttendanceSaveResult({
    required this.success,
    this.savedOffline = false,
    this.errorMessage,
  });
}

/// Posts an arbitrary JSON body to a path on [ApiClient].
typedef ApiPost = Future<void> Function(String path, Map<String, dynamic> body);

/// Returns true when the device currently has network connectivity.
typedef IsOnline = bool Function();

/// Returns the active tenant id, or null if none.
typedef TenantIdProvider = String? Function();

/// Enqueues a single sync operation for later replay.
typedef EnqueueSync = Future<void> Function(SyncOperation operation);

/// Handles saving attendance records to the API or offline sync queue.
///
/// All collaborators are injected as plain functions so the service can
/// be unit-tested without a Riverpod ProviderScope or platform channels.
/// The previous `WidgetRef`-direct version forced every test to pump a
/// widget tree just to verify save logic.
class AttendanceSaveService {
  final ApiPost _apiPost;
  final IsOnline _isOnline;
  final EnqueueSync _enqueueSync;
  final TenantIdProvider _tenantIdProvider;

  /// Default constructor wires the service from a [WidgetRef]. Production
  /// call sites use this; tests use [AttendanceSaveService.withDeps].
  AttendanceSaveService(WidgetRef ref)
      : _apiPost = _apiPostFromRef(ref),
        _isOnline = (() => ref.read(isOnlineProvider)),
        _enqueueSync = ref.read(enqueueSyncProvider),
        _tenantIdProvider = (() => ref.read(authProvider).tenantId);

  /// Test-only constructor with explicit dependencies.
  @visibleForTesting
  AttendanceSaveService.withDeps({
    required ApiPost apiPost,
    required IsOnline isOnline,
    required EnqueueSync enqueueSync,
    required TenantIdProvider tenantIdProvider,
  })  : _apiPost = apiPost,
        _isOnline = isOnline,
        _enqueueSync = enqueueSync,
        _tenantIdProvider = tenantIdProvider;

  static ApiPost _apiPostFromRef(WidgetRef ref) {
    final api = ref.read(apiClientProvider);
    return (path, body) async => api.post<dynamic>(path, data: body);
  }

  /// Saves attendance for [classId] today. Online: bulk endpoint. Offline / on
  /// failure: enqueues ONE op (matching SyncPushAttendanceDto) under a stable
  /// (class,date) UUID so replay is idempotent. [baseUpdatedAt] (when the load
  /// surfaced the record's server updated_at) enables 409 stale-write detection.
  Future<AttendanceSaveResult> save({
    required String classId,
    required List<AttendanceStudent> students,
    required Map<String, bool> attendance,
    String? baseUpdatedAt,
  }) async {
    final dateStr = DateTime.now().toIso8601String().split('T')[0];
    final presentIds = students
        .where((s) => attendance[s.id] == true)
        .map((s) => s.id)
        .toList();
    final absentIds = students
        .where((s) => attendance[s.id] != true)
        .map((s) => s.id)
        .toList();

    final presentPayload = {
      'classId': classId,
      'date': dateStr,
      'studentIds': presentIds,
      'status': 'present',
    };
    final absentPayload = {
      'classId': classId,
      'date': dateStr,
      'studentIds': absentIds,
      'status': 'absent',
    };

    if (_isOnline()) {
      try {
        if (presentIds.isNotEmpty) {
          await _apiPost('/attendance/records/bulk', presentPayload);
        }
        if (absentIds.isNotEmpty) {
          await _apiPost('/attendance/records/bulk', absentPayload);
        }
        return const AttendanceSaveResult(success: true);
      } catch (e) {
        // R9-22: ONLY a connectivity drop falls to the offline queue. A server
        // response (400 reject / 409 stale-write) means the write was REJECTED —
        // queueing it makes a poison op that 400s forever and loses the marks.
        if (!(e is DioException && SyncRetryPolicy.isConnectivityError(e))) {
          return AttendanceSaveResult(success: false, errorMessage: '$e');
        }
      }
    }
    try {
      await _queueOffline(classId, dateStr, presentIds, absentIds, baseUpdatedAt);
      return const AttendanceSaveResult(success: true, savedOffline: true);
    } catch (qe) {
      // Queue-full StateError carries the actionable guidance — surface it.
      return AttendanceSaveResult(
        success: false,
        errorMessage: qe is StateError ? qe.message : '$qe',
      );
    }
  }

  Future<void> _queueOffline(
    String classId,
    String date,
    List<String> presentIds,
    List<String> absentIds,
    String? baseUpdatedAt,
  ) async {
    final tenantId = _tenantIdProvider() ?? '';
    // One op per (class, date) carrying every student's present/absent mark in
    // `entries`. The server upserts the parent record AND attendance_entries.
    final studentStatuses = <String, String>{
      for (final id in presentIds) id: 'present',
      for (final id in absentIds) id: 'absent',
    };
    final op = SyncPayloads.attendanceOp(
      classId: classId,
      date: date,
      studentStatuses: studentStatuses,
      tenantId: tenantId,
      // F-023: when the roster load fetched the existing record's server
      // updated_at, send it so the server can detect a stale-write 409. Null on
      // a first offline create (no base version to compare against).
      baseUpdatedAt: baseUpdatedAt,
    );
    await _enqueueSync(op);
  }
}

/// Shows the appropriate [SnackBar] after an attendance save operation.
void showAttendanceSaveSnackBar(
  BuildContext context, {
  required AttendanceSaveResult result,
  required int presentCount,
  required int absentCount,
}) {
  if (!context.mounted) return;

  if (result.success && !result.savedOffline) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          'Attendance saved — $presentCount present, $absentCount absent',
        ),
        action: SnackBarAction(label: 'Undo', onPressed: () {}),
        duration: const Duration(seconds: 5),
      ),
    );
  } else if (result.success && result.savedOffline) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: const Text('Saved offline — will sync when connected'),
        backgroundColor: Colors.orange.shade700,
      ),
    );
  } else {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('Failed to save attendance: ${result.errorMessage}'),
      ),
    );
  }
}
