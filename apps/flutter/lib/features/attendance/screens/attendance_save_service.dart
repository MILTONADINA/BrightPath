import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/offline/intent/intent_catalogue.dart';
import '../../../core/offline/intent/intent_providers.dart';
import '../../../core/offline/intent/intent_refusal.dart';
import '../../../core/offline/intent/intent_save_outcome.dart';
import '../../../core/offline/sync_owner_capture.dart'
    show syncOwnerUnavailableMessage;
import '../../../core/offline/sync_payloads.dart' show SyncPayloads;
import '../../../shared/utils/uuid_validation.dart';
import 'attendance_models.dart';
import 'attendance_save_result.dart';
import 'attendance_save_guard.dart';

// showAttendanceSaveSnackBar lives in attendance_save_feedback.dart
// (file-size budget); re-exported so existing imports keep working.
export 'attendance_save_feedback.dart' show showAttendanceSaveSnackBar;
export 'attendance_save_result.dart';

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

/// Saves a class/day roster as ONE typed `attendance_records.upsert` intent
/// (feature 57, FR-007/FR-008/FR-011).
///
/// The intent is retained atomically on this device first; only then is it
/// sent (when online) through the intent dispatcher by `intent_id` under its
/// bound idempotency key. Online and offline saves share the same path, so a
/// lost response can never re-author the roster, and a refusal (unsupported
/// payload, missing scope, disabled release profile, seal/storage failure)
/// is reported before any "saved" text. The generic `/sync/record/:table`
/// envelope is gone.
class AttendanceSaveService {
  final IntentSaveContext _intents;
  final String _loadedCalendarDay;

  /// Production wiring from a [WidgetRef]; tests use [withDeps].
  AttendanceSaveService(
    WidgetRef ref, {
    required String loadedCalendarDay,
  })  : _intents = ref.read(intentSaveContextProvider),
        _loadedCalendarDay = _requireLoadedCalendarDay(loadedCalendarDay);

  @visibleForTesting
  AttendanceSaveService.withDeps({
    required IntentSaveContext intents,
    required String loadedCalendarDay,
  })  : _intents = intents,
        _loadedCalendarDay = _requireLoadedCalendarDay(loadedCalendarDay);

  /// Saves attendance for [classId] on the day captured by the roster load.
  /// [baseUpdatedAt] is the server version the roster was loaded at; it
  /// travels as the record's `base_version` so a concurrent correction is a
  /// typed conflict, never an overwrite.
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
    // Sample the partition BEFORE any await: on a shared device the session
    // can change while a slow request is in flight (INV-TIME-003 for the day).
    final partition = _intents.partition();
    if (partition == null) {
      return const AttendanceSaveResult(
        success: false,
        errorMessage: syncOwnerUnavailableMessage,
      );
    }
    if (!isUuid(classId)) {
      return const AttendanceSaveResult(
        success: false,
        errorMessage:
            'Cannot save attendance — reload the class and try again.',
      );
    }
    final entries = [
      for (final student in students)
        if (isUuid(student.id))
          {
            'student_id': student.id,
            'status': _normalizeAttendanceStatus(attendance[student.id]),
          },
    ];
    if (entries.isEmpty) {
      return const AttendanceSaveResult(
        success: false,
        errorMessage:
            'No valid students to save — reload the class roster and retry.',
      );
    }
    final String intentId;
    try {
      final intent = await _intents.author.author(
        partition: partition,
        operationId: IntentOperationId.attendanceUpsert.wireId,
        recordId: SyncPayloads.stableAttendanceRecordId(
          classId: classId,
          date: _loadedCalendarDay,
        ),
        payload: {
          'class_id': classId,
          'date': _loadedCalendarDay,
          'status': SyncPayloads.attendanceStatusSubmitted,
          'entries': entries,
        },
        baseVersion: baseUpdatedAt,
      );
      intentId = intent.intentId;
    } on IntentRefusal catch (refusal) {
      return AttendanceSaveResult(
        success: false,
        errorMessage: refusal.userMessage,
      );
    }
    if (!_intents.isOnline()) {
      return const AttendanceSaveResult(success: true, savedOffline: true);
    }
    final states = await _intents.sendNow([intentId]);
    final state = states[intentId];
    return switch (intentSaveVerdict(state)) {
      IntentSaveVerdict.saved => const AttendanceSaveResult(success: true),
      IntentSaveVerdict.queued =>
        const AttendanceSaveResult(success: true, savedOffline: true),
      IntentSaveVerdict.attention => AttendanceSaveResult(
          success: false,
          errorMessage: intentAttentionMessage(state),
        ),
    };
  }
}
