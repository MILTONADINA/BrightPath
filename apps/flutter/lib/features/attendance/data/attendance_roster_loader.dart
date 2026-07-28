import '../../../core/api/api_client.dart';
import '../../../core/api/self_scope.dart';
import '../../../core/database/daos/students_dao.dart';
import '../../../core/offline/offline_error.dart';
import '../../../shared/utils/uuid_validation.dart';
import '../screens/attendance_base_version.dart';
import '../screens/attendance_models.dart';
import 'attendance_roster_cache.dart';

class AttendanceRosterLoad {
  final List<AttendanceStudent> students;
  final String? baseUpdatedAt;

  const AttendanceRosterLoad({
    required this.students,
    required this.baseUpdatedAt,
  });
}

/// Fetch and cache a class roster, falling back only for connectivity failures.
///
/// This makes the save bar reachable on a cold offline classroom start; the
/// former network-only load returned an error before the offline queue UI was
/// mounted, so the teacher could not capture that day's attendance at all.
Future<AttendanceRosterLoad> loadAttendanceRoster({
  required ApiClient api,
  required StudentsDao dao,
  required String? tenantId,
  required String classId,
}) async {
  try {
    // Roster via GET /students?class_id= (like the grades roster). The old
    // GET /enrollments/class/:id expects a class_sections.id but got a
    // classes.id — roster always EMPTY. limit=100 (25 truncated classes).
    final response = await api.get<dynamic>(
      '/students',
      queryParameters: {'class_id': classId, 'limit': 100},
    );
    final rows = unwrapList(response.data);
    if (tenantId != null) {
      await cacheAttendanceRoster(dao, tenantId, classId, rows);
    }
    return AttendanceRosterLoad(
      students: parseAttendanceStudents(rows),
      // F-023: capture today's record's server updated_at (if any) so an
      // offline edit carries a base version for 409 stale-write detection.
      baseUpdatedAt: await fetchAttendanceBaseVersion(api, classId),
    );
  } on Object catch (error) {
    if (tenantId != null && isOfflineDioError(error)) {
      final rows = await readCachedAttendanceRoster(dao, tenantId, classId);
      if (rows.isNotEmpty) {
        return AttendanceRosterLoad(
          students: parseAttendanceStudents(rows),
          baseUpdatedAt: null,
        );
      }
    }
    rethrow;
  }
}

List<AttendanceStudent> parseAttendanceStudents(
  List<Map<String, dynamic>> rows,
) =>
    rows
        .map(
          (row) => AttendanceStudent(
            id: row['id']?.toString() ?? '',
            name: '${row['first_name'] ?? ''} ${row['last_name'] ?? ''}'.trim(),
            admissionNumber: row['admission_number']?.toString() ?? '',
          ),
        )
        // Drop non-UUID ids — they could never sync (@IsUUID on the replay).
        .where((student) => isUuid(student.id))
        .toList();
