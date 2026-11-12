import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/messaging/data/message_custody_recovery.dart';

// Spec: features/feature-57-api-sync.md FR-009 (BP-OFFLINE-INTENT-001).
// After a custody change and restart the app must show the retained allowed
// intent or an explicit lock/purge recovery; foreign intents are never shown,
// sent or purged silently.

SyncOperation _messageOp(
  String id, {
  required String tenantId,
  required String userId,
  SyncOperationType type = SyncOperationType.create,
}) =>
    SyncOperation(
      id: 'message_$id',
      type: type,
      table: 'messages',
      entityId: id,
      tenantId: tenantId,
      userId: userId,
      data: {
        'conversationId': 'conv-1',
        'content': 'hello $id',
        'clientMessageId': id,
        'contentType': 'text',
      },
    );

void main() {
  group('FR-009 message custody recovery', () {
    test('FR-009: retains same-owner intents after restart', () {
      final ops = [
        _messageOp('m1', tenantId: 'tenant-1', userId: 'user-1'),
        _messageOp('m2', tenantId: 'tenant-1', userId: 'user-1'),
      ];
      final out = messageCustodyRecovery(
        operations: ops,
        tenantId: 'tenant-1',
        userId: 'user-1',
      );
      expect(out.retainedIntents, 2);
      expect(out.lockedForeignIntents, 0);
      expect(out.requiresRecovery, isFalse);
    });

    test(
        'FR-009: after a custody change the previous principal intent is locked, not retained',
        () {
      // Same device queue, restarted under a different user of the same tenant.
      final ops = [
        _messageOp('old-user-intent', tenantId: 'tenant-1', userId: 'user-1'),
      ];
      final out = messageCustodyRecovery(
        operations: ops,
        tenantId: 'tenant-1',
        userId: 'user-2',
      );
      expect(out.retainedIntents, 0);
      expect(out.lockedForeignIntents, 1);
      expect(out.requiresRecovery, isTrue);
    });

    test('FR-009: a tenant switch locks intents from the prior tenant', () {
      final ops = [
        _messageOp('m1', tenantId: 'tenant-1', userId: 'user-1'),
        _messageOp('m2', tenantId: 'tenant-2', userId: 'user-1'),
      ];
      final out = messageCustodyRecovery(
        operations: ops,
        tenantId: 'tenant-2',
        userId: 'user-1',
      );
      expect(out.retainedIntents, 1);
      expect(out.lockedForeignIntents, 1);
    });

    test('FR-009: unauthenticated session fails closed and locks every intent',
        () {
      final ops = [
        _messageOp('m1', tenantId: 'tenant-1', userId: 'user-1'),
      ];
      final out = messageCustodyRecovery(
        operations: ops,
        tenantId: '',
        userId: '',
      );
      expect(out.retainedIntents, 0);
      expect(out.lockedForeignIntents, 1);
    });

    test('FR-009: non-message and non-create operations are not counted', () {
      final ops = [
        _messageOp('m1', tenantId: 'tenant-1', userId: 'user-1'),
        _messageOp(
          'm2',
          tenantId: 'tenant-1',
          userId: 'user-1',
          type: SyncOperationType.update,
        ),
        SyncOperation(
          id: 'att-1',
          type: SyncOperationType.create,
          table: 'attendance',
          entityId: 'att-1',
          tenantId: 'tenant-1',
          userId: 'user-2',
          data: const {},
        ),
      ];
      final out = messageCustodyRecovery(
        operations: ops,
        tenantId: 'tenant-1',
        userId: 'user-1',
      );
      expect(out.retainedIntents, 1);
      expect(out.lockedForeignIntents, 0);
    });

    test('FR-009: empty queue reports no custody state', () {
      final out = messageCustodyRecovery(
        operations: const [],
        tenantId: 'tenant-1',
        userId: 'user-1',
      );
      expect(out.requiresRecovery, isFalse);
      expect(out.retainedIntents, 0);
    });
  });
}
