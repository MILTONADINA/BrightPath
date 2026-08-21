import 'package:uuid/uuid.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/strict_data_list.dart';
import '../models/security_incident.dart';
import '../models/security_round.dart';
import 'security_log_pager.dart';

/// Today's bounded server preview and its uncapped persisted-row count.
class TodayRoundsSummary {
  final List<SecurityRound> rounds;
  final int total;
  final int pendingCount;
  final bool hasMore;
  final bool serverTotalAvailable;

  const TodayRoundsSummary({
    required this.rounds,
    required this.total,
    this.pendingCount = 0,
    this.hasMore = false,
    this.serverTotalAvailable = true,
  });
}

/// Typed access to the security-ops endpoints. All business data flows through
/// the NestJS backend (never Supabase directly).
class SecurityApi {
  static const _uuid = Uuid();

  final ApiClient _api;

  const SecurityApi(this._api);

  /// Fetches the complete patrol-round audit log through bounded server pages.
  Future<List<SecurityRound>> fetchRounds() async {
    final rows = await loadAllSecurityLogRows(
      fetchPage: (page, limit) async => (await _api.get<dynamic>(
        '/security-ops/rounds',
        queryParameters: {'page': page, 'limit': limit},
      ))
          .data,
      responseName: 'Security rounds response',
    );
    return rows.map(SecurityRound.fromJson).toList(growable: false);
  }

  /// Fetches today's preview with the server's uncapped total. A malformed or
  /// legacy bare-list response is an error because its length is not a total.
  Future<TodayRoundsSummary> fetchTodayRounds() async {
    final response = await _api.get<dynamic>('/security-ops/rounds/today');
    final page = decodeSecurityDataPage(
      response.data,
      responseName: 'Today-round response',
    );
    final meta = page.meta;
    final total = meta['total'];
    final hasMore = meta['hasMore'];
    final rounds = parseStrictDataList(
      page.rows,
      responseName: 'Today-round response',
    ).map(SecurityRound.fromJson).toList(growable: false);
    if (total is! int || total < rounds.length || hasMore is! bool) {
      throw const FormatException('Today-round metadata is invalid');
    }
    return TodayRoundsSummary(
      rounds: rounds,
      total: total,
      hasMore: hasMore,
    );
  }

  /// Fetches security incidents for the tenant, most recent first.
  Future<List<SecurityIncident>> fetchIncidents() async {
    final rows = await loadAllSecurityLogRows(
      fetchPage: (page, limit) async => (await _api.get<dynamic>(
        '/security-ops/incidents',
        queryParameters: {'page': page, 'limit': limit},
      ))
          .data,
      responseName: 'Security incidents response',
    );
    return rows.map(SecurityIncident.fromJson).toList(growable: false);
  }

  /// Creates a security incident. `tenant_id` + `officer_id` are server-derived
  /// (never sent). The caller supplies a stable id for offline replay.
  ///
  /// R19-06: the form mints one id and the save service preserves it across an
  /// attempted POST and offline replay. The backend deduplicates that id, so a
  /// response lost after commit cannot insert a second incident. `_uuid` is a
  /// last-resort fallback only for callers that do not supply an id.
  Future<void> createIncident(Map<String, dynamic> body) async {
    final payload = <String, dynamic>{
      // Fallback for a caller with no id; the form always supplies a stable one.
      'id': body['id'] ?? _uuid.v4(),
      ...body,
    };
    await _api.post<dynamic>('/security-ops/incidents', data: payload);
  }
}
