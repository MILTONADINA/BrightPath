import '../../../core/api/api_client.dart';
import '../models/round_assignment.dart';
import '../models/round_view.dart';
import 'observation_operation.dart';

/// Typed access to the assigned-round endpoints (US-33.2; FR-010..FR-012).
/// Every call goes through the NestJS backend via [ApiClient]; the officer is
/// always the session principal, so no officer or tenant id is ever sent.
class RoundObservationApi {
  /// Upper bound of assignment pages one load walks (25..100 rows each).
  static const maxAssignmentPages = 4;

  final ApiClient _api;

  const RoundObservationApi(this._api);

  /// The caller's own assignments, newest first, bounded to
  /// [maxAssignmentPages] keyset pages of at most 100 rows.
  Future<List<RoundAssignment>> fetchAssignments({int limit = 100}) async {
    final rows = <RoundAssignment>[];
    String? cursor;
    for (var page = 0; page < maxAssignmentPages; page++) {
      final response = await _api.get<dynamic>(
        '/security-ops/round-assignments',
        queryParameters: {
          'limit': limit.clamp(1, 100),
          if (cursor != null) 'cursor': cursor,
        },
      );
      final parsed = RoundAssignmentPage.fromJson(response.data);
      rows.addAll(parsed.rows);
      if (!parsed.hasMore || parsed.nextCursor == null) break;
      cursor = parsed.nextCursor;
    }
    return List.unmodifiable(rows);
  }

  /// One assigned round with the server-computed state and progress text.
  Future<RoundView> fetchRound(String roundId) async {
    final response = await _api.get<dynamic>(
      '/security-ops/rounds/${Uri.encodeComponent(roundId)}',
    );
    return RoundView.fromJson(response.data);
  }

  /// Sends one `security_round_observation.record` body. Callers run this
  /// inside `runInSyncReplayScope` so the Idempotency-Key is the outbox id;
  /// the body `id` is the stable intent id.
  Future<ObservationSyncOutcome> recordObservation(
    String roundId,
    Map<String, dynamic> body,
  ) async {
    final response = await _api.post<dynamic>(
      '/security-ops/rounds/${Uri.encodeComponent(roundId)}/observations',
      data: body,
    );
    return classifyObservationResponse(response.data);
  }
}
