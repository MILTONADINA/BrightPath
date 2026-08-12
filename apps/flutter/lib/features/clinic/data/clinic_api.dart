import '../../../core/api/api_client.dart';
import '../models/clinic_visit.dart';

/// Typed read access to the clinic-visits endpoints. All business data flows
/// through the NestJS backend (never Supabase directly).
class ClinicApi {
  final ApiClient _api;

  const ClinicApi(this._api);

  /// Fetches clinic visits for the tenant, optionally filtered by date range
  /// and/or student. Parses both the `{ data: [...] }` envelope and a bare
  /// list, matching how the other features handle either shape. Neither shape
  /// reports whether the backend's fixed 100-row cap was hit, so callers must
  /// treat every non-empty result as partial. Safe non-empty pruning requires
  /// the backend to add explicit `meta.hasMore` or `meta.total` completeness.
  Future<List<ClinicVisit>> fetchVisits({
    String? startDate,
    String? endDate,
    String? studentId,
  }) async {
    final query = <String, dynamic>{
      if (studentId != null) 'studentId': studentId,
      if (startDate != null) 'startDate': startDate,
      if (endDate != null) 'endDate': endDate,
    };
    final response = await _api.get<dynamic>(
      '/clinic-visits',
      queryParameters: query.isEmpty ? null : query,
    );
    final data = response.data;
    final list = data is List
        ? data
        : (data is Map && data['data'] is List
            ? data['data'] as List
            : <dynamic>[]);
    return list
        .whereType<Map<String, dynamic>>()
        .map(ClinicVisit.fromJson)
        .toList();
  }

  /// Fetches today's clinic visits (startDate = today, local date).
  Future<List<ClinicVisit>> fetchTodayVisits() {
    final today = DateTime.now().toIso8601String().split('T')[0];
    return fetchVisits(startDate: today);
  }
}
