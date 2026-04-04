import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_service.dart';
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

/// Handles saving attendance records to the API or offline sync queue.
///
/// Extracted from the marking body widget to keep business logic separate
/// from widget tree construction.
class AttendanceSaveService {
  final WidgetRef _ref;

  AttendanceSaveService(this._ref);

  /// Saves attendance for [classId] on today's date.
  ///
  /// Sends present and absent student IDs to the bulk endpoint. Falls back
  /// to the offline sync queue when the device is offline or the API call
  /// fails.
  Future<AttendanceSaveResult> save({
    required String classId,
    required List<AttendanceStudent> students,
    required Map<String, bool> attendance,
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

    try {
      final api = _ref.read(apiClientProvider);
      final isOnline = _ref.read(isOnlineProvider);

      if (isOnline) {
        if (presentIds.isNotEmpty) {
          await api.post<dynamic>(
            '/attendance/records/bulk',
            data: presentPayload,
          );
        }
        if (absentIds.isNotEmpty) {
          await api.post<dynamic>(
            '/attendance/records/bulk',
            data: absentPayload,
          );
        }
        return const AttendanceSaveResult(success: true);
      } else {
        await _queueBoth(presentPayload, absentPayload, presentIds, absentIds);
        return const AttendanceSaveResult(success: true, savedOffline: true);
      }
    } catch (e) {
      // Online save failed -- fall through to offline queue.
      try {
        await _queueBoth(presentPayload, absentPayload, presentIds, absentIds);
        return const AttendanceSaveResult(success: true, savedOffline: true);
      } catch (_) {
        return AttendanceSaveResult(
          success: false,
          errorMessage: e.toString(),
        );
      }
    }
  }

  Future<void> _queueBoth(
    Map<String, dynamic> presentPayload,
    Map<String, dynamic> absentPayload,
    List<String> presentIds,
    List<String> absentIds,
  ) async {
    if (presentIds.isNotEmpty) await _queueOffline(presentPayload);
    if (absentIds.isNotEmpty) await _queueOffline(absentPayload);
  }

  Future<void> _queueOffline(Map<String, dynamic> payload) async {
    final syncQueue = _ref.read(syncQueueProvider);
    final tenantId = _ref.read(authProvider).tenantId ?? '';
    await syncQueue.enqueue(SyncOperation(
      id: const Uuid().v4(),
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: payload['sessionId'] as String? ?? const Uuid().v4(),
      data: payload,
      tenantId: tenantId,
    ),);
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
