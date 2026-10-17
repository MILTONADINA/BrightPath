import '../../shared/utils/uuid_validation.dart';

/// Server identity/version established by a successful online attendance batch.
///
/// A later connectivity drop can safely queue the complete class roster only
/// when replay is anchored to this exact parent row and its committed version.
final class AttendanceReplayAnchor {
  final String recordId;
  final String baseUpdatedAt;

  const AttendanceReplayAnchor({
    required this.recordId,
    required this.baseUpdatedAt,
  });
}

/// Extracts the parent attendance identity and a version fence from the bulk
/// endpoint's returned attendance entries. Entry writes happen after the parent
/// upsert in the same transaction, so the newest entry timestamp is at least as
/// new as the parent version established by that batch.
AttendanceReplayAnchor? attendanceReplayAnchorFromBulkResponse(Object? body) {
  final rows = _unwrapRows(body);
  if (rows == null || rows.isEmpty) return null;
  final recordIds = <String>{};
  DateTime? newestAt;
  String? newestRaw;
  for (final value in rows) {
    if (value is! Map) return null;
    final recordId = value['attendance_record_id']?.toString() ?? '';
    final rawVersion = value['updated_at']?.toString() ??
        value['created_at']?.toString() ??
        '';
    final version = DateTime.tryParse(rawVersion);
    if (!isUuid(recordId) || version == null) return null;
    recordIds.add(recordId);
    if (newestAt == null || version.isAfter(newestAt)) {
      newestAt = version;
      newestRaw = rawVersion;
    }
  }
  if (recordIds.length != 1 || newestRaw == null) return null;
  return AttendanceReplayAnchor(
    recordId: recordIds.single,
    baseUpdatedAt: newestRaw,
  );
}

List<dynamic>? _unwrapRows(Object? body) {
  Object? current = body;
  for (var depth = 0; depth < 3; depth++) {
    if (current is List) return current;
    if (current is! Map || !current.containsKey('data')) return null;
    current = current['data'];
  }
  return current is List ? current : null;
}
