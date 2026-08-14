import '../../../core/api/api_client.dart';
import '../../../core/api/self_scope.dart';
import '../../../core/database/daos/attendance_dao.dart';
import '../../../core/database/daos/students_dao.dart';
import '../../../core/offline/cache_refresh_contract.dart';
import '../../../core/offline/offline_error.dart';
import '../../../core/offline/sync_operation.dart';
import '../../../shared/utils/uuid_validation.dart';
import '../screens/attendance_base_version.dart';
import '../screens/attendance_models.dart';
import 'attendance_pending_overlay.dart';
import 'attendance_roster_cache.dart';
import 'attendance_snapshot_cache.dart';

class AttendanceRosterLoad {
  final List<AttendanceStudent> students;
  final String? baseUpdatedAt;
  final Map<String, String> studentStatuses;

  const AttendanceRosterLoad({
    required this.students,
    required this.baseUpdatedAt,
    this.studentStatuses = const {},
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
  required AttendanceDao attendanceDao,
  required String? tenantId,
  required String classId,
  String? userId,
  Iterable<SyncOperation> Function()? pendingOperations,
}) async {
  final date = DateTime.now().toIso8601String().split('T')[0];
  final cacheToken = tenantId == null
      ? null
      : beginScopedCacheLoad('attendance:$tenantId:$classId:$date');
  try {
    // Roster via GET /students?class_id= (like the grades roster). The old
    // GET /enrollments/class/:id expects a class_sections.id but got a
    // classes.id — roster always EMPTY.
    //
    // `limit` is the PAGE SIZE, not a ceiling. A single limit=100 call silently
    // dropped every student past the hundredth, so a class of 101+ could never
    // have its tail marked present or absent — and the truncated roster was
    // then cached for offline use, persisting the loss. Page until the server
    // says stop, matching loadGradeAssessmentsForClass and the portal's
    // students list loader.
    final rows = await _loadRosterPages(api, classId);
    final snapshot = await fetchAttendanceSnapshot(api, classId);
    if (tenantId != null && cacheToken!.isCurrent) {
      await cacheAttendanceRoster(
        dao,
        tenantId,
        classId,
        rows,
        loadToken: cacheToken,
      );
      await applyAttendanceSnapshotResponse(
        dao: attendanceDao,
        tenantId: tenantId,
        classId: classId,
        date: date,
        requestSucceeded: true,
        serverSnapshot: snapshot,
        loadToken: cacheToken,
      );
    }
    return AttendanceRosterLoad(
      students: parseAttendanceStudents(rows),
      // F-023: capture today's record's server updated_at (if any) so an
      // offline edit carries a base version for 409 stale-write detection.
      baseUpdatedAt: snapshot?.baseUpdatedAt ?? attendanceAbsentCreateFence,
      studentStatuses: _visibleStudentStatuses(
        snapshot?.studentStatuses ?? const {},
        tenantId: tenantId,
        userId: userId,
        classId: classId,
        date: date,
        pendingOperations: pendingOperations,
      ),
    );
  } on Object catch (error) {
    if (tenantId != null && isOfflineDioError(error)) {
      final rows = await readCachedAttendanceRoster(dao, tenantId, classId);
      if (rows.isNotEmpty) {
        final snapshot = await readCachedAttendanceSnapshot(
          attendanceDao,
          tenantId,
          classId,
          date,
        );
        if (snapshot == null) {
          throw StateError(
            'Today\'s attendance snapshot is unavailable offline. '
            'Reconnect before marking this class.',
          );
        }
        return AttendanceRosterLoad(
          students: parseAttendanceStudents(rows),
          baseUpdatedAt: snapshot.baseUpdatedAt,
          studentStatuses: _visibleStudentStatuses(
            snapshot.studentStatuses,
            tenantId: tenantId,
            userId: userId,
            classId: classId,
            date: date,
            pendingOperations: pendingOperations,
          ),
        );
      }
    }
    rethrow;
  } finally {
    cacheToken?.invalidate();
  }
}

Map<String, String> _visibleStudentStatuses(
  Map<String, String> snapshot, {
  required String? tenantId,
  required String? userId,
  required String classId,
  required String date,
  required Iterable<SyncOperation> Function()? pendingOperations,
}) {
  if (tenantId == null || userId == null || pendingOperations == null) {
    return snapshot;
  }
  return overlayPendingAttendanceStatuses(
    studentStatuses: snapshot,
    operations: pendingOperations(),
    tenantId: tenantId,
    userId: userId,
    classId: classId,
    date: date,
  );
}

const _rosterPageSize = 100;

/// Drains every page of the class roster.
///
/// Termination is the server's `meta.hasMore`, with an empty page as a second
/// stop so a stale or malformed meta value cannot spin forever — the same
/// belt-and-braces pair the portal's students loader uses.
Future<List<Map<String, dynamic>>> _loadRosterPages(
  ApiClient api,
  String classId,
) async {
  final rows = <Map<String, dynamic>>[];
  var page = 1;
  while (true) {
    final response = await api.get<dynamic>(
      '/students',
      queryParameters: {
        'class_id': classId,
        'page': page,
        'limit': _rosterPageSize,
      },
    );
    final pageRows = unwrapList(response.data);
    rows.addAll(pageRows);
    if (pageRows.isEmpty || !_rosterPageHasMore(response.data)) break;
    page++;
  }
  return rows;
}

bool _rosterPageHasMore(dynamic body) {
  if (body is! Map) return false;
  final directMeta = body['meta'];
  if (directMeta is Map && directMeta['hasMore'] == true) return true;
  final data = body['data'];
  return data is Map && data['meta'] is Map && data['meta']['hasMore'] == true;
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
