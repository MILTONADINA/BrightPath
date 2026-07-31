import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/pending_read_model.dart';
import '../../../core/offline/sync_service.dart';
import '../data/queued_security_rounds.dart';
import '../data/security_api.dart';
import '../models/security_incident.dart';
import '../models/security_round.dart';

/// Read-side security API, wired from the shared [apiClientProvider].
final securityApiProvider = Provider<SecurityApi>(
  (ref) => SecurityApi(ref.read(apiClientProvider)),
);

List<SecurityRound> _queuedRounds(Ref ref) {
  final auth = ref.read(authProvider);
  final operations = ownedQueuedCreates(
    ref.read(syncQueueProvider),
    table: 'security_rounds',
    tenantId: auth.tenantId,
    userId: auth.user?.id,
  );
  return queuedSecurityRounds(operations);
}

/// Today's patrol rounds for the tenant. Server rows are merged with durable,
/// owner-scoped queued rounds; an API error retains those real local records.
final todayRoundsProvider =
    FutureProvider.autoDispose<List<SecurityRound>>((ref) async {
  final queued = roundsForToday(_queuedRounds(ref));
  try {
    final server = await ref.read(securityApiProvider).fetchRounds(today: true);
    return mergeSecurityRounds(server, queued);
  } catch (e) {
    debugPrint('[Security] Failed to load today\'s rounds: $e');
    return queued;
  }
});

/// All recent patrol rounds with the same queue-backed optimistic read model.
final roundsProvider =
    FutureProvider.autoDispose<List<SecurityRound>>((ref) async {
  final queued = _queuedRounds(ref);
  try {
    final server = await ref.read(securityApiProvider).fetchRounds();
    return mergeSecurityRounds(server, queued);
  } catch (e) {
    debugPrint('[Security] Failed to load rounds: $e');
    return queued;
  }
});

/// Recent security incidents for the tenant. Same graceful-empty contract.
final incidentsProvider =
    FutureProvider.autoDispose<List<SecurityIncident>>((ref) async {
  try {
    return await ref.read(securityApiProvider).fetchIncidents();
  } catch (e) {
    debugPrint('[Security] Failed to load incidents: $e');
    return const <SecurityIncident>[];
  }
});
