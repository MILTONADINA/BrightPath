import '../api/api_client.dart';
import '../api/self_scope.dart';
import 'offline_error.dart';

/// Marker stamped onto every cached `/classes` row: `false` means the backend's
/// attendance ownership check would REFUSE this class for the signed-in user.
///
/// `GET /classes` is tenant-scoped only, so the attendance picker offered every
/// class in the school. The bulk write is the opposite: a plain teacher may only
/// mark a class she is assigned to (backend `assertCanMarkClass`). Tapping a
/// colleague's class therefore produced a raw 403 online and — far worse —
/// offline it accepted the register, queued it, and dead-lettered it on
/// reconnect, losing a whole day's marks for that class.
const attendanceMarkableKey = '_attendance_markable';

/// Whether a cached class row may be offered for attendance marking.
///
/// An absent marker means "not established" (privileged caller, pre-marker
/// cache, or a scope the client could not resolve) and must never hide a class
/// the backend would accept.
bool isAttendanceMarkable(Map<String, dynamic> row) =>
    row[attendanceMarkableKey] != false;

/// Roles the backend lets mark ANY class in the tenant. Mirrors
/// PRIVILEGED_ATTENDANCE_ROLES in `attendance-class-ownership.helper.ts` —
/// `hod` is deliberately absent on both sides (R76).
const _privilegedAttendanceRoles = <String>{
  'admin',
  'school_admin',
  'principal',
  'owner',
  'school_owner',
};

/// `GET /timetables/teacher/:id/schedule` has a hard `take: 100` and no paging
/// contract, so a cap-sized answer is not proof of the whole schedule.
const _scheduleCap = 100;

/// Return [rows] stamped with [attendanceMarkableKey].
///
/// Called before the shared `/classes` snapshot is cached so the OFFLINE class
/// list tells the same truth as the online one — the offline path is exactly
/// where an unmarkable class costs a day of attendance. Rows are copied rather
/// than mutated: the caller's decoded payload is not this helper's to edit.
Future<List<Map<String, dynamic>>> annotateAttendanceMarkable({
  required ApiClient api,
  required List<Map<String, dynamic>> rows,
  required List<String> roles,
  required String? userId,
}) async {
  if (rows.isEmpty || userId == null || userId.isEmpty) return rows;
  if (roles.any(_privilegedAttendanceRoles.contains)) return rows;
  final markable = await markableAttendanceClassIds(api, userId, rows);
  if (markable == null) return rows;
  return <Map<String, dynamic>>[
    for (final row in rows)
      {
        ...row,
        attendanceMarkableKey: markable.contains(row['id']?.toString()),
      },
  ];
}

/// The class ids the signed-in teacher may mark, or null when the client could
/// not establish the scope.
///
/// Null is the fail-OPEN answer on purpose: hiding a class the backend would
/// have accepted silently removes a teacher's own register, which is as
/// damaging as offering one it refuses.
Future<Set<String>?> markableAttendanceClassIds(
  ApiClient api,
  String userId,
  List<Map<String, dynamic>> rows,
) async {
  try {
    final staffId = await _ownStaffId(api, userId);
    // Without a staff row nothing here proves which classes are hers — a
    // `class_subjects` assignment needs no staff record at all.
    if (staffId == null) return null;
    final scheduled = await _scheduledClassIds(api, userId);
    // An empty schedule is indistinguishable from a school that has published
    // no timetable, so it is absence of evidence, not evidence of absence.
    if (scheduled == null || scheduled.isEmpty) return null;
    return {...scheduled, ..._homeroomClassIds(rows, staffId)};
  } on Object catch (error) {
    // Connectivity failures belong to the caller's offline fallback.
    if (isOfflineDioError(error)) rethrow;
    return null;
  }
}

/// Classes whose homeroom/class teacher is this staff member — the first branch
/// of `assertCanMarkClass`, which the teacher's timetable does not cover.
Set<String> _homeroomClassIds(
  List<Map<String, dynamic>> rows,
  String staffId,
) {
  final ids = <String>{};
  for (final row in rows) {
    final staff = row['staff'];
    final teacherId =
        row['class_teacher_id'] ?? (staff is Map ? staff['id'] : null);
    if (teacherId != staffId) continue;
    final id = row['id']?.toString();
    if (id != null && id.isNotEmpty) ids.add(id);
  }
  return ids;
}

Future<String?> _ownStaffId(ApiClient api, String userId) async {
  final response = await api.get<dynamic>('/staff/by-user/$userId');
  final id = unwrapObject(response.data)?['id'];
  return id is String && id.isNotEmpty ? id : null;
}

/// Class ids reachable from the teacher's own timetable — the same signal the
/// portal's TeacherAttendance page derives its markable list from.
Future<Set<String>?> _scheduledClassIds(ApiClient api, String userId) async {
  final response =
      await api.get<dynamic>('/timetables/teacher/$userId/schedule');
  final entries = _scheduleRows(response.data);
  if (entries == null || entries.length >= _scheduleCap) return null;
  final ids = <String>{};
  for (final entry in entries) {
    final section = entry['class_sections'];
    final classId = section is Map ? section['class_id'] : null;
    if (classId is String && classId.isNotEmpty) ids.add(classId);
  }
  return ids;
}

/// Strict decode: an unrecognised body is "unknown", never "an empty schedule".
/// Treating a shape change as empty would hide every class from the picker.
List<Map<String, dynamic>>? _scheduleRows(dynamic body) {
  if (body is List) {
    return <Map<String, dynamic>>[
      for (final entry in body)
        if (entry is Map) entry.cast<String, dynamic>(),
    ];
  }
  if (body is Map && body['data'] is List) return _scheduleRows(body['data']);
  return null;
}
