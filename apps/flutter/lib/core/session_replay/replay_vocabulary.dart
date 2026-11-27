/// Feature 42 FR-019 / FR-020 / US-42.8 (BP-SESSION-REPLAY-001,
/// BP-SESSION-REPLAY-CAPTURE-001): native copy of the session-replay
/// vocabulary.
///
/// The backend policy (`backend/src/session-replay/session-replay.policy.ts`)
/// is the source of truth. Flutter cannot import it, so every list here is a
/// literal copy and the row-named tests under
/// `test/core/session_replay/` read the backend file and fail on drift.
library;

/// Mirrors backend `REPLAY_VARIANTS`.
const List<String> replayVariants = <String>['WEB', 'NATIVE'];

/// Mirrors backend `TELEMETRY_INVENTORIES`.
const List<String> telemetryInventories = <String>[
  'OPERATIONAL_COUNTERS',
  'CRASH_DIAGNOSTICS',
  'SESSION_REPLAY',
];

/// Mirrors backend `REPLAY_DENIALS`.
const List<String> replayDenials = <String>[
  'KILL_SWITCH',
  'NOT_APPROVED',
  'NO_RETENTION',
  'NO_CONSENT',
  'PROVIDER_UNAVAILABLE',
  'SURFACE_NOT_ALLOWLISTED',
  'EVENT_NOT_IN_INVENTORY',
  'CONTENT_EXCLUDED',
  'SENSITIVE_CANARY',
];

/// Mirrors backend `REPLAY_CONTENT_KINDS`; only STATIC is eligible.
const List<String> replayContentKinds = <String>[
  'STATIC',
  'INPUT',
  'DYNAMIC_CONTENT',
  'ACCESSIBILITY_INPUT',
];

/// Mirrors backend `REPLAY_PRIVACY_SIGNALS`; a signal never carries the
/// denied payload.
abstract final class ReplayPrivacySignals {
  static const String captureDenied = 'privacy_capture_denied';
  static const String eventSchemaDenied = 'event_schema_denied';
  static const String externalDisclosureDenied = 'external_disclosure_denied';
  static const List<String> all = <String>[
    captureDenied,
    eventSchemaDenied,
    externalDisclosureDenied,
  ];
}

/// Mirrors backend `ALWAYS_EXCLUDED_REPLAY_FIELDS`.
const List<String> alwaysExcludedReplayFields = <String>[
  'password',
  'totp',
  'otp',
  'token',
  'access_token',
  'refresh_token',
  'authorization',
  'cookie',
  'csrf',
  'grade',
  'score',
  'health',
  'diagnosis',
  'allergy',
  'device_fingerprint',
  'source_map',
];

/// Backend `CANARY_PATTERNS` sources, verbatim and in order. Flags: `i` maps
/// to `caseSensitive: false`, `m` to `multiLine: true`.
const List<String> canaryPatternSources = <String>[
  r'\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b',
  r'\bsb[ar]?_[A-Za-z0-9]{10,}\b',
  r'__Host-bp_session=',
  r'\bx-bp-csrf\b',
  r'\b(grade|score|diagnosis|allergy|medication)\s*[:=]',
  r'\bdevice[_-]?fingerprint\b',
  r'\/\/[#@]\s*sourceMappingURL=',
  r'''\.map\b["']?\s*$''',
];

/// Flags per [canaryPatternSources] entry, same order as the backend.
const List<String> canaryPatternFlags = <String>[
  '',
  '',
  'i',
  'i',
  'i',
  'i',
  '',
  'm',
];

/// Compiled canary patterns.
final List<RegExp> canaryPatterns = List<RegExp>.unmodifiable(
  List<RegExp>.generate(
    canaryPatternSources.length,
    (i) => RegExp(
      canaryPatternSources[i],
      caseSensitive: !canaryPatternFlags[i].contains('i'),
      multiLine: canaryPatternFlags[i].contains('m'),
    ),
  ),
);

/// Mirrors backend `replaySurfaceKey`.
String replaySurfaceKey(String variant, String surface) => '$variant:$surface';
