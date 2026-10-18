// test/core/offline/sync_ordering_test.dart
//
// Unit tests for blockedByEarlierMessage (sync_ordering.dart).
//
// REGRESSION under test: the guard used to have NO status filter, so a
// PERMANENTLY-FAILED earlier message (retry-exhausted `failed`, or
// `conflicted`) froze every later message in the same conversation as
// silently pending, forever. Only a still-deliverable predecessor
// (`pending` or `syncing`) may block.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_ordering.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

SyncOperation msg(
  String id, {
  required int timestamp,
  String conversationId = 'conv-1',
  SyncStatus status = SyncStatus.pending,
  String table = 'messages',
  int? enqueueSequence,
}) {
  return SyncOperation(
    id: id,
    type: SyncOperationType.create,
    table: table,
    entityId: 'client-$id',
    data: {'conversationId': conversationId, 'content': 'hello $id'},
    tenantId: 'tenant-1',
    status: status,
    timestamp: timestamp,
    enqueueSequence: enqueueSequence,
  );
}

void main() {
  group('blockedByEarlierMessage — deliverable predecessors DO block', () {
    test('earlier PENDING message in same conversation blocks', () {
      final earlier = msg('a', timestamp: 1000);
      final later = msg('b', timestamp: 2000);
      expect(blockedByEarlierMessage(later, [earlier, later]), isTrue);
    });

    test('earlier SYNCING (in-flight) message blocks', () {
      final earlier = msg('a', timestamp: 1000, status: SyncStatus.syncing);
      final later = msg('b', timestamp: 2000);
      expect(blockedByEarlierMessage(later, [earlier, later]), isTrue);
    });

    test('same-ms tie is broken deterministically by id', () {
      final a = msg('a', timestamp: 1000);
      final b = msg('b', timestamp: 1000);
      expect(blockedByEarlierMessage(b, [a, b]), isTrue); // 'a' < 'b'
      expect(blockedByEarlierMessage(a, [a, b]), isFalse);
    });

    test('durable enqueue sequence survives a backwards clock correction', () {
      final earlier = msg('a', timestamp: 2000, enqueueSequence: 41);
      final later = msg('b', timestamp: 1000, enqueueSequence: 42);

      expect(blockedByEarlierMessage(later, [earlier, later]), isTrue);
      expect(blockedByEarlierMessage(earlier, [earlier, later]), isFalse);
    });
  });

  group('blockedByEarlierMessage — terminal predecessors do NOT block', () {
    test(
        'a permanently-FAILED earlier message must not freeze the '
        'conversation (regression: no status filter)', () {
      final dead = msg('a', timestamp: 1000, status: SyncStatus.failed);
      final later = msg('b', timestamp: 2000);
      expect(
        blockedByEarlierMessage(later, [dead, later]),
        isFalse,
        reason: 'a failed predecessor will never send again — blocking on it '
            'leaves every later message silently pending forever',
      );
    });

    test('a CONFLICTED earlier message does not block either', () {
      final dead = msg('a', timestamp: 1000, status: SyncStatus.conflicted);
      final later = msg('b', timestamp: 2000);
      expect(blockedByEarlierMessage(later, [dead, later]), isFalse);
    });

    test(
        'failed predecessor + a still-pending middle message: only the '
        'pending one blocks', () {
      final dead = msg('a', timestamp: 1000, status: SyncStatus.failed);
      final middle = msg('b', timestamp: 1500);
      final later = msg('c', timestamp: 2000);
      // 'c' is blocked by pending 'b', not by dead 'a'.
      expect(blockedByEarlierMessage(later, [dead, middle, later]), isTrue);
      // 'b' itself is NOT blocked by the dead 'a'.
      expect(blockedByEarlierMessage(middle, [dead, middle, later]), isFalse);
    });
  });

  group('blockedByEarlierMessage — scoping', () {
    test('a message in a DIFFERENT conversation never blocks', () {
      final other = msg('a', timestamp: 1000, conversationId: 'conv-9');
      final later = msg('b', timestamp: 2000);
      expect(blockedByEarlierMessage(later, [other, later]), isFalse);
    });

    test('non-message ops are never blocked', () {
      final earlier = msg('a', timestamp: 1000);
      final attendance = msg('b', timestamp: 2000, table: 'attendance');
      expect(
        blockedByEarlierMessage(attendance, [earlier, attendance]),
        isFalse,
      );
    });

    test('an earlier non-message op does not block a message', () {
      final other = msg('a', timestamp: 1000, table: 'attendance');
      final later = msg('b', timestamp: 2000);
      expect(blockedByEarlierMessage(later, [other, later]), isFalse);
    });
  });

  group('ordered same-entity successor intent', () {
    SyncOperation grade(
      String id,
      int sequence, {
      SyncStatus status = SyncStatus.pending,
    }) =>
        SyncOperation(
          id: id,
          type: SyncOperationType.create,
          table: 'grades',
          entityId: 'assessment:student',
          data: const {'_client_intent': 'create'},
          tenantId: 'tenant-1',
          userId: 'teacher-1',
          status: status,
          enqueueSequence: sequence,
        );

    test('a later grade waits behind an indeterminate predecessor', () {
      final first = grade('first', 1, status: SyncStatus.indeterminate);
      final later = grade('later', 2);

      expect(blockedByEarlierEntityIntent(later, [first, later]), isTrue);
    });

    test('a later grade remains explicit behind failed ambiguous create', () {
      final first = grade('first', 1, status: SyncStatus.failed);
      final later = grade('later', 2);

      expect(blockedByEarlierEntityIntent(later, [first, later]), isTrue);
    });
  });
}
