/// Open or select one configured attendance session (FR-017,
/// BP-ATTENDANCE-SESSION-001) through the authenticated NestJS transport.
///
/// The session is identified by cohort, local calendar day and a
/// configured_session_id of the school's published policy. The open intent is
/// derived from those values, so a retry or an app restart reaches the same
/// aggregate; the server returns the existing one for a duplicate open and never
/// overwrites it. Without a published policy nothing is opened (no default).
library;

import 'package:uuid/uuid.dart';

import '../../../shared/utils/uuid_validation.dart';

/// GET a path with optional query parameters; returns the decoded body.
typedef ConfiguredGet = Future<Object?> Function(
  String path,
  Map<String, dynamic>? query,
);

/// POST a JSON body; returns the decoded body.
typedef ConfiguredPost = Future<Object?> Function(
  String path,
  Map<String, dynamic> body,
);

const _uuid = Uuid();

/// The configured session aggregate as the server stamped it.
class ConfiguredSessionRef {
  final String id;
  final String configuredSessionId;
  final String sessionDate;
  final int rosterVersion;
  final String policyVersionId;
  final String status;

  const ConfiguredSessionRef({
    required this.id,
    required this.configuredSessionId,
    required this.sessionDate,
    required this.rosterVersion,
    required this.policyVersionId,
    required this.status,
  });

  bool get isOpen => status == 'open';

  /// Parse the session view; null when the body is not a session aggregate.
  static ConfiguredSessionRef? fromBody(Object? body) {
    final map = unwrapConfiguredData(body);
    if (map is! Map) return null;
    final id = map['id']?.toString() ?? '';
    final policy = map['policy_version_id']?.toString() ?? '';
    final roster = map['roster_version'];
    if (!isUuid(id) || !isUuid(policy) || roster is! int) return null;
    return ConfiguredSessionRef(
      id: id,
      configuredSessionId: map['configured_session_id']?.toString() ?? '',
      sessionDate: map['session_date']?.toString() ?? '',
      rosterVersion: roster,
      policyVersionId: policy,
      status: map['status']?.toString() ?? '',
    );
  }
}

/// Strip the `{ success, data }` envelope when present.
Object? unwrapConfiguredData(Object? body) {
  if (body is Map && body.containsKey('data') && !body.containsKey('id')) {
    return body['data'];
  }
  return body;
}

/// The stable open intent for one cohort, day and configured session.
String configuredOpenIntent({
  required String cohortId,
  required String date,
  required String configuredSessionId,
}) =>
    _uuid.v5(
      Namespace.url.value,
      'attendance-open:$cohortId:$date:$configuredSessionId',
    );

/// The configured_session_id to open, or null when it cannot be chosen
/// safely: no published policy, an unknown requested id, or several sessions
/// with none requested (the teacher must choose; nothing is guessed).
Future<String?> resolveConfiguredSessionId(
  ConfiguredGet get, {
  String? requested,
}) async {
  final policy = unwrapConfiguredData(
    await get('/attendance/policies/current', null),
  );
  final configuration = policy is Map ? policy['configuration'] : null;
  final sessions = configuration is Map ? configuration['sessions'] : null;
  if (sessions is! List) return null;
  final ids = [
    for (final s in sessions)
      if (s is Map && s['id'] is String) s['id'] as String,
  ];
  if (requested != null) return ids.contains(requested) ? requested : null;
  return ids.length == 1 ? ids.single : null;
}

/// Open (or select) the one aggregate for this cohort, day and session.
Future<ConfiguredSessionRef> openConfiguredSession(
  ConfiguredPost post, {
  required String cohortId,
  required String date,
  required String configuredSessionId,
}) async {
  final body = await post('/attendance/configured-sessions', {
    'intent_id': configuredOpenIntent(
      cohortId: cohortId,
      date: date,
      configuredSessionId: configuredSessionId,
    ),
    'cohort_id': cohortId,
    'session_date': date,
    'configured_session_id': configuredSessionId,
  });
  final session = ConfiguredSessionRef.fromBody(body);
  if (session == null) {
    throw StateError('The attendance session could not be opened.');
  }
  return session;
}

/// Most roster pages read for one session (100 learners each).
const configuredRosterPageLimit = 50;

/// The complete server roster of one session. A truncated roster would let a
/// commit omit learners, so an over-large roster fails instead.
Future<Set<String>> loadConfiguredRoster(
  ConfiguredGet get,
  String sessionId,
) async {
  final learners = <String>{};
  String? after;
  for (var page = 0; page < configuredRosterPageLimit; page++) {
    final body = await get(
      '/attendance/configured-sessions/$sessionId/roster',
      {'limit': 100, if (after != null) 'after': after},
    );
    final map = body is Map && body['data'] is Map ? body['data'] : body;
    final rows = map is Map ? map['data'] : null;
    final meta = map is Map ? map['meta'] : null;
    if (rows is! List) throw StateError('The session roster is unreadable.');
    for (final row in rows) {
      final id = row is Map ? row['learner_id']?.toString() : null;
      if (id != null && isUuid(id)) learners.add(id);
    }
    final next = meta is Map ? meta['nextCursor']?.toString() : null;
    if (meta is! Map || meta['hasMore'] != true || next == null) {
      return learners;
    }
    after = next;
  }
  throw StateError('The session roster is too large to load safely.');
}
