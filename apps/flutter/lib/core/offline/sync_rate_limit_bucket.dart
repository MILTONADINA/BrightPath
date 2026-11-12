import 'package:dio/dio.dart';

import 'sync_operation.dart';
import 'sync_replay_actions.dart';

/// Stable client representation of Nest throttler handler buckets.
///
/// The backend key is controller + handler + tier + authenticated user, not a
/// concrete URL or data table. In particular, every generic create shares one
/// handler even though its `:table` path segment differs.
class SyncRateLimitBuckets {
  const SyncRateLimitBuckets._();

  static const syncCreate = 'sync-record:create';
  static const syncUpdate = 'sync-record:update';
  static const syncDelete = 'sync-record:delete';
  static const attendanceRecordRead = 'attendance:record-read';
  static const clinicCreate = 'clinic-visits:create';
  static const messageSend = 'messages:send';
  static const conversationCreate = 'conversations:create';
  static const securityIncidentCreate = 'security-incidents:create';
  static const fileReserve = 'files:upload-url';
  static const fileConfirm = 'files:confirm';
  static const fileRead = 'files:read';
  static const profileUpdate = 'users:profile-update';

  static final _syncCreatePath = RegExp(r'^/sync/record/[^/]+$');
  static final _syncItemPath = RegExp(r'^/sync/record/[^/]+/[^/]+$');
  static final _fileItemPath = RegExp(r'^/files/[^/]+$');
  static final _attendanceItemPath = RegExp(r'^/attendance/records/[^/]+$');

  /// Resolve the exact handler that returned 429. Unknown/external endpoints
  /// are operation-local so a storage-provider quota cannot freeze siblings.
  static String failedFor(DioException error, SyncOperation operation) {
    final method = error.requestOptions.method.toUpperCase();
    final path = _normalizePath(error.requestOptions.path);
    if (method == 'POST' && _syncCreatePath.hasMatch(path)) return syncCreate;
    if (method == 'PATCH' && _syncItemPath.hasMatch(path)) return syncUpdate;
    if (method == 'DELETE' && _syncItemPath.hasMatch(path)) return syncDelete;
    if (method == 'GET' && _attendanceItemPath.hasMatch(path)) {
      return attendanceRecordRead;
    }
    if (method == 'POST' && path == '/clinic-visits') return clinicCreate;
    if (method == 'POST' && path == '/messages') return messageSend;
    if (method == 'POST' && path == '/conversations') return conversationCreate;
    if (method == 'POST' && path == '/security-ops/incidents') {
      return securityIncidentCreate;
    }
    if (method == 'POST' && path == '/files/upload-url') return fileReserve;
    if (method == 'POST' && path == '/files/confirm') return fileConfirm;
    if (method == 'GET' && _fileItemPath.hasMatch(path)) return fileRead;
    if (method == 'PATCH' && path == '/users/me/profile') {
      return profileUpdate;
    }
    return _operationOnly(operation);
  }

  /// Buckets this durable operation can reach. Multi-step uploads include their
  /// backend protocol and final reconciliation handlers; raw storage PUTs stay
  /// operation-local because they are not a BrightPath authenticated quota.
  static Set<String> possibleFor(SyncOperation operation) {
    final possible = <String>{_operationOnly(operation)};
    final offlineAction = operation.data[offlineActionKey];
    if (offlineAction == createSecurityIncidentOfflineAction) {
      return possible..add(securityIncidentCreate);
    }
    if (offlineAction == createConversationOfflineAction) {
      return possible..add(conversationCreate);
    }
    // Transport captures use their own throttled handlers, not messages:send.
    if (transportOfflineActions.contains(offlineAction)) return possible;
    if (operation.table == 'messages') return possible..add(messageSend);
    if (operation.table == 'file_uploads') {
      if (operation.data['confirmedFileId'] is! String) {
        if (!_hasUploadCheckpoint(operation.data) ||
            !_putWasAcknowledged(operation.data)) {
          possible.add(fileReserve);
        }
        possible.add(fileConfirm);
      }
      possible.add(fileRead);
      switch (operation.data['context']) {
        case 'message':
        case 'chat_image':
          possible.add(messageSend);
          break;
        case 'profile':
        case 'avatar':
          possible.add(profileUpdate);
          break;
      }
      return possible;
    }
    if (operation.table == 'attendance_records' &&
        operation.type == SyncOperationType.create) {
      possible.add(attendanceRecordRead);
    }
    if (operation.table == 'clinic_visits' &&
        operation.type == SyncOperationType.create &&
        !operation.data.containsKey('_base_updated_at')) {
      return possible..add(clinicCreate);
    }
    switch (operation.type) {
      case SyncOperationType.create:
        possible.add(syncCreate);
        break;
      case SyncOperationType.update:
        possible.add(syncUpdate);
        break;
      case SyncOperationType.delete:
        possible.add(syncDelete);
        break;
    }
    return possible;
  }

  static String _operationOnly(SyncOperation operation) =>
      'operation:${operation.id}';

  static bool _hasUploadCheckpoint(Map<String, dynamic> data) =>
      data['uploadedPath'] is String &&
      data['uploadCategory'] is String &&
      data['uploadFileName'] is String &&
      data['uploadMimeType'] is String &&
      data['uploadSizeBytes'] is int;

  /// Mirrors FileUploadCheckpoint.putWasAcknowledged without coupling the core
  /// queue classifier to the higher-level upload service.
  static bool _putWasAcknowledged(Map<String, dynamic> data) {
    final explicit = data['uploadPutAcknowledged'];
    if (explicit is bool) return explicit;
    return !data.containsKey('uploadUrl');
  }

  static String _normalizePath(String raw) {
    final parsed = Uri.tryParse(raw);
    var path = parsed?.path ?? raw.split('?').first;
    if (!path.startsWith('/')) path = '/$path';
    if (path == '/api/v1') return '/';
    if (path.startsWith('/api/v1/')) path = path.substring('/api/v1'.length);
    if (path.length > 1 && path.endsWith('/')) {
      path = path.substring(0, path.length - 1);
    }
    return path;
  }
}
