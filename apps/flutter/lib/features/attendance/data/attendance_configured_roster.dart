/// Configured attendance session roster (BP-ATTENDANCE-CAPTURE-001, FR-002).
///
/// The server issues the roster (every learner starts UNMARKED) with its
/// roster_version and policy_version_id. Requests go through the app's
/// authenticated NestJS transport; nothing here talks to Supabase.
library;

import 'package:dio/dio.dart';
import 'attendance_configured_session.dart' show unwrapConfiguredData;
import 'attendance_session_options.dart';

/// GET through the authenticated transport; returns the decoded body.
typedef ConfiguredGet = Future<Object?> Function(
  String path, {
  Map<String, dynamic>? query,
});

/// POST through the authenticated transport; returns the decoded body.
typedef ConfiguredPost = Future<Object?> Function(
  String path,
  Map<String, dynamic> body,
);

/// The server aggregate a commit must be fenced against.
final class ConfiguredAttendanceSession {
  final String id;
  final int rosterVersion;
  final String policyVersionId;
  final String status;

  const ConfiguredAttendanceSession({
    required this.id,
    required this.rosterVersion,
    required this.policyVersionId,
    required this.status,
  });

  factory ConfiguredAttendanceSession.fromJson(Map<dynamic, dynamic> json) {
    final version = json['roster_version'];
    return ConfiguredAttendanceSession(
      id: json['id'] as String,
      rosterVersion: version is int ? version : int.parse('$version'),
      policyVersionId: json['policy_version_id'] as String,
      status: json['status'] as String,
    );
  }
}

/// One server roster entry; status is the wire value (UNMARKED, PRESENT, ...).
final class ConfiguredRosterEntry {
  final String learnerId;
  final String status;

  const ConfiguredRosterEntry({required this.learnerId, required this.status});
}

/// The complete server roster plus the policy's enabled capture statuses.
final class ConfiguredAttendanceRoster {
  final ConfiguredAttendanceSession session;
  final List<ConfiguredRosterEntry> entries;

  /// Enabled statuses in the app's lowercase vocabulary (present, absent, excused).
  final List<String> enabledStatuses;

  const ConfiguredAttendanceRoster({
    required this.session,
    required this.entries,
    required this.enabledStatuses,
  });
}

/// A typed refusal while loading the roster; never a silent fallback.
final class ConfiguredRosterRefusal implements Exception {
  final String code;
  final String message;

  const ConfiguredRosterRefusal(this.code, this.message);

  @override
  String toString() => message;
}

const _wireToApp = {
  'PRESENT': 'present',
  'ABSENT': 'absent',
  'EXCUSED': 'excused',
};
const _maxRosterPages = 50;

/// The typed `error.code` of a NestJS refusal envelope, if any.
String? attendanceErrorCode(Object? error) {
  if (error is! DioException) return null;
  final data = error.response?.data;
  if (data is! Map) return null;
  final envelope = data['error'];
  final code = envelope is Map ? envelope['code'] : data['code'];
  return code is String ? code : null;
}

/// App-side value of a server roster status; UNMARKED and unknown stay unmarked.
String appStatusFromWire(String wire) => _wireToApp[wire] ?? 'unmarked';

/// Opens (or rejoins) the class's configured session for [sessionDate] and
/// reads its complete roster. Opening is idempotent by cohort, day and session.
Future<ConfiguredAttendanceRoster> loadConfiguredAttendanceRoster({
  required ConfiguredGet get,
  required ConfiguredPost post,
  required String classId,
  required String sessionDate,
  required String openIntentId,
  String? configuredSessionId,
}) async {
  final Object? policy;
  try {
    policy = await get('/attendance/policies/current');
  } on DioException catch (error) {
    if (attendanceErrorCode(error) == 'ATTENDANCE_POLICY_NOT_CONFIGURED') {
      throw const ConfiguredRosterRefusal(
        'ATTENDANCE_POLICY_NOT_CONFIGURED',
        'Your school has not published an attendance policy, so attendance '
            'cannot be saved yet.',
      );
    }
    rethrow;
  }
  final unwrapped = unwrapConfiguredData(policy);
  final config = unwrapped is Map ? unwrapped['configuration'] : null;
  final sessions = attendanceSessionOptions(policy);
  final statuses = config is Map ? config['statuses'] : null;
  final selected =
      configuredSessionId ?? (sessions.length == 1 ? sessions.single.id : null);
  if (selected == null || !sessions.any((s) => s.id == selected)) {
    throw const ConfiguredRosterRefusal(
      'ATTENDANCE_SESSION_CHOICE_REQUIRED',
      'Choose a currently configured attendance session before marking. '
          'If the policy changed, reopen the register and choose again.',
    );
  }
  final opened = await post('/attendance/configured-sessions', {
    'intent_id': openIntentId,
    'cohort_id': classId,
    'session_date': sessionDate,
    'configured_session_id': selected,
  });
  final session = ConfiguredAttendanceSession.fromJson(
    opened as Map<dynamic, dynamic>,
  );
  return ConfiguredAttendanceRoster(
    session: session,
    entries: await _readRoster(get, session.id),
    enabledStatuses: [
      for (final s in (statuses is List ? statuses : const []))
        if (_wireToApp[s] != null) _wireToApp[s]!,
    ],
  );
}

Future<List<ConfiguredRosterEntry>> _readRoster(
  ConfiguredGet get,
  String sessionId,
) async {
  final entries = <ConfiguredRosterEntry>[];
  String? after;
  for (var page = 0; page < _maxRosterPages; page++) {
    final body = await get(
      '/attendance/configured-sessions/$sessionId/roster',
      query: {'limit': 100, if (after != null) 'after': after},
    ) as Map<dynamic, dynamic>;
    for (final row in body['data'] as List) {
      final map = row as Map;
      entries.add(
        ConfiguredRosterEntry(
          learnerId: map['learner_id'] as String,
          status: map['status'] as String,
        ),
      );
    }
    final meta = body['meta'] as Map;
    final next = meta['nextCursor'];
    if (meta['hasMore'] != true || next is! String) return entries;
    after = next;
  }
  // Truncating would let a commit omit learners; refuse instead.
  throw const ConfiguredRosterRefusal(
    'ATTENDANCE_ROSTER_TOO_LARGE',
    'This roster is too large to load completely on this device.',
  );
}
