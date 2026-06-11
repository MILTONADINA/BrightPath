import 'package:flutter/foundation.dart';

import '../../../core/api/api_client.dart';

/// F-023: fetches existing grade rows for [assessmentId] and returns a
/// `studentId → server updated_at` map, so an offline grade edit can send the
/// loaded version as `_base_updated_at` and the backend can reject a stale
/// write (409) instead of silently last-write-win.
///
/// Best-effort: returns an empty map when no grades exist yet or the lookup
/// fails (a first offline create has no base version to compare against).
Future<Map<String, String>> fetchGradeBaseVersions(
  ApiClient api,
  String assessmentId,
) async {
  try {
    final res = await api.get<dynamic>(
      '/grades',
      queryParameters: {'assessmentId': assessmentId, 'limit': 100},
    );
    final body = res.data;
    final list = body is List
        ? body
        : (body is Map && body['data'] is List
            ? body['data'] as List
            : const <dynamic>[]);
    final map = <String, String>{};
    for (final row in list) {
      final m = row as Map<String, dynamic>;
      final sid = m['student_id']?.toString();
      final updated = m['updated_at']?.toString();
      if (sid != null && updated != null) map[sid] = updated;
    }
    return map;
  } catch (e) {
    debugPrint('[Grades] base-version fetch skipped: $e');
    return const {};
  }
}
