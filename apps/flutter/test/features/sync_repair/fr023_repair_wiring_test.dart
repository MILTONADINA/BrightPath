// test/features/sync_repair/fr023_repair_wiring_test.dart
//
// FR-023 (BP-OFFLINE-REPAIR-001) wiring: an authorized local reset discloses
// the recovery point, needs a server-acknowledged advisory before deleting,
// deletes only the principal's own failed intents, and never counts, sends or
// purges another principal's data. Written, not run.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/features/sync_repair/data/sync_repair_api.dart';
import 'package:brightpath/features/sync_repair/data/sync_repair_reset.dart';
import 'package:brightpath/features/sync_repair/data/sync_repair_scope.dart';
import 'package:brightpath/features/sync_repair/sync_repair_policy.dart';

SyncOperation _op(
  String id, {
  String tenantId = 'tenant-1',
  String userId = 'user-a',
  SyncStatus status = SyncStatus.pending,
  int timestamp = 1000,
}) =>
    SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: 'grades',
      entityId: 'entity-$id',
      data: {'id': 'entity-$id'},
      tenantId: tenantId,
      organizationId: 'org-a',
      userId: userId,
      status: status,
      timestamp: timestamp,
    );

class _FakeRepairApi implements SyncRepairApi {
  _FakeRepairApi({this.acknowledged = true});

  final bool acknowledged;
  final sent = <SyncRepairIntent>[];

  @override
  Future<SyncRepairAdvisory?> acknowledge(SyncRepairIntent intent) async {
    sent.add(intent);
    if (!acknowledged) return null;
    return SyncRepairAdvisory(
      advisoryId: 'adv-1',
      intentId: intent.intentId,
      unsyncedCount: intent.unsyncedCount,
      disclosedRpo: intent.disclosedRpo,
      acknowledgedAt: '2026-11-12T00:00:00.000Z',
    );
  }
}

const _allow = SyncRepairPolicy(resetFailed: true);

SyncRepairDeviceState _device(List<SyncOperation> ops) => (
      operations: ops,
      tenantId: 'tenant-1',
      userId: 'user-a',
      schoolId: 'org-a',
    );

SyncRepairScope _scope(List<SyncOperation> ops) => buildSyncRepairScope(
      operations: ops,
      tenantId: 'tenant-1',
      userId: 'user-a',
      schoolId: 'org-a',
    );

void main() {
  final ops = [
    _op('own-failed', status: SyncStatus.failed, timestamp: 2000),
    _op('own-pending', timestamp: 1500),
    _op('foreign-user', userId: 'user-b', status: SyncStatus.failed),
    _op('foreign-tenant', tenantId: 'tenant-2'),
    _op('own-committed', status: SyncStatus.committed),
  ];

  group('FR-023 scope and disclosure', () {
    test('counts only own unsynced intents; foreign ones are locked', () {
      final scope = _scope(ops);
      expect(scope.unsyncedCount, 2);
      expect(scope.lockedForeignCount, 2);
      expect(
        scope.ownUnsynced.map((op) => op.id),
        isNot(contains('foreign-user')),
      );
    });

    test('recovery point is the oldest own unsynced intent', () {
      expect(
        _scope(ops).recoveryPoint,
        DateTime.fromMillisecondsSinceEpoch(1500),
      );
      expect(_scope(const []).recoveryPoint, isNull);
    });

    test('an incomplete session treats every intent as foreign', () {
      final scope = buildSyncRepairScope(
        operations: ops,
        tenantId: 'tenant-1',
        userId: null,
        schoolId: 'org-a',
      );
      expect(scope.unsyncedCount, 0);
      expect(scope.lockedForeignCount, 4);
    });

    test('disclosed RPO never claims recovery and fits the DTO', () {
      final text = disclosedRecoveryPoint(_scope(ops));
      expect(text, contains('recovery_point='));
      expect(text, contains('cannot be recovered'));
      expect(text.length, lessThanOrEqualTo(500));
    });
  });

  group('FR-023 authorized reset', () {
    test('denied by default: nothing is sent or deleted', () async {
      final api = _FakeRepairApi();
      var deletes = 0;
      final scope = _scope(ops);
      final result = await resetOwnFailedIntents(
        policy: SyncRepairPolicy.denyAll,
        scope: scope,
        intent: newUserResetIntent(scope),
        readDevice: () => _device(ops),
        api: api,
        discardOwnFailed: (_, __) async => ++deletes,
        tenantId: 'tenant-1',
        userId: 'user-a',
      );
      expect(result.outcome, SyncRepairResetOutcome.notPermitted);
      expect(api.sent, isEmpty);
      expect(deletes, 0);
    });

    test('without a server acknowledgement nothing is deleted', () async {
      var deletes = 0;
      final scope = _scope(ops);
      final result = await resetOwnFailedIntents(
        policy: _allow,
        scope: scope,
        intent: newUserResetIntent(scope),
        readDevice: () => _device(ops),
        api: _FakeRepairApi(acknowledged: false),
        discardOwnFailed: (_, __) async => ++deletes,
        tenantId: 'tenant-1',
        userId: 'user-a',
      );
      expect(result.outcome, SyncRepairResetOutcome.notAcknowledged);
      expect(deletes, 0);
    });

    test('acknowledged reset deletes only the signed-in principal scope',
        () async {
      final scope = _scope(ops);
      final api = _FakeRepairApi();
      String? deletedUser;
      String? deletedTenant;
      final result = await resetOwnFailedIntents(
        policy: _allow,
        scope: scope,
        intent: newUserResetIntent(scope),
        readDevice: () => _device(ops),
        api: api,
        discardOwnFailed: (userId, tenantId) async {
          deletedUser = userId;
          deletedTenant = tenantId;
          return 1;
        },
        tenantId: 'tenant-1',
        userId: 'user-a',
      );
      expect(result.outcome, SyncRepairResetOutcome.done);
      expect(deletedUser, 'user-a');
      expect(deletedTenant, 'tenant-1');
      expect(api.sent.single.unsyncedCount, 2);
      expect(api.sent.single.kind.wire, 'USER_RESET');
      expect(api.sent.single.toJson().keys, isNot(contains('tenant_id')));
    });

    test('a signed-out session cannot reset', () async {
      final scope = _scope(ops);
      final result = await resetOwnFailedIntents(
        policy: _allow,
        scope: scope,
        intent: newUserResetIntent(scope),
        readDevice: () => _device(ops),
        api: _FakeRepairApi(),
        discardOwnFailed: (_, __) async => fail('must not delete'),
        tenantId: 'tenant-1',
        userId: '',
      );
      expect(result.outcome, SyncRepairResetOutcome.notPermitted);
    });
  });
}
