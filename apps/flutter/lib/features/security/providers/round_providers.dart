import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_service.dart';
import '../data/queued_observations.dart';
import '../data/round_observation_api.dart';
import '../data/security_error_code.dart';
import '../data/visitor_entry_api.dart';
import '../models/round_assignment.dart';
import '../models/round_view.dart';

final roundObservationApiProvider = Provider<RoundObservationApi>(
  (ref) => RoundObservationApi(ref.read(apiClientProvider)),
);

final visitorEntryApiProvider = Provider<VisitorEntryApi>(
  (ref) => VisitorEntryApi(ref.read(apiClientProvider)),
);

/// Whether the security backend answered the last security request. False
/// after a connectivity, timeout or 5xx failure; true after any answer.
class SecurityBackendReachable extends Notifier<bool> {
  @override
  bool build() => true;

  void report(bool reachable) {
    if (state != reachable) state = reachable;
  }

  /// Records the result of [action] and rethrows its error unchanged.
  Future<T> track<T>(Future<T> Function() action) async {
    try {
      final value = await action();
      report(true);
      return value;
    } catch (error) {
      report(!isSecurityBackendUnavailable(error));
      rethrow;
    }
  }
}

final securityBackendReachableProvider =
    NotifierProvider<SecurityBackendReachable, bool>(
      SecurityBackendReachable.new,
    );

/// FR-008: true whenever the app cannot confirm state with the backend
/// (device offline, connectivity unknown, or backend unavailable).
final securityOutageProvider = Provider<bool>(
  (ref) =>
      !ref.watch(isOnlineProvider) ||
      !ref.watch(securityBackendReachableProvider),
);

/// The guard's own assignments. Kept alive for the session so the round
/// checklist (preload authority = own assignment window) is still available
/// to record observations after connectivity drops.
final roundAssignmentsProvider = FutureProvider<List<RoundAssignment>>((
  ref,
) async {
  final reachable = ref.read(securityBackendReachableProvider.notifier);
  return reachable.track(
    () => ref.read(roundObservationApiProvider).fetchAssignments(),
  );
});

/// Last assignments successfully loaded this session (offline checklist).
RoundAssignment? cachedAssignment(WidgetRef ref, String roundId) {
  final list = ref.read(roundAssignmentsProvider).value;
  if (list == null) return null;
  for (final a in list) {
    if (a.roundId == roundId) return a;
  }
  return null;
}

/// The server's view of one assigned round (server-computed state only).
final roundViewProvider = FutureProvider.autoDispose.family<RoundView, String>((
  ref,
  roundId,
) async {
  final reachable = ref.read(securityBackendReachableProvider.notifier);
  return reachable.track(
    () => ref.read(roundObservationApiProvider).fetchRound(roundId),
  );
});

/// This device's owner-scoped queued observations for one round.
final queuedRoundObservationsProvider = Provider.autoDispose
    .family<List<QueuedObservation>, String>((ref, roundId) {
      ref.watch(syncStateProvider);
      final auth = ref.read(authProvider);
      return queuedObservationsForRound(
        ref.read(syncQueueProvider),
        roundId: roundId,
        tenantId: auth.tenantId,
        userId: auth.user?.id,
      );
    });
