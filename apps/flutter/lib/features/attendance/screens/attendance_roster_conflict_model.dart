/// Typed roster conflict and custody states for a replayed attendance intent
/// (FR-008, BP-ATTENDANCE-COMMIT-001, BP-BLUEPRINT-0473-R04-AC-001,
/// BP-BLUEPRINT-0524-R02-AC-001).
///
/// A replay after a roster change is a CONFLICT, never a silent merge: the local
/// intent is kept exactly as marked, learners the device never saw stay
/// UNMARKED, and learners no longer on the roster are listed, not dropped.
library;

import 'attendance_marks.dart';

/// The server's typed refusal for a stale roster (backend ErrorCode).
const attendanceRosterConflictCode = 'ATTENDANCE_ROSTER_CONFLICT';

/// What the register screen must show for a queued intent.
enum AttendanceIntentState {
  /// The roster changed; the intent is preserved as a conflict for review.
  conflict,

  /// The intent belongs to another principal or tenant; nothing is shown.
  locked,

  /// Local storage is full or a schema/key migration was interrupted; the
  /// intent is retained but cannot be replayed until it is repaired.
  repair,

  /// The device copy is gone; only server-acknowledged commits exist.
  lost,
}

/// One preserved intent against the current server roster.
class AttendanceRosterConflict {
  final String intentId;
  final String classId;
  final String date;

  /// The marks exactly as the teacher made them. Never rewritten.
  final Map<String, String> intentMarks;

  /// Learners on the current server roster, when the server sent it.
  final Set<String>? serverRoster;

  const AttendanceRosterConflict({
    required this.intentId,
    required this.classId,
    required this.date,
    required this.intentMarks,
    this.serverRoster,
  });

  /// Learners now on the roster that the intent never marked: UNMARKED.
  Set<String> get unmarkedLearners => serverRoster == null
      ? const {}
      : serverRoster!.difference(intentMarks.keys.toSet());

  /// Marked learners the current roster no longer holds. Listed, not dropped.
  Set<String> get removedLearners => serverRoster == null
      ? const {}
      : intentMarks.keys.toSet().difference(serverRoster!);

  /// A resolution may be committed only when every current learner carries a
  /// deliberate mark; a missing learner is never defaulted (FR-008).
  bool canCommitAgainst(Map<String, String> reviewedMarks) {
    final roster = serverRoster;
    if (roster == null || roster.isEmpty) return false;
    return roster.every(
      (id) => attendanceMarkStatuses.contains(reviewedMarks[id]),
    );
  }

  /// Parse a typed roster conflict from a server error body. Returns null for
  /// any other error so it is never mistaken for a roster conflict.
  static AttendanceRosterConflict? fromServerError(
    Object? body, {
    required String intentId,
    required String classId,
    required String date,
    required Map<String, String> intentMarks,
  }) {
    final envelope = _envelope(body);
    if (envelope == null || envelope['code'] != attendanceRosterConflictCode) {
      return null;
    }
    final details = envelope['details'];
    Set<String>? roster;
    if (details is Map && details['roster_learner_ids'] is List) {
      roster = {
        for (final id in details['roster_learner_ids'] as List)
          if (id is String) id,
      };
    }
    return AttendanceRosterConflict(
      intentId: intentId,
      classId: classId,
      date: date,
      intentMarks: Map.unmodifiable(intentMarks),
      serverRoster: roster,
    );
  }

  static Map<Object?, Object?>? _envelope(Object? body) {
    if (body is! Map) return null;
    if (body['code'] is String) return body;
    final error = body['error'];
    return error is Map && error['code'] is String ? error : null;
  }
}

/// Signals about one queued intent on this device.
class AttendanceIntentSignals {
  final bool ownerMatchesSession;
  final bool storageWritable;
  final bool migrationComplete;
  final bool intentPresent;
  final bool rosterConflict;

  const AttendanceIntentSignals({
    required this.ownerMatchesSession,
    required this.storageWritable,
    required this.migrationComplete,
    required this.intentPresent,
    required this.rosterConflict,
  });
}

/// The explicit state for an intent, or null when it can replay normally.
/// Ownership is checked first so another principal's data is never shown.
AttendanceIntentState? attendanceIntentState(AttendanceIntentSignals s) {
  if (!s.ownerMatchesSession) return AttendanceIntentState.locked;
  if (!s.intentPresent) return AttendanceIntentState.lost;
  if (!s.storageWritable || !s.migrationComplete) {
    return AttendanceIntentState.repair;
  }
  if (s.rosterConflict) return AttendanceIntentState.conflict;
  return null;
}
