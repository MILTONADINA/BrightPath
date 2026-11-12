/// Feature 39 FR-002 / Screen Requirements (native): user-facing offline copy.
/// Local intent is always labelled local/pending and never as saved on the
/// server; device loss before upload is stated as an explicit RPO limit.
library;

/// Device-loss recovery-point statement shown wherever local pending work is
/// listed. Used when the journey envelope does not supply its own wording.
const String kDeviceLossRpoStatement =
    'These changes are only on this device until they upload. If the device '
    'is lost, reset or signed out first, they cannot be recovered.';

/// Explicit offline state for anything outside an admitted envelope.
const String kExplicitOfflineMessage =
    'You are offline. This is not available offline and nothing was saved.';

/// Locked state after revocation, window expiry or a refused legacy replay.
const String kLockedMessage =
    'Locked. Reconnect and sign in again; this change was kept on this device '
    'and was not sent.';

/// "2 attendance marks waiting to upload" — local intent is pending, never
/// "saved" (Screen Requirements).
String pendingUploadLabel(int count, {String noun = 'change'}) {
  final plural = count == 1 ? noun : '${noun}s';
  return '$count $plural waiting to upload';
}

/// Lock reason recorded on a generic table operation that no admitted profile
/// enables (FR-003 / FR-010). Starts with a stable prefix so the pending list
/// can recognise it and offer the recovery action.
const String kLegacyReplayLockedPrefix = 'LOCKED_LEGACY_SYNC:';

String legacyReplayLockedReason(String table, String type) =>
    '$kLegacyReplayLockedPrefix $type on "$table" is not a typed operation in '
    'the admitted release profile, so it was not sent. Copy the details and '
    'ask your administrator; nothing was deleted.';
