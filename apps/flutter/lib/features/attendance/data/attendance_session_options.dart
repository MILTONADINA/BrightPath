import 'attendance_configured_roster.dart' show ConfiguredRosterRefusal;
import 'attendance_configured_session.dart' show unwrapConfiguredData;

class AttendanceSessionOption {
  const AttendanceSessionOption({required this.id, required this.label});
  final String id;
  final String label;
}

/// A missing policy has no choices; malformed policy never partially admits.
List<AttendanceSessionOption> attendanceSessionOptions(Object? body) {
  final policy = unwrapConfiguredData(body);
  final config = policy is Map ? policy['configuration'] : null;
  final sessions = config is Map ? config['sessions'] : null;
  if (sessions is! List) {
    throw const ConfiguredRosterRefusal(
      'ATTENDANCE_POLICY_UNREADABLE',
      'Attendance sessions are unavailable. Reconnect and try again.',
    );
  }
  final options = <AttendanceSessionOption>[];
  final seen = <String>{};
  for (final session in sessions) {
    final id = session is Map ? session['id'] : null;
    final label = session is Map ? session['label'] : null;
    if (id is! String || id.trim().isEmpty || !seen.add(id)) {
      throw const ConfiguredRosterRefusal(
        'ATTENDANCE_POLICY_UNREADABLE',
        'Attendance sessions are unavailable. Reconnect and try again.',
      );
    }
    options.add(
      AttendanceSessionOption(
        id: id,
        label: label is String && label.trim().isNotEmpty ? label : id,
      ),
    );
  }
  return List.unmodifiable(options);
}
