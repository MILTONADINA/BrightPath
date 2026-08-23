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
      ),
      throwsA(isA<StateError>()),
    );
    expect(queue.map((op) => op.id), ['existing']);
  });

  test('capacity never silently evicts unrelated recoverable terminal work',
      () {
    final queue = [
      makeOp(
        id: 'needs-review',
        entityId: 'grade-a',
        status: SyncStatus.conflicted,
      ),
      makeOp(id: 'pending', entityId: 'grade-b'),
    ];

    expect(
      () => SyncQueueMutations.enqueue(
        queue,
        makeOp(id: 'overflow', entityId: 'grade-c'),
        maxQueueSize: 2,
      ),
      throwsA(isA<StateError>()),
    );
    expect(queue, hasLength(2));
    expect(queue.map((op) => op.id), contains('needs-review'));
    expect(queue.map((op) => op.id), isNot(contains('overflow')));
  });

  test('a newer edit may supersede its own terminal predecessor at capacity',
      () {
    final queue = [
      makeOp(
        id: 'old-conflict',
        entityId: 'same-grade',
        status: SyncStatus.conflicted,
      ),
      makeOp(id: 'other-pending', entityId: 'other-grade'),
    ];

    SyncQueueMutations.enqueue(
      queue,
      makeOp(
        id: 'new-edit',
        entityId: 'same-grade',
        data: {'mark': 81},
      ),
      maxQueueSize: 2,
    );

    expect(queue, hasLength(2));
    expect(
        queue.map((op) => op.id), containsAll(['other-pending', 'new-edit']),);
    expect(queue.map((op) => op.id), isNot(contains('old-conflict')));
  });
}
