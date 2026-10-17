/// The classes feed supplies a class name and room capacity, but neither live
/// enrollment nor today's marking state. Render only what the feed establishes.
String teacherAttendanceSubtitle(String? className) {
  final value = className?.trim() ?? '';
  return value.isEmpty ? 'Tap to mark attendance' : value;
}
