import 'package:dio/dio.dart';

/// Coded sync refusals the client reacts to (backend error-codes.ts).
const codeCursorPartition = 'SYNC.CURSOR.PARTITION';
const codeCursorResync = 'SYNC.CURSOR.RESYNC_REQUIRED';
const codeLeaseExpired = 'SYNC.LEASE.EXPIRED';
const codeLeaseRevoked = 'SYNC.LEASE.REVOKED';
const codeLeaseUnavailable = 'SYNC.LEASE.UNAVAILABLE';
const codeScopeNarrowed = 'SYNC.PRELOAD.SCOPE_NARROWED';
const codeScopeRevoked = 'SYNC.PRELOAD.SCOPE_REVOKED';
const codePreloadCapacity = 'SYNC.PRELOAD.CAPACITY';
const codeDatasetNotListed = 'SYNC.DATASET.NOT_LISTED';
const codeJourneyNotAdmitted = 'OFFLINE.JOURNEY_NOT_ADMITTED';
const codeReportRevoked = 'SYNC.REPORT.REVOKED';
const codeReportExpired = 'SYNC.REPORT.EXPIRED';

/// Codes that are an authenticated observation of lost authority: cached
/// content for the partition locks immediately (FR-003, FR-005).
const lockingCodes = <String>{
  codeLeaseExpired,
  codeLeaseRevoked,
  codeScopeNarrowed,
  codeScopeRevoked,
  codeReportRevoked,
  codeReportExpired,
};

/// Parsed error envelope `{success:false, error:{code, message, details}}`.
class SyncApiError {
  const SyncApiError({
    required this.status,
    required this.code,
    required this.details,
    required this.isConnectivity,
  });

  final int? status;
  final String? code;
  final Map<String, dynamic> details;

  /// No server answer at all: not an authenticated observation.
  final bool isConnectivity;

  /// True when the server demands a bounded full resync (FR-017).
  bool get demandsFullResync =>
      (code == codeCursorPartition || code == codeCursorResync) &&
      details['resync'] == 'FULL';

  bool get locks =>
      (code != null && lockingCodes.contains(code)) ||
      status == 401 ||
      (status == 403 && code != codeCursorPartition);

  static SyncApiError fromDio(DioException e) {
    final response = e.response;
    if (response == null) {
      return const SyncApiError(
        status: null,
        code: null,
        details: {},
        isConnectivity: true,
      );
    }
    final body = response.data;
    String? code;
    var details = <String, dynamic>{};
    if (body is Map) {
      final error = body['error'] is Map ? body['error'] as Map : body;
      code = error['code'] is String ? error['code'] as String : null;
      if (error['details'] is Map) {
        details = (error['details'] as Map).cast<String, dynamic>();
      } else if (error['message'] is Map) {
        // ServiceUnavailableException({code, ...}) nests under message.
        final nested = error['message'] as Map;
        code ??= nested['code'] as String?;
        details = nested.cast<String, dynamic>();
      }
    }
    return SyncApiError(
      status: response.statusCode,
      code: code,
      details: details,
      isConnectivity: false,
    );
  }
}

/// Unwraps the ResponseInterceptor `{success:true, data:...}` envelope only.
/// A raw payload whose own key is `data` (offline-pack) is left intact.
Map<String, dynamic>? unwrapSuccess(Object? body) {
  if (body is! Map) return null;
  if (body['success'] == true && body.containsKey('data')) {
    final inner = body['data'];
    return inner is Map ? inner.cast<String, dynamic>() : null;
  }
  return body.cast<String, dynamic>();
}
