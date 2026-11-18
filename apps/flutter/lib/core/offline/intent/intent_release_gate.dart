import 'intent_catalogue.dart';

/// Native offline release-profile gate for typed intents (FR-006, FR-029).
///
/// Deny by default: the native release profile stays disabled until the
/// session-custody threat model/ADR is accepted (CLAUDE.md rule 3), so the
/// production provider is [IntentReleaseGate.disabled] and no intent can be
/// authored or dispatched. An admitting gate is constructed only from an
/// approved profile; there is no flag, environment variable or debug switch
/// that enables it.
final class IntentReleaseGate {
  /// Offline release profile version the admitted set comes from; null while
  /// no profile is approved.
  final int? profileVersion;
  final Set<IntentOperationId> _admitted;

  const IntentReleaseGate.disabled()
      : profileVersion = null,
        _admitted = const {};

  /// An approved profile listing exactly [admitted] operations.
  IntentReleaseGate.fromApprovedProfile({
    required int this.profileVersion,
    required Set<IntentOperationId> admitted,
  }) : _admitted = Set.unmodifiable(admitted);

  bool get anyAdmitted => _admitted.isNotEmpty;

  bool admits(IntentOperationId operation) => _admitted.contains(operation);
}
