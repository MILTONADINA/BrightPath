import '../api/api_client.dart';
import 'sync_operation.dart';

/// Generic `/sync/record/<table>` dispatch for queued operations that have no
/// typed replay. The backend's ALLOWED_SYNC_TABLES allowlist is authoritative;
/// typed families (file uploads, messages, security round observations) are
/// dispatched by [SyncService] before this is reached.
Future<void> dispatchSyncRecord(ApiClient api, SyncOperation op) async {
  switch (op.type) {
    case SyncOperationType.create:
      await api.post<void>('/sync/record/${op.table}', data: op.data);
    case SyncOperationType.update:
      final id = op.data['id'];
      await api.patch<void>('/sync/record/${op.table}/$id', data: op.data);
    case SyncOperationType.delete:
      final id = op.data['id'];
      await api.delete<void>('/sync/record/${op.table}/$id${op.baseQuery}');
  }
}
