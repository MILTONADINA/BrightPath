import '../../../core/api/api_client.dart';
import 'clinic_visit_page.dart';

/// Typed read access to the clinic-visits endpoints. All business data flows
/// through the NestJS backend (never Supabase directly).
class ClinicApi {
  final ApiClient _api;

  const ClinicApi(this._api);

  /// Fetches one bounded clinic page. Legacy bare lists remain readable but
  /// carry no authority, so the cache contract will never prune from them.
  Future<ClinicVisitPage> fetchVisits({
    String? startDate,
    String? endDate,
    String? studentId,
    int page = 1,
    int limit = 100,
  }) async {
    final query = <String, dynamic>{
      if (studentId != null) 'studentId': studentId,
      if (startDate != null) 'startDate': startDate,
      if (endDate != null) 'endDate': endDate,
      'page': page,
      'limit': limit,
    };
    final response = await _api.get<dynamic>(
      '/clinic-visits',
      queryParameters: query,
    );
    return ClinicVisitPage.fromBody(
      response.data,
      requestedPage: page,
      requestedLimit: limit,
    );
  }

  /// Fetches today's clinic visits (startDate = today, local date).
  Future<ClinicVisitPage> fetchTodayVisits({int page = 1, int limit = 100}) {
    final today = DateTime.now().toIso8601String().split('T')[0];
    return fetchVisits(startDate: today, page: page, limit: limit);
  }
}
