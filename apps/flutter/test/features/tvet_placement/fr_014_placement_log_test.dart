// Target path: apps/flutter/test/features/tvet_placement/fr_014_placement_log_test.dart
// Feature 92 FR-014 (BP-BLUEPRINT-0623-001): bounded entries with stable
// identity, device/sequence provenance, digest; single allowlisted operation;
// deny-by-default flag, bounds and sync adapter. Written, NOT run.
import 'package:brightpath/features/tvet_placement/application/placement_log_service.dart';
import 'package:brightpath/features/tvet_placement/data/placement_log_memory_store.dart';
import 'package:brightpath/features/tvet_placement/data/placement_log_sync_port.dart';
import 'package:brightpath/features/tvet_placement/domain/placement_log_digest.dart';
import 'package:brightpath/features/tvet_placement/domain/placement_log_draft.dart';
import 'package:brightpath/features/tvet_placement/domain/placement_log_operation.dart';
import 'package:brightpath/features/tvet_placement/domain/placement_log_policy.dart';
import 'package:brightpath/features/tvet_placement/domain/placement_log_state.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:uuid/uuid.dart';

const _placement = '11111111-1111-4111-8111-111111111111';
const _owner = PlacementLogOwner(
  tenantId: 'tenant-a',
  organizationId: 'school-a',
  userId: 'learner-a',
);
const _testBounds = PlacementLogBounds(
  maxUnsyncedPerOwner: 2,
  maxActivitiesChars: 500,
  maxSkillsChars: 200,
  approvalRef: 'TEST-ONLY',
);
const _content = PlacementLogContent(
  entryDate: '2026-11-02',
  activities: 'Wired a distribution board under supervision.',
  skillsLearned: 'Cable sizing',
  weekNumber: 3,
);

PlacementLogService _service(
  InMemoryPlacementLogStore store, {
  bool enabled = true,
  PlacementLogBounds bounds = _testBounds,
  PlacementLogSyncPort sync = const DisabledPlacementLogSyncPort(),
}) =>
    PlacementLogService(
      store: store,
      sync: sync,
      bounds: bounds,
      newId: () => const Uuid().v4(),
      clock: () => DateTime.utc(2026, 11, 2, 10),
      enabled: enabled,
    );

void main() {
  group('FR-014 placement log authoring', () {
    test('journey flag is compile-time disabled and refuses saves', () async {
      expect(kTvetPlacementLogEnabled, isFalse);
      final store = InMemoryPlacementLogStore();
      final svc = _service(store, enabled: kTvetPlacementLogEnabled);
      await expectLater(
        svc.saveEntry(owner: _owner, placementId: _placement, content: _content),
        throwsA(isA<PlacementLogRefused>().having(
            (e) => e.code, 'code', PlacementLogRefusal.journeyDisabled,),),
      );
      expect(await store.countUnsynced(_owner), 0);
    });

    test('unapproved bounds refuse truthfully and store nothing', () async {
      final store = InMemoryPlacementLogStore();
      final svc = _service(store, bounds: PlacementLogBounds.unapproved);
      final call = svc.saveEntry(
          owner: _owner, placementId: _placement, content: _content,);
      await expectLater(
        call,
        throwsA(isA<PlacementLogRefused>()
            .having((e) => e.code, 'code', PlacementLogRefusal.boundsUnapproved)
            .having((e) => e.saved, 'saved', isFalse),),
      );
      expect(await store.countUnsynced(_owner), 0);
    });

    test('saved entries carry stable id, device id and increasing sequence',
        () async {
      final store = InMemoryPlacementLogStore();
      final svc = _service(store);
      final a = await svc.saveEntry(
          owner: _owner, placementId: _placement, content: _content,);
      final b = await svc.saveEntry(
          owner: _owner, placementId: _placement, content: _content,);
      expect(a.state, PlacementLogState.locallySaved);
      expect(a.deviceId, b.deviceId);
      expect(b.deviceSequence, a.deviceSequence + 1);
      expect(a.clientEntryId, isNot(b.clientEntryId));
      expect(a.operationId, isNot(b.operationId));
      expect(
        a.contentDigest,
        placementLogDigest(canonicalPlacementLogContent(
          clientEntryId: a.clientEntryId,
          placementId: _placement,
          deviceId: a.deviceId,
          deviceSequence: a.deviceSequence,
          content: a.content,
        ),),
      );
    });

    test('capacity bound gives a hard refusal at the limit', () async {
      final store = InMemoryPlacementLogStore();
      final svc = _service(store);
      for (var i = 0; i < 2; i++) {
        await svc.saveEntry(
            owner: _owner, placementId: _placement, content: _content,);
      }
      await expectLater(
        svc.saveEntry(owner: _owner, placementId: _placement, content: _content),
        throwsA(isA<PlacementLogRefused>().having(
            (e) => e.code, 'code', PlacementLogRefusal.capacityReached,),),
      );
      expect(await store.countUnsynced(_owner), 2);
    });

    test('missing owner or invalid content is refused', () async {
      final svc = _service(InMemoryPlacementLogStore());
      await expectLater(
        svc.saveEntry(owner: null, placementId: _placement, content: _content),
        throwsA(isA<PlacementLogRefused>()),
      );
      await expectLater(
        svc.saveEntry(
          owner: _owner,
          placementId: _placement,
          content: const PlacementLogContent(
              entryDate: '2026-02-31', activities: 'x',),
        ),
        throwsA(isA<PlacementLogRefused>().having(
            (e) => e.code, 'code', PlacementLogRefusal.contentInvalid,),),
      );
    });

    test('only one allowlisted operation exists and its body is fixed-key',
        () async {
      expect(PlacementLogOperationKind.values, hasLength(1));
      final store = InMemoryPlacementLogStore();
      final svc = _service(store);
      final saved = await svc.saveEntry(
          owner: _owner, placementId: _placement, content: _content,);
      expect(
        () => PlacementLogSubmitOperation.fromDraft(saved),
        throwsStateError,
        reason: 'a locally saved (not pending) entry cannot be sent',
      );
      await svc.markReadyToSend(_owner, saved);
      final pending =
          (await store.inState(_owner, PlacementLogState.pending)).single;
      final op = PlacementLogSubmitOperation.fromDraft(pending);
      expect(op.operationId, saved.operationId);
      expect(op.body().keys, isNot(contains('tenant_id')));
      expect(op.body().keys, containsAll(<String>[
        'client_entry_id', 'device_id', 'device_sequence', 'content_digest',
      ]),);
    });

    test('disabled sync adapter sends nothing and leaves entries pending',
        () async {
      final store = InMemoryPlacementLogStore();
      final svc = _service(store);
      final saved = await svc.saveEntry(
          owner: _owner, placementId: _placement, content: _content,);
      await svc.markReadyToSend(_owner, saved);
      expect(svc.canSend, isFalse);
      expect(await svc.sendPending(_owner), 0);
      final rows = await store.list(_owner, placementId: _placement);
      expect(rows.single.state, PlacementLogState.pending);
    });

    test('another owner never sees or transitions the entry', () async {
      final store = InMemoryPlacementLogStore();
      final svc = _service(store);
      final saved = await svc.saveEntry(
          owner: _owner, placementId: _placement, content: _content,);
      const other = PlacementLogOwner(
          tenantId: 'tenant-a', organizationId: 'school-b', userId: 'learner-a',);
      expect(await store.list(other, placementId: _placement), isEmpty);
      await expectLater(
        svc.markReadyToSend(other, saved),
        throwsA(isA<PlacementLogRefused>()
            .having((e) => e.code, 'code', PlacementLogRefusal.notOwner),),
      );
    });
  });
}
