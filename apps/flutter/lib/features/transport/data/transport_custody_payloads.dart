/// Pure builders for the allowlisted captures. The id is minted once at the
/// stop and travels with the queued operation, so every retry or sync replays
/// the same intent. Coordinates are never sent; only `location_present` and a
/// coarse stop label (spec PII classes).
Map<String, dynamic> transportBoardingPayload({
  required String tripId,
  required String eventId,
  required String studentId,
  required DateTime capturedAt,
  String? stopLabel,
}) => {
  'trip_id': tripId,
  'event_id': eventId,
  'student_id': studentId,
  'captured_at': capturedAt.toUtc().toIso8601String(),
  'location_present': false,
  if (stopLabel != null && stopLabel.trim().isNotEmpty)
    'stop_label': stopLabel.trim(),
};

/// A confirmed release needs both references; an uncertain one never carries
/// a verification reference. No phone number is ever included (FR-001).
Map<String, dynamic> transportAlightingPayload({
  required String tripId,
  required String eventId,
  required String studentId,
  required DateTime capturedAt,
  required String outcome,
  String? recipientRef,
  String? verificationRef,
}) {
  if (outcome != 'confirmed' && outcome != 'uncertain') {
    throw ArgumentError.value(outcome, 'outcome');
  }
  if (outcome == 'confirmed' &&
      ((recipientRef ?? '').trim().isEmpty ||
          (verificationRef ?? '').trim().isEmpty)) {
    throw ArgumentError('A confirmed release needs a verified recipient');
  }
  return {
    ...transportBoardingPayload(
      tripId: tripId,
      eventId: eventId,
      studentId: studentId,
      capturedAt: capturedAt,
    ),
    'outcome': outcome,
    if ((recipientRef ?? '').trim().isNotEmpty)
      'recipient_ref': recipientRef!.trim(),
    if (outcome == 'confirmed') 'verification_ref': verificationRef!.trim(),
  };
}

final transportIncidentKindPattern = RegExp(r'^[a-z][a-z0-9_]{1,39}$');

/// A report with minimum child and location data; never a finding (FR-009).
Map<String, dynamic> transportIncidentPayload({
  required String id,
  required String tripId,
  required String kind,
  required DateTime capturedAt,
  String? summary,
  String? studentId,
  String? stopLabel,
}) {
  if (!transportIncidentKindPattern.hasMatch(kind)) {
    throw ArgumentError.value(kind, 'kind', 'must be a lower-case token');
  }
  return {
    'id': id,
    'trip_id': tripId,
    'kind': kind,
    'captured_at': capturedAt.toUtc().toIso8601String(),
    'location_present': false,
    if (summary != null && summary.trim().isNotEmpty) 'summary': summary.trim(),
    if (studentId != null) 'student_id': studentId,
    if (stopLabel != null && stopLabel.trim().isNotEmpty)
      'stop_label': stopLabel.trim(),
  };
}
