import 'conflict_resolution.dart' show serverConflictIdField;
import 'conflict_resolution_keep_mine.dart' show heldForNoSchool;
import 'offline_record_schema.dart';
import 'sync_operation.dart';

/// "Try again" for a refused row of a pure-append kind
/// ([offlinePureAppendTables]). It is not "keep mine": nothing is chosen
/// against a server version, because the server can create such a record but
/// never replaces one. The list is closed and keyed by the queue table, so no
/// caller and no row content can add a kind.
///
/// Server evidence per listed kind:
/// * `security_round_observations`: POST
///   /security-ops/rounds/:roundId/observations
///   (security-round-observations.controller.ts:91). For a known observation id
///   the service returns the stored row
///   (security-round-observations.service.ts:58-59, :152-166); its only write
///   is a create (:68), and a lost race reconciles (:97-101).

/// Shown for a tried-again row whose outcome the server could not confirm.
const retryUnconfirmedMessage =
    'It could not be confirmed that this was saved. It is kept on this device '
    'and will not be sent again by itself.';

/// A row carrying any of these was written to overwrite, not to append.
const _overwriteMarkers = [
  '_base_updated_at',
  '_version',
  '_client_intent',
  '_tombstone_token',
];

bool mayTryAgain(SyncOperation op) =>
    offlinePureAppendTables.contains(op.table) &&
    op.type == SyncOperationType.create &&
    !heldForNoSchool(op) &&
    !_overwriteMarkers.any(op.data.containsKey);

/// The same row, ready to be sent again: the same id (which is the request's
/// idempotency key) and the same content, with fresh retry bookkeeping.
SyncOperation triedAgain(SyncOperation op) => SyncOperation(
      id: op.id,
      type: op.type,
      table: op.table,
      entityId: op.entityId,
      data: Map<String, dynamic>.of(op.data)..remove(serverConflictIdField),
      tenantId: op.tenantId,
      userId: op.userId,
      organizationId: op.organizationId,
      captureGeneration: op.captureGeneration,
      timestamp: op.timestamp,
      enqueueSequence: op.enqueueSequence,
    );
