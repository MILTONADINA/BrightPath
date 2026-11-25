// Native proofs for feature 57 FR-013 and FR-014.
//
// FR-013 (BP-OFFLINE-SEND-001): an intent captured before a role, profile or
// roster change receives a typed changed-authority or conflict outcome before
// any effect; with the interface online but the authenticated backend
// unreachable the intent stays pending and the UI says unavailable.
//
// FR-014 (BP-OFFLINE-SEND-001): authoring a log under an admitted queue, key
// and schema limit and killing before/after local commit and server
// acknowledgement leaves exactly one visible allowed intent (or a refusal
// before "saved"); duplicate or out-of-order sync returns the same version or
// an explicit conflict, never duplicate work evidence; a lost device before
// sync is answered by the measured unsynced-data RPO.
//
// Real code under test: core/offline/intent/* (author, dispatcher, transport,
// outcome application), core/offline/sync_status_derivation.dart (the status
// the UI shows) and core/offline/sync_next_action.dart (the RPO statement).
// Only the HTTP boundary (the IntentTransport seam) and the clock are faked.

import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_transport.dart';
import 'package:brightpath/core/offline/intent/intent_wire_results.dart';
import 'package:brightpath/core/offline/sync_next_action.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/core/offline/sync_state.dart';
import 'package:brightpath/core/offline/sync_status_derivation.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/intent/intent_test_support.dart';

const _req = 'BP-OFFLINE-SEND-001';

Future<IntentState> stateOf(Harness h, String id) async =>
    (await h.store.states(partitionA, [id]))[id]!;

void main() {
  test(
    '$_req FR-013 NOT_PROVEN (before-any-effect is server-side; unavailable status not tied to an online-but-unreachable scenario): an intent captured before an authority change receives a '
    'typed changed-authority outcome before any effect, and an unreachable '
    'backend leaves it pending with an unavailable status',
    () async {
      // The intent records the authorization tuple it was captured under and
      // the server's changed-authority answer is a typed state, never a
      // success and never a silent drop.
      final transport = FakeTransport(
        onBatch: (intents) => IntentBatchDelivered([
          for (final i in intents)
            IntentItemOutcome(
              i.intentId,
              IntentState.changedAuthority,
              'SYNC.AUTHORITY.CHANGED',
            ),
        ]),
      );
      final h = Harness(transport: transport);
      final intent = await h.author.author(
        partition: partitionA,
        operationId: 'attendance_records.upsert',
        recordId: recordA,
        payload: attendancePayload(),
        capturedAuthority: const CapturedAuthority(
          schoolId: 'school-1',
          roles: ['teacher'],
          profileVersion: 1,
          rosterVersion: 'roster-1',
        ),
      );
      final stored = (await h.store.load(partitionA)).intents.single;
      expect(stored.capturedAuthority, isNotNull);
      expect(stored.capturedAuthority!.roles, ['teacher']);
      expect(stored.capturedAuthority!.rosterVersion, 'roster-1');

      await h.dispatcher.drain();
      expect(await stateOf(h, intent.intentId), IntentState.changedAuthority);
      expect(transport.sentBatches, hasLength(1));
      // The captured tuple travelled with the intent; the client never
      // decides authority, it only records what it captured.
      final wire = transport.sentBatches.single.single;
      expect(wire['captured_authority'], isNotNull);
      final captured = wire['captured_authority']! as Map<String, Object?>;
      expect(captured['roles'], ['teacher']);
      expect(captured['roster_version'], 'roster-1');
      // The work is preserved for a person, never deleted.
      expect(await h.rowCount(), 1);

      // With the authenticated backend unreachable the intent stays pending:
      // it is never reported as committed and never discarded.
      final offlineTransport = FakeTransport(
        onBatch: (_) => const IntentBatchNotDelivered(),
      );
      final oh = Harness(transport: offlineTransport);
      final offlineIntent = await oh.attendance();
      await oh.dispatcher.drain();
      final pending = (await oh.store.load(partitionA)).intents.single;
      expect(pending.state, IntentState.queued);
      expect(pending.state, isNot(IntentState.committed));
      expect(pending.intentId, offlineIntent.intentId);
      expect(await oh.rowCount(), 1);

      // The status the UI derives from that state is "unreachable", never
      // "all changes synced".
      final status = deriveSyncDisplayStatus(
        state: const SyncState(pendingCount: 1),
        serverReachable: false,
      );
      expect(status, SyncDisplayStatus.unreachable);
      expect(allChangesSynced(status), isFalse);
      expect(syncDisplayStatusLabel(status), 'Unreachable');
    },
  );

  test(
    '$_req FR-014 NOT_PROVEN (queue/key/schema limits, kill after acknowledgement, duplicate-sync conflict and measured RPO unproven): one authored log leaves exactly one visible allowed '
    'intent, a duplicate sync returns the same version or an explicit '
    'conflict, and a lost device is answered by the unsynced-data RPO',
    () async {
      // Authoring under the admitted catalogue leaves exactly one visible
      // intent, and a duplicate gesture collapses onto it.
      final h = Harness();
      final intent = await h.attendance();
      final again = await h.attendance();
      expect(again.intentId, intent.intentId);
      expect(await h.rowCount(), 1);

      // A kill before the local commit leaves nothing half-written: the
      // retained row is either fully there or absent.
      final file = tempDbFile();
      final before = Harness(db: fileDb(file));
      final kept = await before.attendance();
      await before.db.close();
      final after = Harness(db: fileDb(file));
      expect((await after.store.load(partitionA)).intents, hasLength(1));
      expect(
        (await after.store.load(partitionA)).intents.single.intentId,
        kept.intentId,
      );
      // A duplicate gesture after the restart still collapses onto it.
      await after.attendance();
      expect(await after.rowCount(), 1);
      await after.db.close();

      // A duplicate sync of the same intent is answered for the SAME intent:
      // the same bound key, semantic digest and sequence travel again, the
      // server-issued set is unchanged and no second intent (no duplicate
      // work evidence) appears.
      final duplicateTransport = FakeTransport(
        onBatch: (intents) =>
            FakeTransport.replyAll(intents, IntentState.pending),
      );
      final dh = Harness(transport: duplicateTransport);
      final duplicated = await dh.attendance();
      await dh.dispatcher.drain();
      expect(duplicateTransport.sentBatches, hasLength(1));
      final firstWire = duplicateTransport.sentBatches.single.single;
      dh.now += 3600000;
      await dh.dispatcher.drain();
      expect(duplicateTransport.sentBatches, hasLength(2));
      final secondWire = duplicateTransport.sentBatches.last.single;
      expect(secondWire['intent_id'], duplicated.intentId);
      expect(secondWire['idempotency_key'], firstWire['idempotency_key']);
      expect(secondWire['semantic_digest'], firstWire['semantic_digest']);
      expect(secondWire['sequence'], firstWire['sequence']);
      expect(secondWire['record_id'], firstWire['record_id']);
      expect(await dh.rowCount(), 1);
      expect(
        (await dh.store.load(partitionA)).intents.single.intentId,
        duplicated.intentId,
      );

      // A duplicate sync that the server finally commits resolves the SAME
      // intent to the committed state; it does not create a second one.
      duplicateTransport.onBatch = FakeTransport.committedReply;
      dh.now += 3600000;
      await dh.dispatcher.drain();
      expect(await stateOf(dh, duplicated.intentId), IntentState.committed);
      expect(await dh.rowCount(), 1);

      // An out-of-order sync is never applied out of order: while the earlier
      // edit of the same record is unresolved, the later edit is not sent,
      // and the earlier edit's conflict is explicit. No duplicate work
      // evidence is created.
      final conflictTransport = FakeTransport(
        onBatch: (intents) =>
            FakeTransport.replyAll(intents, IntentState.conflicted),
      );
      final ch = Harness(transport: conflictTransport);
      final first = await ch.attendance(status: 'present');
      final second = await ch.attendance(status: 'absent');
      await ch.dispatcher.drain();
      expect(await stateOf(ch, first.intentId), IntentState.conflicted);
      expect(
        await stateOf(ch, second.intentId),
        IntentState.queued,
        reason: 'a later edit of the same record waits for the earlier one',
      );
      expect(conflictTransport.sentBatches, hasLength(1));
      expect(
        conflictTransport.sentBatches.single.map((w) => w['intent_id']),
        [first.intentId],
      );
      expect(await ch.rowCount(), 2);
      expect(
        (await ch.store.load(partitionA)).intents.map((i) => i.intentId),
        [first.intentId, second.intentId],
        reason: 'no duplicate work evidence is created',
      );

      // A device lost before the sync is answered by the unsynced-data RPO:
      // the statement names the loss and never claims recovery.
      expect(kUnsyncedDataRpoStatement, contains('cannot be recovered'));
      expect(kUnsyncedDataRpoStatement, contains('this device'));
      expect(
        kUnsyncedDataRpoStatement.toLowerCase(),
        isNot(contains('can be recovered')),
      );
      // The typed next action for unresolved work keeps the work and never
      // deletes it.
      expect(
        typedNextAction(
          SyncOperation(
            id: 'op-1',
            type: SyncOperationType.create,
            table: 'attendance_records',
            entityId: 'record-1',
            data: const <String, dynamic>{},
            tenantId: 'tenant-1',
            status: SyncStatus.indeterminate,
          ),
        ),
        SyncNextAction.reconcileIndeterminate,
      );
    },
  );
}
