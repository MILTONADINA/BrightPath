class AttendanceSaveResult {
  final bool success;
  final bool savedOffline;
  final String? errorMessage;

  const AttendanceSaveResult({
    required this.success,
    this.savedOffline = false,
    this.errorMessage,
  });
}
