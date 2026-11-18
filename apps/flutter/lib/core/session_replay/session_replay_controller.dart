import 'replay_policy.dart';
import 'replay_signals.dart';
import 'replay_vocabulary.dart';

export 'replay_signals.dart';

// Feature 42 FR-019 / FR-020 / US-42.8: native session-replay controller.
//
// Default OFF. This library depends on no replay SDK, opens no socket and
// makes no HTTP request. The only way anything leaves the device is a
// [ReplayCaptureSink] handed in by a caller, and no replay provider is
// approved, so the app ships no sink implementation: without a sink the
// provider counts as unavailable and every event is denied.
//
// Every capture and flush re-evaluates the CURRENT policy and context, so a
// withdrawal, kill switch or outage known at flush time sends nothing;
// [withdrawConsent] and [kill] drop queued replay at once. Operational
// counters and crash diagnostics are untouched by this controller.

/// Bounded so a misbehaving screen can never grow memory without limit.
const int replayQueueLimit = 100;

/// Capture sink contract. Intentionally has NO implementation in the app: a
/// provider adapter may only be added after a replay provider is approved.
abstract interface class ReplayCaptureSink {
  void send(List<ReplayCandidate> events);
}

class ReplayCaptureResult {
  const ReplayCaptureResult(this.decision, {required this.queued});
  final ReplayDecision decision;
  final bool queued;
}

class SessionReplayController {
  SessionReplayController({
    ReplayPolicy policy = defaultReplayPolicy,
    ReplayContext context = defaultReplayContext,
    ReplayCaptureSink? sink,
    ReplaySignalListener? onSignal,
    bool crashScrubProven = false,
  }) : _policy = policy,
       _context = context,
       _sink = sink,
       _onSignal = onSignal,
       _crashScrubProven = crashScrubProven;

  ReplayPolicy _policy;
  ReplayContext _context;
  final ReplayCaptureSink? _sink;
  final ReplaySignalListener? _onSignal;
  final bool _crashScrubProven;
  List<ReplayCandidate> _queue = <ReplayCandidate>[];

  int get queuedCount => _queue.length;
  bool get killSwitchOn => _policy.killSwitch;
  int? get retentionDays => _policy.retentionDays;

  /// No sink means the provider is unavailable.
  ReplayContext get _effective => ReplayContext(
    consent: _context.consent,
    providerAvailable: _context.providerAvailable && _sink != null,
  );

  void _emit(String reason, String? variant, String? inventory, String action) {
    final listener = _onSignal;
    if (listener == null) return;
    try {
      listener(
        ReplaySignalDetail(
          signal: action == 'ENABLE_REFUSED'
              ? ReplayPrivacySignals.captureDenied
              : signalForDenial(reason),
          reason: reason,
          variant: variant,
          inventory: inventory,
          action: action,
        ),
      );
    } on Object {
      // A failing listener must never turn a denial into a capture.
    }
  }

  /// Decide one candidate; an admitted event is redacted and queued.
  ReplayCaptureResult capture(ReplayCandidate candidate) {
    final decision = decideSurfaceReplayCapture(_policy, _effective, candidate);
    if (!decision.capture) {
      _emit(decision.reason!, candidate.variant, null, 'CAPTURE_DENIED');
      return ReplayCaptureResult(decision, queued: false);
    }
    if (_queue.length >= replayQueueLimit) {
      return ReplayCaptureResult(decision, queued: false);
    }
    _queue.add(
      ReplayCandidate(
        variant: candidate.variant,
        surface: candidate.surface,
        eventType: candidate.eventType,
        contentKind: candidate.contentKind,
        record: redactReplayFields(_policy, candidate.record),
      ),
    );
    return ReplayCaptureResult(decision, queued: true);
  }

  /// Enable attempt for any inventory; approval is never borrowed. A refusal
  /// emits `privacy_capture_denied` with action ENABLE_REFUSED for audit.
  bool requestInventory(String inventory) {
    final enabled = inventoryEnabled(
      _policy,
      inventory,
      crashScrubProven: _crashScrubProven,
    );
    if (!enabled) {
      final reason = _policy.killSwitch && inventory != 'OPERATIONAL_COUNTERS'
          ? 'KILL_SWITCH'
          : 'NOT_APPROVED';
      _emit(reason, null, inventory, 'ENABLE_REFUSED');
    }
    return enabled;
  }

  void grantConsent() => _context = ReplayContext(
    consent: ReplayConsent.granted,
    providerAvailable: _context.providerAvailable,
  );

  /// Known withdrawal: replay stops and queued replay is dropped at once.
  void withdrawConsent() {
    _context = ReplayContext(
      consent: ReplayConsent.withdrawn,
      providerAvailable: _context.providerAvailable,
    );
    _queue = <ReplayCandidate>[];
  }

  /// Replay's own kill switch; it never touches counters or crash reports.
  void kill() {
    _policy = _policy.withKillSwitch();
    _queue = <ReplayCandidate>[];
  }

  void setProviderAvailable(bool available) => _context = ReplayContext(
    consent: _context.consent,
    providerAvailable: available,
  );

  /// Empties the queue and hands only still-admissible events to the sink.
  /// Returns the number sent; zero whenever no sink exists.
  int flush() {
    final pending = _queue;
    _queue = <ReplayCandidate>[];
    final context = _effective;
    final admissible = pending
        .where((e) => decideSurfaceReplayCapture(_policy, context, e).capture)
        .toList(growable: false);
    final sink = _sink;
    if (sink == null || admissible.isEmpty) return 0;
    sink.send(admissible);
    return admissible.length;
  }
}
