// test/core/offline/sync_queue_extended_helpers.dart
//
// Shared helpers for sync_queue_extended split tests.

import 'package:brightpath/core/offline/sync_queue.dart';

SyncOperation makeOp({
  String id = 'op-1',
  SyncOperationType type = SyncOperationType.create,
  String table = 'attendance',
  String tenantId = 'tenant-1',
  String userId = '',
  String entityId = 'entity-1',
  Map<String, dynamic>? data,
  int retries = 0,
  SyncStatus status = SyncStatus.pending,
  ConflictStrategy conflictStrategy = ConflictStrategy.lastWriteWins,
  int? timestamp,
}) =>
    SyncOperation(
      id: id,
      type: type,
      table: table,
      entityId: entityId,
      data: data ?? {'key': 'value'},
      tenantId: tenantId,
      userId: userId,
      conflictStrategy: conflictStrategy,
      retries: retries,
      status: status,
      timestamp: timestamp,
    );
