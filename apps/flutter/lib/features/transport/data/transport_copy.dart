import 'package:dio/dio.dart';

import '../../../core/offline/sync_retry_policy.dart';

/// Approved operator copy, verbatim from the backend `TRANSPORT_COPY`
/// (backend/src/common/graph-transport-policy-helper.ts). Nothing here claims
/// a vehicle is safe or that all children are aboard (FR-006, FR-014).
abstract final class TransportCopy {
  static const headcountPrompt =
      'Check the children on board yourself. This app does not replace your headcount.';
  static const savedOnDevice = 'Saved on this device. It has not been sent.';
  static const handoverUnconfirmed =
      "We could not confirm this handover. Follow your school's procedure now.";
  static const notConfirmedManual =
      'Not confirmed - follow the manual procedure.';
  static const emergencyNow =
      "Follow your school's physical emergency process now.";
  static const emergencyProcess =
      '$emergencyNow This report is held on this device and is not yet recorded.';
  static const noTripsToday =
      "No trips today. Follow the school's manual transport procedure.";
  static const manualProcedureTitle = 'Manual procedure';
  static const deniedNeutral = 'This action is not available to you.';
}

/// Typed refusals: the server decided and nothing was recorded.
const transportRefusalMessages = <String, String>{
  'TRANSPORT.CAPACITY.EXCEEDED': 'This trip has no free seat.',
  'TRANSPORT.CONSENT.REQUIRED':
      'Guardian custody and consent are required for this assignment.',
  'TRANSPORT.TRIP.WRONG': 'This learner is not assigned to this trip.',
  'TRANSPORT.AUTHORITY.STALE': 'The pickup authority is not current.',
  'TRANSPORT.HANDOVER.UNVERIFIED':
      'The recipient could not be verified for release.',
  'TRANSPORT.VEHICLE.RECORDS_INCOMPLETE': 'The vehicle records are incomplete.',
  'TRANSPORT.CUSTODY.NOT_BOARDED':
      'This learner has not been recorded as boarded.',
  'TRANSPORT.HANDOVER.UNCERTAIN_OPEN':
      'An uncertain handover is open and needs a named human resolution.',
  'TRANSPORT.HANDOVER.NOT_OPEN':
      'There is no open uncertain handover to resolve.',
  'TRANSPORT.ACTOR.NOT_AUTHORIZED':
      'This action needs a different authorized person.',
  'TRANSPORT.ROUTE.NOT_PUBLISHED': 'The route has no published version.',
  'TRANSPORT.CUSTODY.OPEN':
      'This learner is on board; record the handover before ending the seat.',
};

/// What a failed transport call means to the operator.
enum TransportFailureKind {
  /// A typed server refusal: nothing was recorded, the reason is known.
  refused,

  /// The server rejected the request itself (validation, scope): not retried.
  rejected,

  /// Outage, throttling, no response or unknown: the result is not confirmed,
  /// the capture stays on the device and the manual procedure is shown.
  unconfirmed,
}

class TransportFailure {
  final TransportFailureKind kind;
  final String? code;
  const TransportFailure(this.kind, this.code);

  String get message => kind == TransportFailureKind.refused
      ? transportRefusalMessages[code] ?? TransportCopy.notConfirmedManual
      : TransportCopy.notConfirmedManual;
}

String? transportErrorCode(Object error) {
  if (error is! DioException) return null;
  final data = error.response?.data;
  if (data is! Map) return null;
  final nested = data['error'];
  final code = nested is Map ? nested['code'] : data['code'];
  return code is String ? code : null;
}

/// Discriminates by envelope code, never by HTTP status alone (O-53-4). Only
/// a registered refusal, or a definite client-side rejection, is final.
TransportFailure classifyTransportFailure(Object error) {
  final code = transportErrorCode(error);
  if (code != null && transportRefusalMessages.containsKey(code)) {
    return TransportFailure(TransportFailureKind.refused, code);
  }
  if (error is DioException && !SyncRetryPolicy.isConnectivityError(error)) {
    final status = error.response?.statusCode;
    final definite = code != null &&
        !code.startsWith('SYNC.') &&
        (status == 400 || status == 404 || status == 409 || status == 422);
    if (definite) return TransportFailure(TransportFailureKind.rejected, code);
  }
  return TransportFailure(TransportFailureKind.unconfirmed, code);
}
