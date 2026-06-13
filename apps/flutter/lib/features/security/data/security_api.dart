import 'package:uuid/uuid.dart';

import '../../../core/api/api_client.dart';
import '../models/security_incident.dart';
import '../models/security_round.dart';

/// Typed access to the security-ops endpoints. All business data flows through
/// the NestJS backend (never Supabase directly).
class SecurityApi {
  static const _uuid = Uuid();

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
  ///
  /// R16-07: a client UUID is minted up front and sent as `id` so the create is
  /// idempotent. Incidents are online-only on a 3G-target app, so the server can
  /// COMMIT the row and then drop the response (connection lost after commit);
  /// the guard sees a failure and re-taps Report, which without an id inserts a
  /// SECOND row for the same event. The backend keys dedupe on this id
  /// (CreateIncidentDto.id → security_incidents upserts on it), so the retry
  /// re-sends the SAME id and dedupes instead of double-inserting. Mirrors the
  /// clinic-visit/patrol-round id fix (R8-15/R8-16). A caller-supplied `id` is
  /// preserved so an explicit retry of the SAME submission reuses its id.
  Future<void> createIncident(Map<String, dynamic> body) async {
    final payload = <String, dynamic>{
      'id': _uuid.v4(),
      ...body,
    };
    await _api.post<dynamic>('/security-ops/incidents', data: payload);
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
