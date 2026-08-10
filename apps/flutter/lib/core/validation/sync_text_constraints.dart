/// Text bounds mirrored from the backend sync DTO contract.
const int syncLongTextMaxLength = 2000;
const int securityCheckpointMaxLength = 255;

String? validateBoundedSyncText(
  String? value, {
  required int maxLength,
  String? requiredMessage,
}) {
  final text = value?.trim() ?? '';
  if (text.isEmpty && requiredMessage != null) return requiredMessage;
  if (text.length > maxLength) return 'Maximum $maxLength characters';
  return null;
}
