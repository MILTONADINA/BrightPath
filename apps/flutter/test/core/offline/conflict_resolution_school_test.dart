// [BP-OFFLINE-CONFLICT-001] FR-020: a record saved with no school is never
// sent. Neither keep mine nor try again releases it; it is copied or deleted
// from its own heading.

import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/conflict_resolution_keep_mine.dart'
    show keepMineRefusal;
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_conflict_ops.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart' show makeQueue;

SyncOperation _conflicted(String id, String table) => SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: table,
      entityId: id,
      data: {'id': id},
      tenantId: 'tenant-1',
      userId: 'teacher-1',
      status: SyncStatus.conflicted,
    );

void main() {
  test('a record with no school is released by neither action', () async {
    final queue = await makeQueue([
      _conflicted('grade-1', 'grades'),
      _conflicted('seen-1', 'security_round_observations'),
    ]);
    await queue.markConflicted(
      'grade-1',
      'changed on the server',
      server: const ServerVersion(updatedAt: '2026-07-31T08:00:00.000Z'),
    );
    final storage = FakeSecureStorage();
    await writeSyncSessionUserFence(storage, 'teacher-1');
    await writeSyncSessionTenantFence(storage, 'tenant-1');
    await writeSyncSessionOrganizationFence(storage, 'school-1');
    addTearDown(() => clearSyncSessionFence(storage));

    expect(
      await queue.requeueConflictById(
        'grade-1',
        userId: 'teacher-1',
        tenantId: 'tenant-1',
      ),
      isFalse,
    );
    expect(
      await queue.tryAgainById(
        'seen-1',
        userId: 'teacher-1',
        tenantId: 'tenant-1',
      ),
      isFalse,
    );
    expect(queue.conflictedCount, 2);
    expect(
      keepMineRefusal(queue.all.firstWhere((op) => op.id == 'grade-1')),
      contains('without a school'),
    );
  });
}
