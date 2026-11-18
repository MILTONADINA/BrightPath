import 'dart:convert';

import 'replay_vocabulary.dart';

/// Feature 42 FR-019 / FR-020: native replay policy and decision.
///
/// Replay has its OWN event inventory, retention value and kill switch,
/// separate from operational counters and from crash diagnostics
/// (`core/monitoring`, whose Sentry options already pin replay sample rates
/// to zero and screenshots off). Approving counters never enables crash
/// payloads or replay. The default policy captures nothing.
class ReplayPolicy {
  const ReplayPolicy({
    required this.killSwitch,
    required this.approvedInventories,
    required this.allowlistedSurfaces,
    required this.excludedFields,
    required this.replayEventInventory,
    required this.retentionDays,
  });

  /// Replay's own kill switch; ON (true) by default.
  final bool killSwitch;

  /// Inventories separately approved; each is independent.
  final Set<String> approvedInventories;

  /// Allowlisted low-risk surfaces, keyed `VARIANT:surface`. Empty by default.
  final Set<String> allowlistedSurfaces;

  /// Field names never captured even on an allowlisted surface.
  final Set<String> excludedFields;

  /// Replay's own event inventory (event type names). Empty by default.
  final Set<String> replayEventInventory;

  /// Replay's own retention; null means none approved.
  final int? retentionDays;

  ReplayPolicy withKillSwitch() => ReplayPolicy(
    killSwitch: true,
    approvedInventories: approvedInventories,
    allowlistedSurfaces: allowlistedSurfaces,
    excludedFields: excludedFields,
    replayEventInventory: replayEventInventory,
    retentionDays: retentionDays,
  );
}

/// Default: kill switch on, nothing approved, no retention.
const ReplayPolicy defaultReplayPolicy = ReplayPolicy(
  killSwitch: true,
  approvedInventories: <String>{},
  allowlistedSurfaces: <String>{},
  excludedFields: <String>{},
  replayEventInventory: <String>{},
  retentionDays: null,
);

/// Consent states; mirrors backend `ReplayContext.consent`.
enum ReplayConsent { granted, withdrawn, unknown }

class ReplayContext {
  const ReplayContext({required this.consent, required this.providerAvailable});
  final ReplayConsent consent;
  final bool providerAvailable;
}

const ReplayContext defaultReplayContext = ReplayContext(
  consent: ReplayConsent.unknown,
  providerAvailable: false,
);

class ReplayCandidate {
  const ReplayCandidate({
    required this.variant,
    required this.surface,
    required this.eventType,
    required this.contentKind,
    required this.record,
  });
  final String variant;
  final String surface;
  final String eventType;
  final String contentKind;
  final Map<String, Object?> record;
}

/// `capture == true` has a null [reason]; a denial always names one of
/// [replayDenials].
class ReplayDecision {
  const ReplayDecision.capture() : capture = true, reason = null;
  const ReplayDecision.deny(String this.reason) : capture = false;
  final bool capture;
  final String? reason;
}

/// Same rule as the backend: canary pattern or an always-excluded JSON key.
bool containsSensitiveCanary(Object? payload) {
  String text;
  try {
    text = payload is String ? payload : jsonEncode(payload);
  } on Object {
    return true; // Unserializable payloads are refused, never partially sent.
  }
  if (canaryPatterns.any((p) => p.hasMatch(text))) return true;
  final excluded = alwaysExcludedReplayFields.toSet();
  for (final match in RegExp(r'"([^"]+)"\s*:').allMatches(text)) {
    if (excluded.contains(match.group(1)!.toLowerCase())) return true;
  }
  return false;
}

/// Drop excluded fields (policy + always-excluded) from a flat record.
Map<String, Object?> redactReplayFields(
  ReplayPolicy policy,
  Map<String, Object?> record,
) {
  final excluded = <String>{
    ...alwaysExcludedReplayFields,
    ...policy.excludedFields,
  }.map((f) => f.toLowerCase()).toSet();
  return Map<String, Object?>.unmodifiable(<String, Object?>{
    for (final entry in record.entries)
      if (!excluded.contains(entry.key.toLowerCase())) entry.key: entry.value,
  });
}

/// Backend `decideReplayCapture` order, with the surface-only denials
/// (EVENT_NOT_IN_INVENTORY, CONTENT_EXCLUDED) after the allowlist and before
/// the canary scrub. The RAW record is checked, so a canary in a field that
/// redaction would drop still denies the whole event.
ReplayDecision decideSurfaceReplayCapture(
  ReplayPolicy policy,
  ReplayContext context,
  ReplayCandidate candidate,
) {
  if (policy.killSwitch) return const ReplayDecision.deny('KILL_SWITCH');
  if (!policy.approvedInventories.contains('SESSION_REPLAY')) {
    return const ReplayDecision.deny('NOT_APPROVED');
  }
  final retention = policy.retentionDays;
  if (retention == null || retention < 1) {
    return const ReplayDecision.deny('NO_RETENTION');
  }
  if (context.consent != ReplayConsent.granted) {
    return const ReplayDecision.deny('NO_CONSENT');
  }
  if (!context.providerAvailable) {
    return const ReplayDecision.deny('PROVIDER_UNAVAILABLE');
  }
  final key = replaySurfaceKey(candidate.variant, candidate.surface);
  if (!policy.allowlistedSurfaces.contains(key)) {
    return const ReplayDecision.deny('SURFACE_NOT_ALLOWLISTED');
  }
  if (!policy.replayEventInventory.contains(candidate.eventType)) {
    return const ReplayDecision.deny('EVENT_NOT_IN_INVENTORY');
  }
  // Unknown kinds are denied: only the literal STATIC member is eligible.
  if (candidate.contentKind != replayContentKinds.first) {
    return const ReplayDecision.deny('CONTENT_EXCLUDED');
  }
  if (containsSensitiveCanary(candidate.record)) {
    return const ReplayDecision.deny('SENSITIVE_CANARY');
  }
  return const ReplayDecision.capture();
}

/// Inventory independence: approving one inventory never implies another.
/// Crash diagnostics additionally require the seeded-canary scrub proof.
bool inventoryEnabled(
  ReplayPolicy policy,
  String inventory, {
  bool crashScrubProven = false,
}) {
  if (policy.killSwitch && inventory != 'OPERATIONAL_COUNTERS') return false;
  if (!policy.approvedInventories.contains(inventory)) return false;
  return inventory != 'CRASH_DIAGNOSTICS' || crashScrubProven;
}
