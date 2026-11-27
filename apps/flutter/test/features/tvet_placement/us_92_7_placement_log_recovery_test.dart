// Target path: apps/flutter/test/features/tvet_placement/us_92_7_placement_log_recovery_test.dart
// Feature 92 US-92.7 (BP-BLUEPRINT-0623-AC-001): duplicate/out-of-order sync
// yields the same version or an explicit conflict; device loss and custody
// changes preserve permissible evidence or state the loss truthfully; nothing
// is shown as saved that is not. Written, NOT run.
import 'package:brightpath/features/tvet_placement/application/placement_log_custody.dart';
import 'package:brightpath/features/tvet_placement/application/placement_log_service.dart';
import 'package:brightpath/features/tvet_placement/data/placement_log_memory_store.dart';
import 'package:brightpath/features/tvet_placement/data/placement_log_store.dart';
import 'package:brightpath/features/tvet_placement/data/placement_log_sync_port.dart';
import 'package:brightpath/features/tvet_placement/domain/placement_log_draft.dart';
import 'package:brightpath/features/tvet_placement/domain/placement_log_operation.dart';
import 'package:brightpath/features/tvet_placement/domain/placement_log_policy.dart';
import 'package:brightpath/features/tvet_placement/domain/placement_log_state.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:uuid/uuid.dart';

const _placement = '22222222-2222-4222-8222-222222222222';
const _owner = PlacementLogOwner(
    tenantId: 't', organizationId: 'o', userId: 'learner',);
const _bounds = PlacementLogBounds(
  maxUnsyncedPerOwner: 10,
  maxActivitiesChars: 500,
  maxSkillsChars: 200,
  approvalRef: 'TEST-ONLY',
);
const _content =
    PlacementLogContent(entryDate: '2026-11-03', activities: 'Lathe work.');

/// Test double standing in for the future generated-operation adapter.
final class _ScriptedSync implements PlacementLogSyncPort {
  _ScriptedSync(this.answer);
  PlacementLogSubmitResult Function(PlacementLogSubmitOperation) answer;
  final List<String> seenOperationIds = [];

  @override
  bool get isAvailable => true;

  @override
  Future<PlacementLogSubmitResult> submit(PlacementLogSubmitOperation op) async {
    seenOperationIds.add(op.operationId);
    return answer(op);
  }
}

/// A store whose disk is full: every write of a new entry fails; all other
/// reads and writes behave as the in-memory store.
final class _FullDiskStore implements PlacementLogStore {
  final _inner = InMemoryPlacementLogStore();

  @override
  Future<void> insert(PlacementLogDraft draft) async =>
      throw StateError('disk full');

  @override
  Future<String> deviceId(String Function() newId) => _inner.deviceId(newId);

  @override
  Future<int> nextSequence(String deviceId) => _inner.nextSequence(deviceId);

  @override
  Future<bool> transition({
    required PlacementLogOwner owner,
    required String clientEntryId,
    required PlacementLogState expected,
    required PlacementLogDraft next,
  }) =>
      _inner.transition(
        owner: owner,
        clientEntryId: clientEntryId,
        expected: expected,
        next: next,
      );

  @override
  Future<List<PlacementLogDraft>> list(
    PlacementLogOwner owner, {
    required String placementId,
    int limit = 100,
  }) =>
      _inner.list(owner, placementId: placementId, limit: limit);

  @override
  Future<List<PlacementLogDraft>> inState(
    PlacementLogOwner owner,
    PlacementLogState state, {
    int limit = 100,
  }) =>
      _inner.inState(owner, state, limit: limit);

  @override
  Future<int> countUnsynced(PlacementLogOwner owner) =>
      _inner.countUnsynced(owner);

  @override
  Future<int> lockOwner(PlacementLogOwner owner) => _inner.lockOwner(owner);

  @override
  Future<int> unlockOwner(PlacementLogOwner owner) => _inner.unlockOwner(owner);

  @override
  Future<int> purgeOwner(PlacementLogOwner owner) => _inner.purgeOwner(owner);

  @override
  Future<int> purgeAll() => _inner.purgeAll();
}

PlacementLogService _svc(PlacementLogStore s, PlacementLogSyncPort p) =>
    PlacementLogService(
      store: s,
      sync: p,
      bounds: _bounds,
      newId: () => const Uuid().v4(),
      enabled: true,
    );

Future<PlacementLogDraft> _pending(PlacementLogService svc) async {
  final d = await svc.saveEntry(
      owner: _owner, placementId: _placement, content: _content,);
  await svc.markReadyToSend(_owner, d);
  return d;
}

Future<PlacementLogState> _stateOf(InMemoryPlacementLogStore s) async =>
    (await s.list(_owner, placementId: _placement)).single.state;

void main() {
  group('US-92.7 bounded offline evidence and recovery', () {
    test('committed answer records the server version; claim stays a claim',
        () async {
      final store = InMemoryPlacementLogStore();
      final sync = _ScriptedSync(
          (_) => const PlacementLogCommitted(serverEntryId: 'e1', version: 1),);
      final svc = _svc(store, sync);
      await _pending(svc);
      expect(await svc.sendPending(_owner), 1);
      final row = (await store.list(_owner, placementId: _placement)).single;
      expect(row.state, PlacementLogState.committed);
      expect(row.serverVersion, 1);
      expect(await store.countUnsynced(_owner), 0);
    });

    test('lost answer is indeterminate and the retry reuses the operation id',
        () async {
      final store = InMemoryPlacementLogStore();
      final sync = _ScriptedSync((_) => throw Exception('socket closed'));
      final svc = _svc(store, sync);
      final draft = await _pending(svc);
      await svc.sendPending(_owner);
      expect(await _stateOf(store), PlacementLogState.indeterminate);
      final row = (await store.list(_owner, placementId: _placement)).single;
      await requeueIndeterminate(store, _owner, row, DateTime.utc(2026));
      sync.answer =
          (_) => const PlacementLogCommitted(serverEntryId: 'e1', version: 1);
      await svc.sendPending(_owner);
      expect(sync.seenOperationIds, [draft.operationId, draft.operationId]);
      expect(await _stateOf(store), PlacementLogState.committed);
    });

    test('out-of-order or diverged sync becomes an explicit conflict', () async {
      final store = InMemoryPlacementLogStore();
      final svc = _svc(store,
          _ScriptedSync((_) => const PlacementLogConflict('WORKFLOW.VERSION.STALE')),);
      await _pending(svc);
      await svc.sendPending(_owner);
      final row = (await store.list(_owner, placementId: _placement)).single;
      expect(row.state, PlacementLogState.conflicted);
      expect(row.state.needsAttention, isTrue);
      expect(row.lastErrorCode, 'WORKFLOW.VERSION.STALE');
    });

    test('ended supervisor/site authority is a rejection, never committed',
        () async {
      final store = InMemoryPlacementLogStore();
      final svc = _svc(store, _ScriptedSync(
          (_) => const PlacementLogRejected('PLACEMENT.AUTHORITY.REVOKED'),),);
      await _pending(svc);
      await svc.sendPending(_owner);
      expect(await _stateOf(store), PlacementLogState.rejected);
    });

    test('storage failure is a truthful "not saved"', () async {
      final svc = _svc(_FullDiskStore(), const DisabledPlacementLogSyncPort());
      await expectLater(
        svc.saveEntry(owner: _owner, placementId: _placement, content: _content),
        throwsA(isA<PlacementLogRefused>()
            .having((e) => e.code, 'code', PlacementLogRefusal.storageFailed)
            .having((e) => e.saved, 'saved', isFalse),),
      );
    });

    test('involuntary sign-out locks, never destroys, unsynced work', () async {
      final store = InMemoryPlacementLogStore();
      await _pending(_svc(store, const DisabledPlacementLogSyncPort()));
      final custody = PlacementLogCustody(store);
      final out = await custody.apply(
          PlacementLogCustodyEvent.involuntarySignOut, owner: _owner,);
      expect(out.locked, 1);
      expect(out.unsyncedDestroyed, 0);
      expect(await _stateOf(store), PlacementLogState.locked);
      final back = await custody.apply(
          PlacementLogCustodyEvent.ownerReturned, owner: _owner,);
      expect(back.resumed, 1);
      expect(await _stateOf(store), PlacementLogState.pending);
    });

    test('explicit sign-out purges only after confirmation and counts loss',
        () async {
      final store = InMemoryPlacementLogStore();
      await _pending(_svc(store, const DisabledPlacementLogSyncPort()));
      final custody = PlacementLogCustody(store);
      expect(await custody.atRiskCount(_owner), 1);
      final unconfirmed = await custody.apply(
          PlacementLogCustodyEvent.explicitSignOutConfirmed, owner: _owner,);
      expect(unconfirmed.unsyncedDestroyed, 0);
      expect(await store.countUnsynced(_owner), 1);
      final confirmed = await custody.apply(
          PlacementLogCustodyEvent.explicitSignOutConfirmed,
          owner: _owner, userConfirmedLoss: true,);
      expect(confirmed.unsyncedDestroyed, 1);
      expect(placementLogLossMessage(1), contains('lost'));
    });

    test('device revocation destroys local rows and states the loss', () async {
      final store = InMemoryPlacementLogStore();
      final svc = _svc(store, _ScriptedSync(
          (_) => const PlacementLogCommitted(serverEntryId: 'e', version: 1),),);
      await _pending(svc);
      await svc.sendPending(_owner); // one committed (server holds it)
      await _pending(svc); // one only on this phone
      final out = await PlacementLogCustody(store)
          .apply(PlacementLogCustodyEvent.deviceRevoked);
      expect(out.unsyncedDestroyed, 1);
      expect(placementLogLossMessage(out.unsyncedDestroyed),
          isNot(contains('already reached')),);
      expect(placementLogLossMessage(0), contains('already reached'));
    });

    test('state table forbids promoting unknown or pending to committed', () {
      expect(PlacementLogState.fromWire('bogus'), PlacementLogState.indeterminate);
      expect(() => requireTransition(
              PlacementLogState.pending, PlacementLogState.committed,),
          throwsA(isA<PlacementLogTransitionError>()),);
      expect(() => requireTransition(
              PlacementLogState.sent, PlacementLogState.pending,),
          throwsA(isA<PlacementLogTransitionError>()),);
    });
  });
}
