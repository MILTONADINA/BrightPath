/// Release gating and offline bounds for the native TVET placement log.
///
/// Both are deny-by-default:
/// - the journey flag is a compile-time `false`; it is not read from the
///   environment, a remote config or a role. Enabling it requires a TVET
///   release profile (spec "Release-profile gating"), an accepted native
///   session ADR (CLAUDE.md rule 3) and approved offline bounds.
/// - the bounds are undecided (spec open question 4, OWNER-UX-001-BUDGETS is
///   DECIDED-PENDING-EVIDENCE with no frozen number), so the unapproved bounds
///   refuse every save truthfully ("not saved") instead of guessing a number.
library;

/// The single switch for the whole native journey. Do not flip without the
/// three approvals named above; see .git/p5-stage notes for the record.
const bool kTvetPlacementLogEnabled = false;

/// Why the journey is unavailable, shown to the user verbatim.
const String kTvetPlacementLogDisabledReason =
    'Placement logs are not available in the app yet. Your school will tell '
    'you when they are. Use the web portal if your school has enabled it.';

final class PlacementLogBounds {
  const PlacementLogBounds({
    required this.maxUnsyncedPerOwner,
    required this.maxActivitiesChars,
    required this.maxSkillsChars,
    required this.approvalRef,
  });

  /// Hard cap on locally held, unacknowledged entries for one owner on this
  /// device. At the cap the save is refused and nothing is stored.
  final int maxUnsyncedPerOwner;
  final int maxActivitiesChars;
  final int maxSkillsChars;

  /// Identifier of the approved profile evidence these values came from;
  /// null means unapproved.
  final String? approvalRef;

  bool get isApproved => approvalRef != null && maxUnsyncedPerOwner > 0;

  /// The only bounds that exist today: refuse everything.
  static const PlacementLogBounds unapproved = PlacementLogBounds(
    maxUnsyncedPerOwner: 0,
    maxActivitiesChars: 0,
    maxSkillsChars: 0,
    approvalRef: null,
  );
}

/// Typed local refusal codes. These never carry learner content.
abstract final class PlacementLogRefusal {
  static const journeyDisabled = 'TVET_PLACEMENT_LOG.JOURNEY_DISABLED';
  static const boundsUnapproved = 'TVET_PLACEMENT_LOG.BOUNDS_UNAPPROVED';
  static const capacityReached = 'TVET_PLACEMENT_LOG.CAPACITY_REACHED';
  static const contentInvalid = 'TVET_PLACEMENT_LOG.CONTENT_INVALID';
  static const ownerUnavailable = 'TVET_PLACEMENT_LOG.OWNER_UNAVAILABLE';
  static const storageFailed = 'TVET_PLACEMENT_LOG.STORAGE_FAILED';
  static const syncDisabled = 'TVET_PLACEMENT_LOG.SYNC_DISABLED';
  static const notOwner = 'TVET_PLACEMENT_LOG.NOT_OWNER';
}

/// Raised when a save is refused. `saved` is always false: the UI states
/// that nothing was stored (spec UX "storage-full message").
final class PlacementLogRefused implements Exception {
  const PlacementLogRefused(this.code);
  final String code;
  bool get saved => false;

  @override
  String toString() => 'PlacementLogRefused($code)';
}
