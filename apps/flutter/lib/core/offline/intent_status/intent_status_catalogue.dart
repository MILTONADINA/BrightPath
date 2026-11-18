import '../sync_operation.dart';
import '../sync_replay_actions.dart';

/// Maps a queued typed operation to the committed operation-inventory id in
/// `backend/operation-catalogue.json` that its replay actually calls.
///
/// This mirrors `SyncService._executeOperation` route-for-route. It is a
/// closed map: an operation it does not recognise returns null and is still
/// restored and shown (never dropped). These are route-inventory ids; the
/// owner-decided release `catalogue_operation_id` values (LB-09) do not exist
/// yet, so nothing here grants or admits an operation.
const syncRecordTables = <String>{
  'attendance_records',
  'grades',
  'clinic_visits',
  'security_rounds',
};

const _syncRecordCreate = 'backend:POST /api/v1/sync/record/:table';
const _syncRecordUpdate = 'backend:PATCH /api/v1/sync/record/:table/:id';
const _syncRecordDelete = 'backend:DELETE /api/v1/sync/record/:table/:id';
const _clinicVisitCreate = 'backend:POST /api/v1/clinic-visits';
const _messageSend = 'backend:POST /api/v1/messages';
const _conversationCreate = 'backend:POST /api/v1/conversations';
const _securityIncidentCreate = 'backend:POST /api/v1/security-ops/incidents';

/// The upload intent is settled only when NestJS confirms the reserved
/// object, so the confirming operation is the one whose commit means "Saved".
const _fileConfirm = 'backend:POST /api/v1/files/confirm';

String? catalogueOperationIdFor(SyncOperation operation) {
  if (operation.table == 'file_uploads') {
    return operation.type == SyncOperationType.create ? _fileConfirm : null;
  }
  if (operation.table == 'messages') {
    if (operation.type != SyncOperationType.create) return null;
    // Mirrors replayMessageChannelOperation: one channel, three typed actions.
    switch (operation.data[offlineActionKey]) {
      case createSecurityIncidentOfflineAction:
        return _securityIncidentCreate;
      case createConversationOfflineAction:
        return _conversationCreate;
      case null:
        return _messageSend;
      default:
        return null;
    }
  }
  if (!syncRecordTables.contains(operation.table)) return null;
  if (operation.table == 'clinic_visits' &&
      operation.type == SyncOperationType.create &&
      !operation.data.containsKey('_base_updated_at')) {
    return _clinicVisitCreate;
  }
  switch (operation.type) {
    case SyncOperationType.create:
      return _syncRecordCreate;
    case SyncOperationType.update:
      return _syncRecordUpdate;
    case SyncOperationType.delete:
      return _syncRecordDelete;
  }
}
