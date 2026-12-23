import 'conflict_resolution_register.dart';
import 'sync_operation.dart';

export 'conflict_resolution_codec.dart' show reviewAgainMessage;

/// Version markers a row carries for the server's conflict check.
const _markers = ['_base_updated_at', '_version', '_client_intent'];

/// The row to send after [resolvedBy] chose "keep mine", or null when nothing
/// can be sent without risking a newer server row, so it stays in review.
///
/// With a server version on the row, the choice is recorded against exactly
/// that version and sent as the base, so the server itself refuses the write if
/// the record has moved. Without one there is nothing to choose against: the
/// row is sent in its non-overwriting form, and the server's refusal names the
/// version for the next choice.
///
/// Identity, owner, school and capture generation are unchanged (ADR-012 F7:
/// never re-bound); retry and back-off bookkeeping starts again. A register the
/// server would refuse on any base stays in review ([needsRegisterCorrection]).
SyncOperation? keptMine(
  SyncOperation op, {
  required String resolvedBy,
  required int at,
}) {
  if (needsRegisterCorrection(op)) return null;
  final data = Map<String, dynamic>.of(op.data);
  final server = op.conflict.server;
  final isGrade = op.table == 'grades';
  var state = ConflictState(resolution: op.conflict.resolution);
  if (server != null && resolvedBy.isNotEmpty) {
    state = ConflictState(
      server: server,
      resolution: ConflictResolution(
        resolvedBy: resolvedBy,
        resolvedAt: at,
        serverVersion: server.updatedAt,
        authored: op.conflict.resolution?.authored ??
            {
              for (final key in _markers)
                if (data.containsKey(key)) key: data[key],
            },
      ),
    );
    data['_base_updated_at'] = server.updatedAt;
    data.remove('_version');
    if (isGrade) data['_client_intent'] = 'overwrite';
  } else {
    final anchored = data['_base_updated_at'] != null;
    if (!anchored && op.type != SyncOperationType.create) return null;
    if (isGrade && anchored) data.remove('_client_intent');
    if (isGrade && !anchored) data['_client_intent'] = 'create';
  }
  return SyncOperation(
    id: op.id,
    type: op.type,
    table: op.table,
    entityId: op.entityId,
    data: data,
    tenantId: op.tenantId,
    userId: op.userId,
    organizationId: op.organizationId,
    captureGeneration: op.captureGeneration,
    conflict: state,
    timestamp: op.timestamp,
    enqueueSequence: op.enqueueSequence,
  );
}

/// Records on a row just held for review the version it was refused against.
/// Runs in the same durable mutation as the hold, so a register that needs the
/// correction step says so before anyone chooses.
void holdAgainst(List<SyncOperation> queue, String id, ServerVersion? server) {
  for (final op in queue) {
    if (op.id != id) continue;
    op.conflict = op.conflict.observed(server);
    if (needsRegisterCorrection(op)) op.lastError = registerCorrectionMessage;
  }
}

/// The version named by a 409 refusal body, under `error.details` or
/// `details`; null when the server named none.
ServerVersion? serverVersionOfRefusal(Object? body, SyncOperation op) {
  if (body is! Map) return null;
  final nested = body['error'];
  final details = nested is Map ? nested['details'] : body['details'];
  if (details is! Map) return null;
  return ServerVersion.of(
    details['server_updated_at'],
    record: details['server_record'],
    authored: op.data.keys,
  );
}

/// The version of a server row read before a replay, whether it comes bare or
/// under `data`; null when it names none.
ServerVersion? serverVersionOfRecord(Object? body, SyncOperation op) {
  var record = body;
  if (record is Map && record.containsKey('data')) record = record['data'];
  if (record is! Map) return null;
  return ServerVersion.of(
    record['updated_at'],
    record: record,
    authored: op.data.keys,
  );
}

/// An overwrite intent that no recorded choice covers is never sent.
bool overwritesWithoutChoice(SyncOperation op) =>
    op.data['_client_intent'] == 'overwrite' &&
    !op.conflict.authorises(op.data['_base_updated_at']);

/// True when the server row read before a replay is no longer the version the
/// person chose against.
bool movedSinceChoice(SyncOperation op, ServerVersion? server) {
  final chosen = op.conflict.resolution?.serverVersion;
  if (chosen == null || server == null) return false;
  return !DateTime.parse(server.updatedAt)
      .isAtSameMomentAs(DateTime.parse(chosen));
}
