import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/pending_read_model.dart';
import '../../../core/offline/offline_read_fallback.dart';
import '../../../core/offline/offline_error.dart';
import '../../../core/offline/sync_read_model_handoff.dart';
import '../../../core/offline/sync_replay_actions.dart';
import '../../../core/offline/sync_service.dart';
import '../../../core/time/tenant_clock_provider.dart';
import '../data/queued_security_incidents.dart';
import '../data/queued_security_rounds.dart';
import '../data/security_api.dart';
import '../models/security_incident.dart';
import '../models/security_round.dart';

/// Read-side security API, wired from the shared [apiClientProvider].
final securityApiProvider = Provider<SecurityApi>(
  (ref) => SecurityApi(ref.read(apiClientProvider)),
);

List<SecurityRound> _queuedRounds(Ref ref) {
  ref.watch(syncStateProvider);
  final auth = ref.read(authProvider);
  final operations = ownedQueuedCreates(
    ref.read(syncQueueProvider),
    table: 'security_rounds',
    tenantId: auth.tenantId,
    userId: auth.user?.id,
  );
  return queuedSecurityRounds(operations);
}

List<SecurityIncident> _queuedIncidents(Ref ref) {
  ref.watch(syncStateProvider);
  final auth = ref.read(authProvider);
  final operations = ownedQueuedCreates(
    ref.read(syncQueueProvider),
    table: 'messages',
    tenantId: auth.tenantId,
    userId: auth.user?.id,
  );
  return queuedSecurityIncidents(operations);
}

/// Today's patrol preview plus the server's authoritative uncapped total.
/// Durable owner-scoped queued rows remain visible when offline, but an outage
/// is marked explicitly instead of masquerading as a genuine zero total.
final todayRoundsProvider =
    FutureProvider.autoDispose<TodayRoundsSummary>((ref) async {
  final queued = roundsForToday(
    _queuedRounds(ref),
    ref.watch(tenantClockProvider),
  );
  try {
    final server = await ref.read(securityApiProvider).fetchTodayRounds();
    await _acknowledgeSecurityRounds(ref, server.rounds);
    final serverIds = server.rounds.map((round) => round.id).toSet();
    final pendingCount =
        queued.where((round) => !serverIds.contains(round.id)).length;
    return TodayRoundsSummary(
      rounds: mergeSecurityRounds(server.rounds, queued),
      total: server.total,
      pendingCount: pendingCount,
      hasMore: server.hasMore,
    );
  } catch (e, stackTrace) {
    debugPrint('[Security] Failed to load today\'s rounds: $e');
    if (!isOfflineDioError(e)) Error.throwWithStackTrace(e, stackTrace);
    return TodayRoundsSummary(
      rounds: queued,
      total: 0,
      pendingCount: queued.length,
      serverTotalAvailable: false,
    );
  }
});

/// All recent patrol rounds with the same queue-backed optimistic read model.
final roundsProvider =
    FutureProvider.autoDispose<List<SecurityRound>>((ref) async {
  final queued = _queuedRounds(ref);
  try {
    final server = await ref.read(securityApiProvider).fetchRounds();
    await _acknowledgeSecurityRounds(ref, server);
    return mergeSecurityRounds(server, queued);
  } catch (e, stackTrace) {
    debugPrint('[Security] Failed to load rounds: $e');
    if (!isOfflineDioError(e)) Error.throwWithStackTrace(e, stackTrace);
    // An empty outbox is not evidence of an empty server log. Preserve real
    // optimistic rows offline, but let the UI distinguish an unknown read.
    return offlineRowsOrThrow(queued, e, stackTrace);
  }
});

/// Recent incidents merged with durable, owner-scoped offline reports.
final incidentsProvider =
    FutureProvider.autoDispose<List<SecurityIncident>>((ref) async {
  final queued = _queuedIncidents(ref);
  try {
    final server = await ref.read(securityApiProvider).fetchIncidents();
    await _acknowledgeSecurityIncidents(ref, server);
    return mergeSecurityIncidents(server, queued);
  } catch (e, stackTrace) {
    debugPrint('[Security] Failed to load incidents: $e');
    if (!isOfflineDioError(e)) Error.throwWithStackTrace(e, stackTrace);
    // Do not turn a failed audit-log read into an authoritative zero count.
    return offlineRowsOrThrow(queued, e, stackTrace);
  }
});

Future<void> _acknowledgeSecurityRounds(
  Ref ref,
  Iterable<SecurityRound> rows,
) {
  final ids = rows.map((row) => row.id).toSet();
  return acknowledgeCommittedWhere(
    ref.read(syncQueueProvider),
    (operation) =>
        operation.table == 'security_rounds' &&
        ids.contains(operation.entityId),
  );
}

Future<void> _acknowledgeSecurityIncidents(
  Ref ref,
  Iterable<SecurityIncident> rows,
) {
  final ids = rows.map((row) => row.id).toSet();
  return acknowledgeCommittedWhere(
    ref.read(syncQueueProvider),
    (operation) =>
        operation.table == 'messages' &&
        operation.data[offlineActionKey] ==
            createSecurityIncidentOfflineAction &&
        ids.contains(operation.data['id']),
  );
}
