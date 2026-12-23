import 'package:dio/dio.dart';

import 'dataset_descriptor.dart';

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

/// Sign-in steps still owed: about the sign-in, not about access to a copy.
const signInCodes = <String>{'FORCE_PASSWORD_CHANGE', 'MFA_REQUIRED'};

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

  /// Why the answer says access is over, or null. What it says decides, not its
  /// status: a locking code, a dataset label reporting an ended lease or scope,
  /// or a forbidding 403 (how the server states a lost school scope). A locked
  /// copy stays locked until a later request is granted (FR-031).
  String? get revocation {
    final named = code;
    if (named != null && lockingCodes.contains(named)) return named;
    final labelled =
        endedAuthority(DatasetDescriptor.tryParse(details['dataset']));
    if (labelled != null) return labelled;
    final forbidden = status == 403 &&
        named != codeCursorPartition &&
        !signInCodes.contains(named);
    return forbidden ? named ?? 'ACCESS_REVOKED' : null;
  }

  bool get locks => revocation != null;

  /// An expired or rejected token, or a sign-in step still owed. That is about
  /// the sign-in, not the access: nothing is locked, and the next request after
  /// signing in answers for itself.
  bool get needsSignIn =>
      revocation == null && (status == 401 || signInCodes.contains(code));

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
