import 'replay_vocabulary.dart';

/// Privacy signal: only the denial vocabulary, variant and inventory, never
/// the surface, event type, field names or payload that was denied.
class ReplaySignalDetail {
  const ReplaySignalDetail({
    required this.signal,
    required this.reason,
    required this.variant,
    required this.inventory,
    required this.action,
  });
  final String signal;
  final String reason;
  final String? variant;
  final String? inventory;

  /// `CAPTURE_DENIED` or `ENABLE_REFUSED`.
  final String action;

  Map<String, Object?> toJson() => <String, Object?>{
    'signal': signal,
    'reason': reason,
    'variant': variant,
    'inventory': inventory,
    'action': action,
  };
}

typedef ReplaySignalListener = void Function(ReplaySignalDetail detail);

/// Maps a denial to its US-42.8 signal.
String signalForDenial(String reason) {
  if (reason == 'SENSITIVE_CANARY') {
    return ReplayPrivacySignals.externalDisclosureDenied;
  }
  if (reason == 'EVENT_NOT_IN_INVENTORY') {
    return ReplayPrivacySignals.eventSchemaDenied;
  }
  return ReplayPrivacySignals.captureDenied;
}
