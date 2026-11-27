import '../core/offline/typed_operation_record.dart';
import 'offline_envelope_contract.dart';
import 'revoked_entitlement_replay.dart' show ReplayFacts;
import 'typed_outbox_sender.dart';
import 'typed_outbox_store.dart';

/// Feature 39 FR-003: drains the typed outbox for the signed-in partition
/// through `POST /sync/operations`. Records of another principal, tenant or
/// school are never read. Without known replay facts nothing is sent (the
/// client never guesses an entitlement); records stay pending, not dropped.
class TypedOutboxDrain {
  TypedOutboxDrain({
    required TypedOutboxStore store,
    required TypedPost post,
    required OfflinePartition? Function() partition,
    required ReplayFacts? Function() facts,
  })  : _store = store,
        _post = post,
        _partition = partition,
        _facts = facts;

  final TypedOutboxStore _store;
  final TypedPost _post;
  final OfflinePartition? Function() _partition;
  final ReplayFacts? Function() _facts;
  bool _running = false;

  /// Returns how many records reached `done` in this pass.
  Future<int> drain() async {
    if (_running) return 0;
    final partition = _partition();
    final facts = _facts();
    if (partition == null || facts == null) return 0;
    _running = true;
    var done = 0;
    try {
      final open = await _store.open(
        principalId: partition.principalId,
        tenantId: partition.tenantId,
        schoolId: partition.schoolId,
      );
      for (final record in open) {
        if (record.schemaProfileVersion != partition.schemaProfileVersion) {
          // Authored under another profile version: never replayed under this
          // one; locked with its export recovery, never silently dropped.
          if (record.state != OutboxState.locked &&
              record.state != OutboxState.done) {
            await _store.save(record.transition(
              OutboxState.locked,
              error: 'Authored under profile ${record.schemaProfileVersion}; '
                  'not sent under ${partition.schemaProfileVersion}.',
            ),);
          }
          continue;
        }
        final next = await sendTypedRecord(
          record,
          facts,
          _post,
          persistSending: _store.save,
        );
        if (!identical(next, record)) await _store.save(next);
        if (next.state == OutboxState.done) done++;
        // Offline again: keep authoring order, try the rest next pass.
        if (next.state == OutboxState.pending && next.attempts > record.attempts) {
          break;
        }
      }
    } finally {
      _running = false;
    }
    return done;
  }
}
