import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../data/security_api.dart';
import '../models/security_incident.dart';
import '../models/security_round.dart';

/// Read-side security API, wired from the shared [apiClientProvider].
final securityApiProvider = Provider<SecurityApi>(
  (ref) => SecurityApi(ref.read(apiClientProvider)),
);

/// Today's patrol rounds for the tenant. Graceful: any error (offline, 5xx,
/// endpoint unavailable) resolves to an empty list so the UI shows a calm empty
/// state instead of an error — NEVER fabricated data.
final todayRoundsProvider =
    FutureProvider.autoDispose<List<SecurityRound>>((ref) async {
  try {
    return await ref.read(securityApiProvider).fetchRounds(today: true);
  } catch (e) {
    debugPrint('[Security] Failed to load today\'s rounds: $e');
    return const <SecurityRound>[];
  }
});

/// All recent patrol rounds for the tenant. Same graceful-empty contract.
final roundsProvider =
    FutureProvider.autoDispose<List<SecurityRound>>((ref) async {
  try {
    return await ref.read(securityApiProvider).fetchRounds();
  } catch (e) {
    debugPrint('[Security] Failed to load rounds: $e');
    return const <SecurityRound>[];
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
