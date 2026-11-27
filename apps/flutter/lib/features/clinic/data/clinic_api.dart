import '../../../core/api/api_client.dart';
import 'clinic_visit_page.dart';
import 'clinic_visit_query.dart';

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
    final query = clinicVisitQuery(
      startDate: startDate,
      endDate: endDate,
      studentId: studentId,
      page: page,
      limit: limit,
    );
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

  /// Fetches one tenant calendar day, bounded on both sides. A start-only query
  /// also includes every future medical visit in the "Today's visits" feed.
  Future<ClinicVisitPage> fetchTodayVisits({
    required String calendarDay,
    int page = 1,
    int limit = 100,
  }) async {
    final response = await _api.get<dynamic>(
      '/clinic-visits',
      queryParameters: todayClinicVisitQuery(
        calendarDay,
        page: page,
        limit: limit,
      ),
    );
    return ClinicVisitPage.fromBody(
      response.data,
      requestedPage: page,
      requestedLimit: limit,
    );
  }
}
