import 'package:dio/dio.dart';

import '../../../core/api/api_client.dart';
import '../../../core/corrections/correction_models.dart';
import '../../../core/corrections/correction_submitter.dart';
import 'attendance_correction_outcome.dart';
import 'committed_attendance_mark.dart';

/// Sends one attendance correction through the authenticated NestJS client.
typedef AttendanceCorrectionPost = Future<Response<dynamic>> Function(
  String path,
  Map<String, dynamic> body,
  Map<String, String> headers,
);

/// [CorrectionSubmitter] for one committed mark (feature 41 FR-008):
/// `POST /attendance/commits/{commit_id}/corrections` with
/// `Idempotency-Key` and body `intent_id` (both the sheet's intent, reused
/// on a resend of the same payload). Online only: nothing is queued for
/// replay. `committed` only with the server's appended version.
class AttendanceCorrectionSubmitter implements CorrectionSubmitter {
  final CommittedAttendanceMark mark;
  final AttendanceCorrectionPost post;
  final void Function(CommittedAttendanceMark next)? onCommitted;

  const AttendanceCorrectionSubmitter({
    required this.mark,
    required this.post,
    this.onCommitted,
  });

  factory AttendanceCorrectionSubmitter.api(
    ApiClient api,
    CommittedAttendanceMark mark, {
    void Function(CommittedAttendanceMark next)? onCommitted,
  }) =>
      AttendanceCorrectionSubmitter(
        mark: mark,
        onCommitted: onCommitted,
        post: (path, body, headers) =>
            api.post<dynamic>(path, data: body, headers: headers),
      );

  @override
  Future<CorrectionOutcome> submit(CorrectionRequest request) async {
    if (request.aggregate != CorrectionAggregate.attendance ||
        request.recordId != mark.commitId ||
        !attendanceCorrectionStatuses.contains(request.correctedValue)) {
      // Refused before sending: no request left the device.
      return const CorrectionOutcome(CorrectionOutcomeKind.rejected);
    }
    final path =
        '/attendance/commits/${Uri.encodeComponent(mark.commitId)}/corrections';
    try {
      final response = await post(
        path,
        attendanceCorrectionBody(mark, request),
        {'Idempotency-Key': request.intentId},
      );
      final version = appendedVersionOf(response.data, mark);
      if (version == null) {
        return const CorrectionOutcome(CorrectionOutcomeKind.indeterminate);
      }
      onCommitted?.call(mark.appended(version, request.correctedValue));
      return CorrectionOutcome.committed(version);
    } on DioException catch (error) {
      return attendanceCorrectionOutcomeOf(error);
    } catch (_) {
      return const CorrectionOutcome(CorrectionOutcomeKind.indeterminate);
    }
  }
}
