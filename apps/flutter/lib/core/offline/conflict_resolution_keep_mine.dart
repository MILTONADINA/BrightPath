import 'dart:ui' show Locale;

import '../../l10n/app_localizations_generated/l10n/app_localizations_sync.dart';
import '../auth/sync_session_fence.dart';
import 'conflict_resolution.dart' show serverConflictIdField;
import 'conflict_resolution_register.dart';
import 'offline_record_schema.dart';
import 'sync_operation.dart';

export 'conflict_resolution.dart' show serverConflictIdField;
export 'conflict_resolution_codec.dart' show reviewAgainMessage;

/// What a row carried for the conflict it was held on.
const _markers = [
  '_base_updated_at',
  '_version',
  '_client_intent',
  serverConflictIdField,
];

/// Shown when no refusal has named the server's version of the record.
const serverVersionUnknownMessage =
    "The school's version of this record is not known, so your change cannot "
    'be sent over it. It is still kept on this device.';

/// A record saved with no school is never sent; it is copied or deleted from
/// its own heading. An unpublished fence is the mode before auth runs, which
/// only tests reach.
bool heldForNoSchool(SyncOperation op) =>
    op.organizationId.isEmpty && SyncSessionFence.hasKnownSessionScope;

/// Why "keep mine" cannot apply to [op]; null when it can be chosen.
String? keepMineRefusal(SyncOperation op) {
  if (heldForNoSchool(op)) {
    return lookupSyncLocalizations(const Locale('en')).syncUnmatchedExplanation;
  }
  if (needsRegisterCorrection(op)) return registerCorrectionMessage;
  return op.conflict.server == null ? serverVersionUnknownMessage : null;
}

/// The row to send after [resolvedBy] chose "keep mine", or null when it stays
/// in review ([keepMineRefusal], or no person is named).
///
/// Keep mine is always chosen against a named server version. That version is
/// sent as the base, so the server itself refuses the write if the record has
/// moved. A row with no known version, including one held before versions were
/// recorded, is never sent again.
///
/// Identity, owner, school and capture generation are unchanged (ADR-012 F7:
/// never re-bound); retry and back-off bookkeeping starts again.
SyncOperation? keptMine(
  SyncOperation op, {
  required String resolvedBy,
  required int at,
}) {
  final server = op.conflict.server;
  // A pure-append kind has nothing to keep over: it is only tried again.
  if (offlinePureAppendTables.contains(op.table) ||
      server == null ||
      resolvedBy.isEmpty ||
      keepMineRefusal(op) != null) {
    return null;
  }
  final authored = op.conflict.resolution?.authored ??
      {
        for (final key in _markers)
          if (op.data.containsKey(key)) key: op.data[key],
      };
  final data = Map<String, dynamic>.of(op.data)
    ..remove('_version')
    ..remove(serverConflictIdField)
    ..['_base_updated_at'] = server.updatedAt;
  if (op.table == 'grades') data['_client_intent'] = 'overwrite';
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
    conflict: ConflictState(
      server: server,
      resolution: ConflictResolution(
        resolvedBy: resolvedBy,
        resolvedAt: at,
        serverVersion: server.updatedAt,
        authored: authored,
      ),
    ),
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
    record: details['server_record'] ?? details['server_version'],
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
