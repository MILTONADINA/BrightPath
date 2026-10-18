import '../../../core/validation/sync_text_constraints.dart';
import '../../../shared/utils/uuid_validation.dart';
import '../models/security_incident.dart';

String? validateIncidentTypeText(String? value) => validateBoundedSyncText(
      value,
      maxLength: incidentTypeMaxLength,
      requiredMessage: 'Incident type is required',
    );

String? validateIncidentTitleText(String? value) => validateBoundedSyncText(
      value,
      maxLength: incidentTitleMaxLength,
      requiredMessage: 'Title is required',
    );

String? validateIncidentDescriptionText(String? value) =>
    validateBoundedSyncText(
      value,
      maxLength: incidentDescriptionMaxLength,
      requiredMessage: 'Description is required',
    );

String? validateIncidentLocationText(String? value) => validateBoundedSyncText(
      value,
      maxLength: incidentLocationMaxLength,
      requiredMessage: 'Location is required',
    );

String? validateIncidentActionText(String? value) => validateBoundedSyncText(
      value,
      maxLength: incidentActionTakenMaxLength,
    );

/// Normalizes user-entered incident text and rejects payloads that the
/// canonical CreateIncidentDto would reject on every offline replay.
String? normalizeAndValidateIncidentPayload(Map<String, dynamic> payload) {
  final id = payload['id'];
  if (id is! String || !isUuid(id)) {
    return 'Incident id is unavailable. Please try again.';
  }
  final severity = payload['severity'];
  if (severity is! String || !securityIncidentSeverities.contains(severity)) {
    return 'Select a valid severity';
  }

  final requiredFields = <(String, String, int)>[
    ('incident_type', 'Incident type', incidentTypeMaxLength),
    ('title', 'Title', incidentTitleMaxLength),
    ('description', 'Description', incidentDescriptionMaxLength),
    ('location', 'Location', incidentLocationMaxLength),
  ];
  for (final (key, label, maxLength) in requiredFields) {
    final value = payload[key];
    if (value is! String) return '$label is required';
    final normalized = value.trim();
    payload[key] = normalized;
    final error = validateBoundedSyncText(
      normalized,
      maxLength: maxLength,
      requiredMessage: '$label is required',
    );
    if (error != null) return '$label: $error';
  }

  final action = payload['action_taken'];
  if (action != null) {
    if (action is! String) return 'Action taken must be text';
    final normalized = action.trim();
    if (normalized.isEmpty) {
      payload.remove('action_taken');
    } else {
      payload['action_taken'] = normalized;
      final error = validateBoundedSyncText(
        normalized,
        maxLength: incidentActionTakenMaxLength,
      );
      if (error != null) return 'Action taken: $error';
    }
  }

  final occurredAt = payload['occurred_at'];
  if (occurredAt is! String || DateTime.tryParse(occurredAt) == null) {
    return 'Incident time is unavailable. Please try again.';
  }
  return null;
}
