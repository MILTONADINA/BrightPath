import 'dart:async';

import 'package:drift/drift.dart' show TableUpdateQuery;
import 'package:uuid/uuid.dart';

import '../../../core/database/app_database.dart';
import '../../../core/offline/intent/intent_catalogue.dart';
import '../../../core/offline/intent/intent_partition.dart';
import '../../../core/offline/intent/intent_providers.dart';
import '../../../core/offline/intent/intent_record.dart';
import '../../../core/offline/intent/intent_save_outcome.dart';
import '../../../core/offline/intent/intent_store.dart';
import '../data/attendance_snapshot_cache.dart';
import 'attendance_intent_save.dart';

const attendanceIntentWaitingMessage =
    'Saved on this phone. It will be sent later.';
const attendanceIntentSavedMessage =
    'Saved. Open this class again while connected before changing it.';
const attendanceIntentNoRecordMessage =
    'This register cannot be corrected from this phone yet. Reconnect and '
    'open this class again.';
const attendanceIntentNoSchoolMessage =
    'Your school is not known on this phone yet, so nothing can be saved.';

/// Choices offered while the register is saved as intents. The school's policy
/// cannot be read without a connection, so only these two (PROVISIONAL).
const attendanceIntentStatuses = ['present', 'absent'];

/// One class and day of the register, saved through the typed intents
/// (feature 57, P4-35). The record id and the version the teacher saw come
/// from the same read as the marks on screen; the state line comes from the
/// newest intent kept for this class and day.
class AttendanceIntentRegister {
  AttendanceIntentRegister({
    required this.context,
    required this.store,
    required this.database,
    required this.classId,
    required this.onChanged,
  });

  final IntentSaveContext context;
  final IntentStore store;
  final AppDatabase database;
  final String classId;
  final void Function() onChanged;

  String _day = '';
  String? _serverRecordId;
  String _base = attendanceAbsentCreateFence;
  final String _newRecordId = const Uuid().v4();
  OperationIntent? latest;
  StreamSubscription<Object?>? _changes;

  /// Takes what the register load saw and reads the kept intent.
  Future<void> open({
    required String day,
    required String? recordId,
    required String? baseUpdatedAt,
  }) async {
    _day = day;
    _serverRecordId = recordId;
    _base = baseUpdatedAt ?? attendanceAbsentCreateFence;
    _changes ??= database
        .tableUpdates(TableUpdateQuery.onTable(database.offlineIntents))
        .listen((_) async {
      await refresh();
      onChanged();
    });
    await refresh();
  }

  Future<void> dispose() async => _changes?.cancel();

  Future<void> refresh() async {
    final partition = context.partition();
    latest = partition == null ? null : await _newest(partition);
  }

  Future<OperationIntent?> _newest(IntentPartition partition) async {
    final kept = (await store.load(partition)).intents;
    for (final intent in kept.reversed) {
      if (intent.operation == IntentOperationId.attendanceUpsert &&
          intent.payload['class_id'] == classId &&
          intent.payload['date'] == _day) {
        return intent;
      }
    }
    return null;
  }

  bool get _loadedRegister => _base != attendanceAbsentCreateFence;

  /// The newest intent is not yet settled by the server.
  bool get _waiting => switch (latest?.state) {
        null => false,
        final state => intentSaveVerdict(state) == IntentSaveVerdict.queued,
      };

  /// The loaded register is still the one the newest intent was made on.
  bool get _sameServerVersion =>
      (latest?.baseVersion ?? attendanceAbsentCreateFence) == _base;

  bool get _savedUnseen =>
      latest?.state == IntentState.committed && _sameServerVersion;

  /// True when no further save may be made from this screen.
  bool get locked =>
      context.partition() == null ||
      _waiting ||
      _savedUnseen ||
      (_loadedRegister && _serverRecordId == null);

  /// The kept marks to show over the loaded ones; empty once the server's
  /// register has moved on from them.
  Map<String, String> get keptMarks {
    final intent = latest;
    if (intent == null || !(_waiting || _sameServerVersion)) return const {};
    return {
      for (final entry in intent.payload['entries'] as List? ?? const [])
        (entry as Map)['student_id'] as String: entry['status'] as String,
    };
  }

  /// The line kept on screen, or null when there is nothing to say.
  String? get notice {
    if (context.partition() == null) return attendanceIntentNoSchoolMessage;
    final state = latest?.state;
    if (_waiting) return attendanceIntentWaitingMessage;
    if (state != null && state.needsAttention) {
      return intentAttentionMessage(state);
    }
    if (_savedUnseen) return attendanceIntentSavedMessage;
    if (_loadedRegister && _serverRecordId == null) {
      return attendanceIntentNoRecordMessage;
    }
    return null;
  }

  /// Keeps [marks] as one intent: a correction of the loaded register with the
  /// version the teacher saw, otherwise a new register.
  Future<AttendanceIntentResult> save(Map<String, String> marks) async {
    final partition = context.partition();
    if (partition == null) {
      return const AttendanceIntentResult(
        success: false,
        errorMessage: attendanceIntentNoSchoolMessage,
      );
    }
    // One content gives one digest, whatever order it was marked in.
    final ordered = {
      for (final id in marks.keys.toList()..sort()) id: marks[id]!,
    };
    final result = _loadedRegister
        ? await correctAttendanceIntent(
            intents: context,
            partition: partition,
            recordId: _serverRecordId!,
            classId: classId,
            date: _day,
            marks: ordered,
            baseVersion: _base,
          )
        : await markAttendanceIntent(
            intents: context,
            partition: partition,
            // The same register keeps its id across restarts.
            recordId: latest?.recordId ?? _newRecordId,
            classId: classId,
            date: _day,
            marks: ordered,
          );
    await refresh();
    return result;
  }
}
