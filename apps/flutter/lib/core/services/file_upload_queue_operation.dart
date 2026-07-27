import 'package:uuid/uuid.dart';

import '../offline/sync_queue.dart';

/// Builds one durable queued upload with collision-safe operation identity.
class FileUploadQueueOperation {
  static const _uuid = Uuid();

  const FileUploadQueueOperation._();

  static SyncOperation build({
    required String filePath,
    required String tenantId,
    required String userId,
    String? context,
    Map<String, dynamic>? reconcile,
  }) {
    final operationId = 'upload_${_uuid.v4()}';
    return SyncOperation(
      // Millisecond ids collide when two widgets enqueue concurrently; queue
      // completion removes by id and would delete BOTH uploads. UUIDs do not.
      id: operationId,
      type: SyncOperationType.create,
      table: 'file_uploads',
      // The same local photo can intentionally be attached to two messages.
      // Using filePath as the dedup target coalesced them and dropped one send.
      entityId: operationId,
      tenantId: tenantId,
      userId: userId,
      data: {
        'filePath': filePath,
        if (context != null) 'context': context,
        if (reconcile != null) ...reconcile,
      },
    );
  }
}
