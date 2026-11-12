import '../data/placement_log_store.dart';
import '../domain/placement_log_draft.dart';
import '../domain/placement_log_state.dart';

/// Why custody of locally held entries is changing.
enum PlacementLogCustodyEvent {
  /// Refresh-token expiry or revocation the user did not ask for. Unsynced
  /// work is LOCKED, never destroyed (mirrors the app-wide R44/R45 rule that
  /// an involuntary sign-out must not wipe unsynced intent).
  involuntarySignOut,

  /// The same owner signed back in on this phone: locked work resumes.
  ownerReturned,

  /// The user explicitly signed out and confirmed the shown loss warning.
  explicitSignOutConfirmed,

  /// The device was reported lost/revoked through an authorized server
  /// signal: every row on this install is destroyed.
  deviceRevoked,
}

/// Truthful outcome of a custody change, for the UI and for metrics (counts
/// only; no names or content).
final class PlacementLogCustodyOutcome {
  const PlacementLogCustodyOutcome({
    required this.event,
    required this.locked,
    required this.resumed,
    required this.unsyncedDestroyed,
  });

  final PlacementLogCustodyEvent event;
  final int locked;
  final int resumed;

  /// Entries that existed only on this phone and are now gone. The UI must
  /// state this number; zero is the only value that may read as "nothing lost".
  final int unsyncedDestroyed;
}

/// Applies custody-aware lock/purge. The purge policy itself is not yet
/// approved (spec: "Logout/revocation locks or purges unsynced intent only
/// under the approved policy and warns"), so the explicit purge paths require
/// the caller to pass the confirmation the user gave after seeing the count.
final class PlacementLogCustody {
  const PlacementLogCustody(this._store);

  final PlacementLogStore _store;

  /// How many entries would be lost if [owner] were purged now; shown in the
  /// sign-out warning before [apply] with [PlacementLogCustodyEvent.explicitSignOutConfirmed].
  Future<int> atRiskCount(PlacementLogOwner owner) =>
      _store.countUnsynced(owner);

  Future<PlacementLogCustodyOutcome> apply(
    PlacementLogCustodyEvent event, {
    PlacementLogOwner? owner,
    bool userConfirmedLoss = false,
  }) async {
    switch (event) {
      case PlacementLogCustodyEvent.involuntarySignOut:
        final n = owner == null ? 0 : await _store.lockOwner(owner);
        return PlacementLogCustodyOutcome(
          event: event,
          locked: n,
          resumed: 0,
          unsyncedDestroyed: 0,
        );
      case PlacementLogCustodyEvent.ownerReturned:
        final n = owner == null ? 0 : await _store.unlockOwner(owner);
        return PlacementLogCustodyOutcome(
          event: event,
          locked: 0,
          resumed: n,
          unsyncedDestroyed: 0,
        );
      case PlacementLogCustodyEvent.explicitSignOutConfirmed:
        if (owner == null || !userConfirmedLoss) {
          // Without confirmation, fall back to the non-destructive lock.
          final n = owner == null ? 0 : await _store.lockOwner(owner);
          return PlacementLogCustodyOutcome(
            event: event,
            locked: n,
            resumed: 0,
            unsyncedDestroyed: 0,
          );
        }
        final lost = await _store.purgeOwner(owner);
        return PlacementLogCustodyOutcome(
          event: event,
          locked: 0,
          resumed: 0,
          unsyncedDestroyed: lost,
        );
      case PlacementLogCustodyEvent.deviceRevoked:
        final lost = await _store.purgeAll();
        return PlacementLogCustodyOutcome(
          event: event,
          locked: 0,
          resumed: 0,
          unsyncedDestroyed: lost,
        );
    }
  }
}

/// Learner-facing loss statement (US-92.7: "nothing is shown as saved that
/// is not"). Wording follows the spec UX copy style.
String placementLogLossMessage(int unsyncedDestroyed) {
  if (unsyncedDestroyed <= 0) {
    return 'All your placement log entries had already reached the school.';
  }
  final noun = unsyncedDestroyed == 1 ? 'entry was' : 'entries were';
  return '$unsyncedDestroyed placement log $noun saved only on this phone and '
      'did not reach the school. They are lost. Tell your coordinator so '
      'the missing days can be reviewed.';
}

/// Message for entries authored on another (lost) phone: this device cannot
/// see them and must not imply they exist.
const String placementLogOtherDeviceNotice =
    'Entries saved only on another phone are not shown here. If that phone '
    'was lost before it sent them, they did not reach the school.';

/// Retry for an indeterminate send: the SAME operation id is replayed, so the
/// server answers with the same version or an explicit conflict (FR-015).
Future<bool> requeueIndeterminate(
  PlacementLogStore store,
  PlacementLogOwner owner,
  PlacementLogDraft draft,
  DateTime now,
) {
  final to = requireTransition(draft.state, PlacementLogState.pending);
  return store.transition(
    owner: owner,
    clientEntryId: draft.clientEntryId,
    expected: draft.state,
    next: draft.copyWith(state: to, updatedAt: now),
  );
}
