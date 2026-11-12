/// Local intent states for a learner placement log entry (feature 92 FR-014,
/// US-92.7; spec "Security, Privacy & Offline"):
/// `draft -> locally_saved -> pending -> sent -> committed|conflicted|rejected|indeterminate`.
///
/// `locked` is the custody state an involuntary sign-out puts unsynced intent
/// into: it is neither sent nor purged until the same owner returns or an
/// explicit, approved custody purge runs. No state here means "verified": a
/// committed entry is still only a learner claim until a supervisor attests
/// the exact version online (FR-007/FR-008).
library;

enum PlacementLogState {
  draft('draft'),
  locallySaved('locally_saved'),
  pending('pending'),
  sent('sent'),
  committed('committed'),
  conflicted('conflicted'),
  rejected('rejected'),
  indeterminate('indeterminate'),
  locked('locked');

  const PlacementLogState(this.wire);

  /// Stable string persisted in SQLite; never renumbered.
  final String wire;

  static PlacementLogState fromWire(String value) {
    for (final s in values) {
      if (s.wire == value) return s;
    }
    // An unknown persisted value is never promoted to a success state.
    return PlacementLogState.indeterminate;
  }

  /// True while the server has not acknowledged this exact version, i.e. the
  /// entry is still at risk if the phone is lost (explicit RPO).
  bool get isUnsynced => this != PlacementLogState.committed;

  /// Only these states may be handed to the sync port.
  bool get isSendable => this == PlacementLogState.pending;

  /// The learner may still change content only before anything left the phone.
  bool get isEditable =>
      this == PlacementLogState.draft || this == PlacementLogState.locallySaved;

  /// States that need a human decision (reload, correct, or ask support).
  bool get needsAttention =>
      this == PlacementLogState.conflicted ||
      this == PlacementLogState.rejected ||
      this == PlacementLogState.indeterminate;
}

const Map<PlacementLogState, Set<PlacementLogState>> _allowed = {
  PlacementLogState.draft: {PlacementLogState.locallySaved},
  PlacementLogState.locallySaved: {
    PlacementLogState.pending,
    PlacementLogState.locked,
  },
  PlacementLogState.pending: {PlacementLogState.sent, PlacementLogState.locked},
  // `sent` resolves only from the server answer; a lost answer is
  // indeterminate, never committed.
  PlacementLogState.sent: {
    PlacementLogState.committed,
    PlacementLogState.conflicted,
    PlacementLogState.rejected,
    PlacementLogState.indeterminate,
  },
  // Retrying an indeterminate send replays the SAME operation id, so the
  // server returns the same version or an explicit conflict (FR-015).
  PlacementLogState.indeterminate: {
    PlacementLogState.pending,
    PlacementLogState.locked,
  },
  PlacementLogState.locked: {PlacementLogState.pending},
  PlacementLogState.committed: {},
  PlacementLogState.conflicted: {},
  PlacementLogState.rejected: {},
};

/// Thrown for any transition the table above does not allow.
final class PlacementLogTransitionError extends StateError {
  PlacementLogTransitionError(PlacementLogState from, PlacementLogState to)
    : super('Placement log entry cannot move from ${from.wire} to ${to.wire}.');
}

PlacementLogState requireTransition(
  PlacementLogState from,
  PlacementLogState to,
) {
  if (!(_allowed[from]?.contains(to) ?? false)) {
    throw PlacementLogTransitionError(from, to);
  }
  return to;
}
