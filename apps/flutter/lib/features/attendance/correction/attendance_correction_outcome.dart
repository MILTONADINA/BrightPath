/// Code-only outcome mapping for the attendance correction route (feature 41
/// FR-006). The registered `code` decides; HTTP status and message text are
/// never read.
library;

import 'package:dio/dio.dart';

import '../../../core/corrections/correction_models.dart';
import 'committed_attendance_mark.dart';

/// Definite attendance refusals: nothing was appended, the form stays open.
const _attendanceRefusals = {
  'ATTENDANCE_CORRECTION_WINDOW_CLOSED',
  'ATTENDANCE_POLICY_NOT_CONFIGURED',
  'ATTENDANCE_STATUS_NOT_ENABLED',
  'ATTENDANCE_INTENT_CONFLICT',
  'ATTENDANCE_COMMIT_NOT_FOUND',
};

/// The registered code of a platform body in either envelope shape.
String? platformCodeOf(Object? body) {
  if (body is! Map) return null;
  final flat = body['code'];
  if (flat is String && flat.isNotEmpty) return flat;
  final nested = body['error'];
  if (nested is Map) {
    final code = nested['code'];
    if (code is String && code.isNotEmpty) return code;
  }
  return null;
}

CorrectionOutcome attendanceCorrectionOutcomeForCode(String? code) {
  if (code == 'ATTENDANCE_CORRECTION_CONFLICT') {
    return CorrectionOutcome(CorrectionOutcomeKind.conflict, code: code);
  }
  if (code != null &&
      (_attendanceRefusals.contains(code) || code.startsWith('VALIDATION.'))) {
    return CorrectionOutcome(CorrectionOutcomeKind.rejected, code: code);
  }
  return CorrectionOutcome.fromCode(code);
}

/// A failed request. No response: a connection failure never left the
/// device (not sent); any other transport failure may have reached the
/// server (indeterminate, never resent blindly).
CorrectionOutcome attendanceCorrectionOutcomeOf(DioException error) {
  final response = error.response;
  if (response == null) {
    return CorrectionOutcome(
      error.type == DioExceptionType.connectionError
          ? CorrectionOutcomeKind.notSent
          : CorrectionOutcomeKind.indeterminate,
    );
  }
  return attendanceCorrectionOutcomeForCode(platformCodeOf(response.data));
}

/// The appended version proven by a success body, or null.
int? appendedVersionOf(Object? data, CommittedAttendanceMark mark) {
  final view = data is Map && data['data'] is Map ? data['data'] : data;
  if (view is! Map) return null;
  if (view['commit_id'] != mark.commitId) return null;
  if (view['learner_id'] != mark.learnerId) return null;
  final version = view['version_no'];
  if (version is! int || version <= mark.versionNo) return null;
  return version;
}
