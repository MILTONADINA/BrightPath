/// Why an authored mutation was refused BEFORE any "saved" or "queued" UI
/// (FR-007, FR-008). A refusal never leaves a partial intent behind.
enum IntentRefusalReason {
  /// The native release profile does not admit this operation (deny by
  /// default while the session-custody ADR is pending).
  releaseProfileDisabled,

  /// The caller named something that is not a catalogue operation id.
  unknownOperation,

  /// The caller named a bare table instead of a catalogue operation.
  arbitraryTable,

  /// The payload carried a table/action/route envelope or a server-owned
  /// scope field.
  actionEnvelope,

  /// A credential-shaped key or value was present; nothing was stored.
  credentialField,

  /// A member is outside the operation's allowlist or has an unsupported type.
  unsupportedPayload,

  /// A member the operation requires is missing.
  missingRequiredField,

  /// The record id or a dependency id is not a canonical UUID.
  invalidIdentifier,

  /// Principal, tenant or school is not known yet.
  missingScope,

  /// A dependency names no intent in this partition.
  unknownDependency,

  /// The payload sealing key is unavailable or failed.
  sealUnavailable,

  /// The local database refused the atomic write (for example storage full).
  storageFailure,

  /// No current offline capture lease admits this capture: none was issued,
  /// it expired, it belongs to another session generation, or a clock
  /// rollback locked it (ADR-012 section 6, F12).
  captureLeaseUnavailable,
}

final class IntentRefusal implements Exception {
  final IntentRefusalReason reason;

  /// Diagnostic only: names a key or operation, never a payload value.
  final String detail;

  const IntentRefusal(this.reason, [this.detail = '']);

  /// Plain-language copy for the save surface. It never claims the work was
  /// saved, because nothing was retained.
  String get userMessage => switch (reason) {
        IntentRefusalReason.releaseProfileDisabled =>
          'Offline saving is not enabled for this task in this release. '
              'Nothing was saved.',
        IntentRefusalReason.missingScope =>
          'Your account and school are still loading. Nothing was saved; '
              'please try again.',
        IntentRefusalReason.sealUnavailable =>
          'Secure on-device storage is unavailable, so this could not be '
              'saved. Nothing was saved.',
        IntentRefusalReason.storageFailure =>
          'This device could not store the change (storage may be full). '
              'Nothing was saved.',
        IntentRefusalReason.captureLeaseUnavailable =>
          'Offline saving is paused until this device reconnects and '
              'confirms your access. Nothing was saved.',
        IntentRefusalReason.credentialField ||
        IntentRefusalReason.actionEnvelope ||
        IntentRefusalReason.arbitraryTable ||
        IntentRefusalReason.unknownOperation =>
          'This change is not a supported offline action. Nothing was saved.',
        _ => 'This change could not be prepared for saving. Reload and try '
            'again. Nothing was saved.',
      };

  @override
  String toString() =>
      'IntentRefusal(${reason.name}${detail.isEmpty ? '' : ': $detail'})';
}
