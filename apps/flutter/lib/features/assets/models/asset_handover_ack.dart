/// US-58.2 recipient acknowledgement states shown on the native screen.
enum HandoverAckStatus {
  /// Ready to acknowledge (handover is awaiting acknowledgement).
  awaiting,

  /// Request in flight.
  submitting,

  /// Server confirmed (first acknowledgement or a replay of the same one).
  acknowledged,

  /// The response was lost or the network failed mid-request. The same
  /// intent id is reused on retry so the server reconciles, never duplicates.
  indeterminate,

  /// ASSET.HANDOVER.EXPIRED (410).
  expired,

  /// ASSET.HANDOVER.CONFLICT (409): custody moved on.
  conflict,

  /// ASSET.HANDOVER.NOT_RECIPIENT (403).
  notRecipient,

  /// RELEASE.OPERATION.DISABLED or release authority unavailable.
  disabled,

  /// Any other refusal; nothing is assumed applied.
  failed,
}

/// Outcome of one acknowledgement call through the repository.
class HandoverAckOutcome {
  const HandoverAckOutcome(this.status, {this.code});

  final HandoverAckStatus status;

  /// Server error code when the server refused (discriminated by code, never
  /// by HTTP status).
  final String? code;
}

/// User-facing copy per state.
String handoverAckMessage(HandoverAckStatus status) {
  switch (status) {
    case HandoverAckStatus.awaiting:
      return 'Awaiting acknowledgement';
    case HandoverAckStatus.submitting:
      return 'Sending acknowledgement';
    case HandoverAckStatus.acknowledged:
      return 'Acknowledged';
    case HandoverAckStatus.indeterminate:
      return 'Not confirmed yet. Retry sends the same acknowledgement, so it '
          'cannot be counted twice.';
    case HandoverAckStatus.expired:
      return 'Expired - ask the asset officer for a new handover';
    case HandoverAckStatus.conflict:
      return 'Conflict - this asset is no longer reserved for you';
    case HandoverAckStatus.notRecipient:
      return 'This handover is addressed to someone else';
    case HandoverAckStatus.disabled:
      return 'Not available in this release';
    case HandoverAckStatus.failed:
      return 'Could not acknowledge. Nothing was recorded.';
  }
}
