import '../../../core/api/api_client.dart';
import '../models/security_incident.dart';
import '../models/security_round.dart';

/// Typed access to the security-ops endpoints. All business data flows through
/// the NestJS backend (never Supabase directly).
class SecurityApi {
  final ApiClient _api;

  const SecurityApi(this._api);

  /// Fetches patrol rounds for the tenant, most recent first. When [today] is
  /// true, hits the today-only endpoint. Parses both the `{ data: [...] }`
  /// envelope and a bare list, matching the other features.
  Future<List<SecurityRound>> fetchRounds({bool today = false}) async {
    final path = today ? '/security-ops/rounds/today' : '/security-ops/rounds';
    final response = await _api.get<dynamic>(path);
    return _parseList(response.data).map(SecurityRound.fromJson).toList();
  }

  /// Fetches security incidents for the tenant, most recent first.
  Future<List<SecurityIncident>> fetchIncidents() async {
    final response = await _api.get<dynamic>('/security-ops/incidents');
    return _parseList(response.data).map(SecurityIncident.fromJson).toList();
  }

  /// Creates a security incident. `tenant_id` + `officer_id` are server-derived
  /// (never sent). Incidents are online-only: guards report from areas with
  /// signal, so failures must surface — they are not queued offline.
  Future<void> createIncident(Map<String, dynamic> body) async {
    await _api.post<dynamic>('/security-ops/incidents', data: body);
  }

  /// Normalises either a bare list or a `{ data: [...] }` envelope into a list
  /// of JSON maps.
  List<Map<String, dynamic>> _parseList(dynamic data) {
    final list = data is List
        ? data
        : (data is Map && data['data'] is List
            ? data['data'] as List
            : <dynamic>[]);
    return list.whereType<Map<String, dynamic>>().toList();
  }
}
