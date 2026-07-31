import 'package:brightpath/core/offline/pending_read_model.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart';

SyncOperation _op(String id, String tenantId, String userId) => SyncOperation(
      id: 'op-$id',
      type: SyncOperationType.create,
      table: 'clinic_visits',
      entityId: id,
      tenantId: tenantId,
      userId: userId,
      data: {'id': id},
    );

void main() {
  test('optimistic reads never expose another user or tenant queue', () async {
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    await queue.enqueue(_op('mine', 'tenant-1', 'user-1'));
    await queue.enqueue(_op('other-user', 'tenant-1', 'user-2'));
    await queue.enqueue(_op('other-tenant', 'tenant-2', 'user-1'));

    final visible = ownedQueuedCreates(
      queue,
      table: 'clinic_visits',
      tenantId: 'tenant-1',
      userId: 'user-1',
    );

    expect(visible.map((op) => op.entityId), ['mine']);
  });
}
