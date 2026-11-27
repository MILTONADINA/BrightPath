// Feature 42 FR-019 / FR-020: native replay behaviour through the real
// SessionReplayController and policy.
import 'package:brightpath/core/session_replay/session_replay.dart';
import 'package:flutter_test/flutter_test.dart';

class _Sink implements ReplayCaptureSink {
  final List<ReplayCandidate> sent = <ReplayCandidate>[];
  @override
  void send(List<ReplayCandidate> events) => sent.addAll(events);
}

const ReplayPolicy _approved = ReplayPolicy(
  killSwitch: false,
  approvedInventories: <String>{'SESSION_REPLAY'},
  allowlistedSurfaces: <String>{'NATIVE:timetable_help'},
  excludedFields: <String>{'nickname'},
  replayEventInventory: <String>{'screen_view'},
  retentionDays: 7,
);

ReplayCandidate _view(
        [Map<String, Object?> record = const {'title': 'Help'},]) =>
    ReplayCandidate(
      variant: 'NATIVE',
      surface: 'timetable_help',
      eventType: 'screen_view',
      contentKind: 'STATIC',
      record: record,
    );

SessionReplayController _controller(_Sink sink,
        [ReplayPolicy policy = _approved,]) =>
    SessionReplayController(
      policy: policy,
      context: const ReplayContext(
        consent: ReplayConsent.granted,
        providerAvailable: true,
      ),
      sink: sink,
    );

void main() {
  test(
    'BP-SESSION-REPLAY-001 FR-019: replay is default off and outage, withdrawal and kill switch each stop capture',
    () {
      final off = SessionReplayController();
      expect(defaultReplayPolicy.killSwitch, isTrue);
      expect(off.capture(_view()).decision.reason, 'KILL_SWITCH');
      expect(off.queuedCount, 0);
      expect(off.flush(), 0);

      final sink = _Sink();
      final c = _controller(sink);
      expect(c.capture(_view()).decision.capture, isTrue);
      expect(
        c
            .capture(const ReplayCandidate(
              variant: 'NATIVE',
              surface: 'grades',
              eventType: 'screen_view',
              contentKind: 'STATIC',
              record: <String, Object?>{},
            ),)
            .decision
            .capture,
        isFalse,
      );
      expect(
        c.capture(_view(const {'a': 1})).decision.capture,
        isTrue,
      );
      c.setProviderAvailable(false);
      expect(c.capture(_view()).decision.reason, 'PROVIDER_UNAVAILABLE');
      c
        ..setProviderAvailable(true)
        ..withdrawConsent();
      expect(c.capture(_view()).decision.reason, 'NO_CONSENT');
      c
        ..grantConsent()
        ..kill();
      expect(c.capture(_view()).decision.reason, 'KILL_SWITCH');
      expect(sink.sent, isEmpty);
    },
  );

  test(
    'BP-SESSION-REPLAY-CAPTURE-001 FR-020: counters never enable replay, canaries are denied and withdrawal drops queued replay immediately',
    () {
      const counters = ReplayPolicy(
        killSwitch: false,
        approvedInventories: <String>{'OPERATIONAL_COUNTERS'},
        allowlistedSurfaces: <String>{},
        excludedFields: <String>{},
        replayEventInventory: <String>{},
        retentionDays: null,
      );
      expect(inventoryEnabled(counters, 'SESSION_REPLAY'), isFalse);
      expect(
        inventoryEnabled(counters, 'CRASH_DIAGNOSTICS', crashScrubProven: true),
        isFalse,
      );
      expect(
        _controller(_Sink(), counters).capture(_view()).decision.reason,
        'NOT_APPROVED',
      );

      final sink = _Sink();
      final c = _controller(sink);
      for (final canary in [
        {'grade': 'A-'},
        {'note': 'diagnosis: asthma'},
        {'device_fingerprint': 'abc'},
        {'src': '//# sourceMappingURL=main.js.map'},
      ]) {
        expect(c.capture(_view(canary)).decision.reason, 'SENSITIVE_CANARY');
      }
      expect(c.flush(), 0);
      c
        ..capture(_view())
        ..capture(_view());
      expect(c.queuedCount, 2);
      c.withdrawConsent();
      expect(c.queuedCount, 0);
      expect(c.flush(), 0);
      expect(sink.sent, isEmpty);
    },
  );
}
