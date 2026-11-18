import 'package:dio/dio.dart';

import 'sync_queue.dart';

/// Feature 28 FR-003 / US-28.2: the single registered disabled-operation code
/// (O-53-4, DC-5). An operation the active school profile does not admit
/// answers this code; the HTTP status (404 today) is never used to decide.
const String releaseOperationDisabledCode = 'RELEASE.OPERATION.DISABLED';

/// Stable `lastError` marker for a queued intent refused as unavailable. The
/// failed-operations UI reads it to show the profile-unavailable note instead
/// of a generic sync error; it carries no profile, country or cohort hint.
const String profileUnavailableQueueMarker =
    'profile_unavailable: $releaseOperationDisabledCode';

/// The `code` of a BrightPath error envelope (`{error: {code}}` or `{code}`),
/// or null when the body carries none.
String? errorEnvelopeCode(Object? body) {
  if (body is! Map) return null;
  final nested = body['error'];
  if (nested is Map && nested['code'] is String) {
    return nested['code'] as String;
  }
  return body['code'] is String ? body['code'] as String : null;
}

/// True when the server refused the request as not admitted for the school
/// profile. Discriminates by body code only, never by HTTP status, so a plain
/// entity 404 inside an admitted operation is not mistaken for it.
bool isProfileUnavailableError(Object error) =>
    error is DioException &&
    errorEnvelopeCode(error.response?.data) == releaseOperationDisabledCode;

/// True when a queued intent was moved to attention as profile-unavailable.
bool isProfileUnavailableOperation(SyncOperation operation) =>
    operation.status == SyncStatus.failed &&
    operation.lastError == profileUnavailableQueueMarker;

/// The typed non-retrying 'unavailable' queue transition. The intent keeps its
/// id (intent_id) and payload, goes straight to the visible failed/attention
/// list (never deleted, never reported as saved) and is not retried by the
/// drain; only an explicit user action may resubmit or discard it.
Future<void> moveProfileUnavailableToAttention(
  SyncQueueManager queue,
  SyncOperation operation,
) =>
    queue.markFailed(
      operation.id,
      profileUnavailableQueueMarker,
      permanent: true,
    );
