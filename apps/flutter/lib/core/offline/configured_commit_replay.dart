import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';
import 'package:dio/dio.dart';

import '../../shared/utils/uuid_validation.dart';
import '../api/api_client.dart';
import 'intent/intent_canonical_json.dart';
import 'sync_create_preflight.dart' show CreateReplayConflict;
import 'sync_operation.dart';

/// Replay of one durable configured-session commit intent (feature 31,
/// NATIVE_APP_ARCHITECTURE §7) through the GENERATED attendance operations
/// only: `AttendanceConfiguredCommitController_commit` and the committed-effect
/// read `AttendanceCommitReadController_committed`.
///
/// The commit `201` publishes no receipt schema, so HTTP success never retires
/// the intent. Only the committed read naming this exact `intent_id` is
/// committed/already-committed evidence. Every replay reconciles first, so a
/// lost reply is never blindly resent (RECONCILE_BEFORE_RETRY).

/// The generated-contract surface the replay may use; nothing else.
abstract interface class ConfiguredCommitPort {
  Future<void> commit(String sessionId, CommitConfiguredSessionDto commit);

  /// The session's committed register; null ONLY for the canonical
  /// `ATTENDANCE_COMMIT_NOT_FOUND` answer. Every other failure is thrown.
  Future<CommittedSessionViewDto?> readCommitted(String sessionId);
}

/// The port over the app's authenticated generated client.
final class ApiConfiguredCommitPort implements ConfiguredCommitPort {
  const ApiConfiguredCommitPort(this._api);

  final ApiClient _api;

  @override
  Future<void> commit(String sessionId, CommitConfiguredSessionDto commit) =>
      _api.commitConfiguredSession(sessionId, commit);

  @override
  Future<CommittedSessionViewDto?> readCommitted(String sessionId) async {
    try {
      final body = (await _api.readCommittedSession(sessionId)).data;
      if (body == null) throw const ConfiguredCommitUnconfirmed();
      return body.data;
    } on DioException catch (error) {
      if (error.response?.statusCode == 404 &&
          _errorCode(error.response?.data) == commitNotFoundCode) {
        return null;
      }
      rethrow;
    }
  }
}

/// Canonical code for a session that has no committed register.
const commitNotFoundCode = 'ATTENDANCE_COMMIT_NOT_FOUND';

/// The stored record is not exactly the generated commit body. It is never
/// sent; the queue keeps it as a permanent failure for discard/copy.
class ConfiguredCommitRecordInvalid implements Exception {
  const ConfiguredCommitRecordInvalid(this.reason);
  final String reason;
  @override
  String toString() => 'Queued attendance commit is not valid: $reason';
}

/// The commit was sent but its effect could not be confirmed. The intent is
/// kept as indeterminate; it is never reported as saved or blindly resent.
class ConfiguredCommitUnconfirmed implements Exception {
  const ConfiguredCommitUnconfirmed();
  @override
  String toString() => 'Attendance commit not yet confirmed by the server';
}

const _bodyKeys = {
  'intent_id',
  'base_roster_version',
  'policy_version_id',
  'marks',
};

/// The generated commit DTO of a queued record, or
/// [ConfiguredCommitRecordInvalid]. The stored body must re-serialize to
/// itself through the generated serializer: no extra, missing or coerced field.
CommitConfiguredSessionDto configuredCommitDtoOf(SyncOperation op) {
  final sessionId = op.data['session_id'];
  if (sessionId is! String || !isUuid(sessionId) || sessionId != op.entityId) {
    throw const ConfiguredCommitRecordInvalid('session');
  }
  final body = Map<String, Object?>.of(op.data)..remove('session_id');
  if (body.keys.toSet().difference(_bodyKeys).isNotEmpty ||
      body['intent_id'] != op.id) {
    throw const ConfiguredCommitRecordInvalid('fields');
  }
  final CommitConfiguredSessionDto? dto;
  try {
    dto = standardSerializers.deserializeWith(
      CommitConfiguredSessionDto.serializer,
      body,
    );
  } on Object {
    throw const ConfiguredCommitRecordInvalid('generated contract');
  }
  if (dto == null || dto.marks.isEmpty) {
    throw const ConfiguredCommitRecordInvalid('generated contract');
  }
  final reserialized = standardSerializers.serializeWith(
    CommitConfiguredSessionDto.serializer,
    dto,
  );
  if (canonicalJson(reserialized) != canonicalJson(body)) {
    throw const ConfiguredCommitRecordInvalid('generated contract');
  }
  return dto;
}

/// Replays [op] and returns the server-issued `effect_id` of THIS intent's
/// commit. Throws [CreateReplayConflict] when another intent committed the
/// session (authored marks kept), [ConfiguredCommitUnconfirmed] when the effect
/// is unknown after sending, or the transport's [DioException] for the
/// queue's typed failure handling.
Future<String> replayConfiguredCommit(
  ConfiguredCommitPort port,
  SyncOperation op,
) async {
  final dto = configuredCommitDtoOf(op);
  final sessionId = op.entityId;
  final prior = await port.readCommitted(sessionId);
  if (prior != null) return _effectOf(prior, dto.intentId);
  await port.commit(sessionId, dto);
  final CommittedSessionViewDto? confirmed;
  try {
    confirmed = await port.readCommitted(sessionId);
  } on Object {
    throw const ConfiguredCommitUnconfirmed();
  }
  if (confirmed == null) throw const ConfiguredCommitUnconfirmed();
  return _effectOf(confirmed, dto.intentId);
}

String _effectOf(CommittedSessionViewDto view, String intentId) {
  if (view.intentId != intentId) throw configuredCommitConflict;
  return view.effectId;
}

/// The one conflict raised when another intent committed the session; the
/// authored marks stay in the intent for review.
const configuredCommitConflict = CreateReplayConflict(
  'This register was already saved by another save. Your marks are kept; '
  'review them against the saved register.',
);

String? _errorCode(Object? data) {
  if (data is! Map) return null;
  final envelope = data['error'];
  final code = envelope is Map ? envelope['code'] : data['code'];
  return code is String ? code : null;
}
