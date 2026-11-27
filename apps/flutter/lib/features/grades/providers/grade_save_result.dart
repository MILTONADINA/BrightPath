/// Result of a grade-save attempt.
class GradeSaveResult {
  final bool success;
  final bool savedOffline;
  final Set<String> committedOnlineStudentIds;
  final String? errorMessage;

  const GradeSaveResult({
    required this.success,
    this.savedOffline = false,
    this.committedOnlineStudentIds = const {},
    this.errorMessage,
  });
}
