// FR-008 (BP-OFFLINE-INTENT-001): a patrol round is retained as ONE generated,
// allowlisted `security_rounds.upsert` intent. No generic SyncOperation table
// envelope is ever queued, and a refused payload never yields success or
// "saved offline".

import 'package:brightpath/core/offline/intent/intent_catalogue.dart';
import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_release_gate.dart';
import 'package:brightpath/features/security/screens/round_save_service.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../core/offline/intent/intent_test_support.dart';

const _roundId = '66666666-6666-4666-8666-666666666666';
final _at = DateTime.utc(2026, 11, 12, 9, 30);

IntentSaveContext _context(Harness h, {required bool online}) =>
    IntentSaveContext(
      partition: () => h.active,
      author: h.author,
      sendNow: h.dispatcher.sendNow,
      isOnline: () => online,
    );

RoundSaveService _service(Harness h, {bool online = false}) =>
    RoundSaveService.withDeps(
      intents: _context(h, online: online),
      newRoundId: () => _roundId,
    );

Future<RoundSaveResult> _save(
  RoundSaveService service, {
  String checkpoint = 'Main Gate',
  String? status = 'clear',
  String? notes = 'All quiet',
}) =>
    service.saveRound(
      checkpoint: checkpoint,
      status: status,
      notes: notes,
      now: () => _at,
    );

Future<int> _syncOperationCount(Harness h) async =>
    (await h.db.select(h.db.syncOperations).get()).length;

void main() {
  test('offline round writes one intent with the catalogue id', () async {
    final h = Harness();
    final result = await _save(_service(h));

    expect(result.success, isTrue);
    expect(result.savedOffline, isTrue);
    final intent = (await h.store.load(partitionA)).intents.single;
    expect(intent.operation, IntentOperationId.securityRoundUpsert);
    expect(intent.operation.wireId, 'security_rounds.upsert');
    expect(intent.recordId, _roundId);
    expect(intent.state, IntentState.queued);
    expect(intent.payload, {
      'checkpoint': 'Main Gate',
      'round_time': '2026-11-12T09:30:00.000Z',
      'status': 'clear',
      'notes': 'All quiet',
    });
    expect(
      IntentOperationId.securityRoundUpsert.payloadKeys
          .containsAll(intent.payload.keys),
      isTrue,
    );
    expect(h.transport.sentBatches, isEmpty);
    expect(await _syncOperationCount(h), 0);
  });

  test('the payload never carries id, tenant, officer or a base marker',
      () async {
    final h = Harness();
    await _save(_service(h));
    final payload = (await h.store.load(partitionA)).intents.single.payload;
    for (final key in [
      'id',
      'tenant_id',
      'school_id',
      'user_id',
      'officer_id',
      '_base_updated_at',
      'table',
    ]) {
      expect(payload.containsKey(key), isFalse, reason: key);
    }
  });

  test('online round is saved only after a server commit', () async {
    final h = Harness();
    final result = await _save(_service(h, online: true));

    expect(result.success, isTrue);
    expect(result.savedOffline, isFalse);
    final wire = h.transport.sentBatches.single.single;
    expect(wire['operation_id'], 'security_rounds.upsert');
    expect(wire['record_id'], _roundId);
    expect(await _syncOperationCount(h), 0);
  });

  test('a disabled release profile refuses before any saved UI', () async {
    final h = Harness(gate: const IntentReleaseGate.disabled());
    final result = await _save(_service(h, online: true));

    expect(result.success, isFalse);
    expect(result.savedOffline, isFalse);
    expect(result.errorMessage, contains('Nothing was saved'));
    expect(await h.rowCount(), 0);
    expect(h.transport.sentBatches, isEmpty);
    expect(await _syncOperationCount(h), 0);
  });

  test('a credential in the notes is refused and nothing is stored', () async {
    final h = Harness();
    final result = await _save(
      _service(h),
      notes: 'Bearer abcdefghijklmnop',
    );

    expect(result.success, isFalse);
    expect(result.savedOffline, isFalse);
    expect(await h.rowCount(), 0);
    expect(await _syncOperationCount(h), 0);
  });

  test('a server conflict needs attention and is never a success', () async {
    final h = Harness(
      transport: FakeTransport(
        onBatch: (intents) =>
            FakeTransport.replyAll(intents, IntentState.conflicted),
      ),
    );
    final result = await _save(_service(h, online: true));

    expect(result.success, isFalse);
    expect(result.savedOffline, isFalse);
    expect(result.errorMessage, contains('kept on this device'));
    expect(await h.rowCount(), 1);
  });

  test('an unknown session refuses before anything is stored', () async {
    final h = Harness()..active = null;
    final result = await _save(_service(h));

    expect(result.success, isFalse);
    expect(await h.rowCount(), 0);
  });

  test('a blank checkpoint is refused before authoring', () async {
    final h = Harness();
    final result = await _save(_service(h), checkpoint: '   ');

    expect(result.success, isFalse);
    expect(await h.rowCount(), 0);
  });
}
