import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_mutations.dart';
import 'package:flutter_test/flutter_test.dart';

import 'sync_queue_extended_helpers.dart';

void main() {
  test('enqueueBatch leaves the source queue unchanged when one item overflows',
      () {
    final queue = [makeOp(id: 'existing', entityId: 'existing')];
    final batch = [
      makeOp(id: 'first', entityId: 'first'),
      makeOp(id: 'overflow', entityId: 'overflow'),
    ];

    expect(
      () => SyncQueueMutations.enqueueBatch(
        queue,
        batch,
        maxQueueSize: 2,
        maxRetries: SyncQueueManager.maxRetries,
      ),
      throwsA(isA<StateError>()),
    );
    expect(queue.map((op) => op.id), ['existing']);
  });
}
