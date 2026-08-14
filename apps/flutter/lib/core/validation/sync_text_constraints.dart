/// Text bounds mirrored from the backend sync DTO contract.
const int syncLongTextMaxLength = 2000;
const int securityCheckpointMaxLength = 255;
const int incidentTypeMaxLength = 255;
const int incidentTitleMaxLength = 255;
const int incidentDescriptionMaxLength = 5000;
const int incidentLocationMaxLength = 255;
const int incidentActionTakenMaxLength = 2000;
const int messageContentMaxLength = 10000;

String? validateBoundedSyncText(
  String? value, {
  required int maxLength,
  String? requiredMessage,
  String? maxLengthMessage,
}) {
  final text = value?.trim() ?? '';
  if (text.isEmpty && requiredMessage != null) return requiredMessage;
  if (text.length > maxLength) {
    return maxLengthMessage ?? 'Maximum $maxLength characters';
  }
  return null;
}
