import '../../../core/api/api_client.dart';
import '../../../core/api/strict_data_list.dart';
import '../../../core/offline/sync_replay_actions.dart';
import '../models/transport_manifest.dart';

/// Typed access to the feature-38 custody endpoints. All business data goes
/// through the NestJS backend; the mobile SDK projection has no transport
/// operation yet, so this follows the SecurityApi-over-ApiClient pattern.
class TransportApi {
  static const todayPageLimit = 100;
  static const todayMaxPages = 10;

  final ApiClient _api;

  const TransportApi(this._api);

  /// Today's trips, bounded pages of at most 100 rows.
  Future<List<TransportTodayTrip>> fetchTodayTrips() async {
    final trips = <TransportTodayTrip>[];
    for (var page = 1; page <= todayMaxPages; page++) {
      final response = await _api.get<dynamic>(
        '/transport/trips/today',
        queryParameters: {'limit': todayPageLimit, 'page': page},
      );
      final rows = parseStrictDataList(
        response.data,
        responseName: 'Today trips response',
      );
      trips.addAll(rows.map(TransportTodayTrip.fromJson));
      if (rows.length < todayPageLimit) return trips;
    }
    throw const FormatException('Today trips exceeded the page bound');
  }

  /// The operator's minimum manifest for one trip (never other trips).
  Future<TransportManifest> fetchManifest(String tripId) async {
    final response = await _api.get<dynamic>(
      '/transport/trips/$tripId/manifest',
    );
    final data = response.data;
    if (data is! Map) throw const FormatException('Manifest is not an object');
    return TransportManifest.fromJson(Map<String, dynamic>.from(data));
  }

  Future<Map<String, dynamic>> recordBoarding(
    String tripId,
    Map<String, dynamic> body,
  ) => _post('/transport/trips/$tripId/boardings', body);

  Future<Map<String, dynamic>> recordAlighting(
    String tripId,
    Map<String, dynamic> body,
  ) => _post('/transport/trips/$tripId/alightings', body);

  /// Records a report only; the server makes no outbound contact (FR-010).
  Future<Map<String, dynamic>> recordIncident(Map<String, dynamic> body) =>
      _post('/transport/incidents', body);

  /// Sends one queued capture by its allowlisted action. The `trip_id` used
  /// for the path is stripped from custody bodies (it is not a DTO field).
  Future<Map<String, dynamic>> send(Map<String, dynamic> queued) {
    final action = queued[offlineActionKey];
    final body = Map<String, dynamic>.from(queued)..remove(offlineActionKey);
    switch (action) {
      case transportBoardingOfflineAction:
        return recordBoarding(body.remove('trip_id') as String, body);
      case transportAlightingOfflineAction:
        return recordAlighting(body.remove('trip_id') as String, body);
      case transportIncidentOfflineAction:
        return recordIncident(body);
    }
    throw StateError('Not an allowlisted transport capture: $action');
  }

  Future<Map<String, dynamic>> _post(
    String path,
    Map<String, dynamic> body,
  ) async {
    final response = await _api.post<dynamic>(path, data: body);
    final data = response.data;
    return data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{};
  }
}
