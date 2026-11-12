// FR-020 (BP-SESSION-REPLAY-CAPTURE-001; ACs BP-SESSION-REPLAY-CAPTURE-AC-001,
// BP-BLUEPRINT-0433-R04-AC-001, -0455-R04-AC-001, -0456-R03-AC-001): native
// replay captures only an allowlisted surface under its own inventory,
// retention and kill switch; counters never enable crash payloads or replay;
// canaries are denied; withdrawal stops queued replay. Canary patterns mirror
// the backend CANARY_PATTERNS.
import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/session_replay/session_replay.dart';
import 'package:flutter_test/flutter_test.dart';

final String _backendPolicy = File(
  '../../backend/src/session-replay/session-replay.policy.ts',
).readAsStringSync();

/// (source, flags) of each backend CANARY_PATTERNS literal, in order.
List<(String, String)> _backendCanaries() {
  final block = RegExp(
    r'export const CANARY_PATTERNS[^=]*=\s*\[([\s\S]*?)\n\];',
  ).firstMatch(_backendPolicy);
  if (block == null) throw StateError('CANARY_PATTERNS not found');
  return block
      .group(1)!
      .split('\n')
      .map((l) => l.trim().replaceFirst(RegExp(r',\s*(//.*)?$'), ''))
      .where((l) => l.startsWith('/'))
      .map((l) {
        final end = l.lastIndexOf('/');
        return (l.substring(1, end), l.substring(end + 1));
      })
      .toList();
}

class _RecordingSink implements ReplayCaptureSink {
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

ReplayCandidate _view([
  Map<String, Object?> record = const {'title': 'Help'},
]) => ReplayCandidate(
  variant: 'NATIVE',
  surface: 'timetable_help',
  eventType: 'screen_view',
  contentKind: 'STATIC',
  record: record,
);

({SessionReplayController c, _RecordingSink sink, List<ReplaySignalDetail> sig})
_harness([ReplayPolicy policy = _approved]) {
  final sink = _RecordingSink();
  final signals = <ReplaySignalDetail>[];
  final c = SessionReplayController(
    policy: policy,
    context: const ReplayContext(
      consent: ReplayConsent.granted,
      providerAvailable: true,
    ),
    sink: sink,
    onSignal: signals.add,
  );
  return (c: c, sink: sink, sig: signals);
}

void main() {
  test('FR-020 canary sources and flags mirror the backend, in order', () {
    final backend = _backendCanaries();
    expect(canaryPatternSources, backend.map((e) => e.$1).toList());
    expect(canaryPatternFlags, backend.map((e) => e.$2).toList());
  });

  group('FR-020 inventories are independent', () {
    test('approving operational counters never enables crash or replay', () {
      const counters = ReplayPolicy(
        killSwitch: false,
        approvedInventories: <String>{'OPERATIONAL_COUNTERS'},
        allowlistedSurfaces: <String>{},
        excludedFields: <String>{},
        replayEventInventory: <String>{},
        retentionDays: null,
      );
      expect(inventoryEnabled(counters, 'OPERATIONAL_COUNTERS'), isTrue);
      expect(
        inventoryEnabled(counters, 'CRASH_DIAGNOSTICS', crashScrubProven: true),
        isFalse,
      );
      expect(inventoryEnabled(counters, 'SESSION_REPLAY'), isFalse);
      final h = _harness(counters);
      expect(h.c.requestInventory('SESSION_REPLAY'), isFalse);
      expect(h.c.requestInventory('CRASH_DIAGNOSTICS'), isFalse);
      expect(
        h.sig.map((s) => s.signal),
        everyElement(ReplayPrivacySignals.captureDenied),
      );
      expect(h.sig.map((s) => s.action), everyElement('ENABLE_REFUSED'));
      expect(h.c.capture(_view()).decision.reason, 'NOT_APPROVED');
    });

    test('replay needs its own retention value', () {
      const noRetention = ReplayPolicy(
        killSwitch: false,
        approvedInventories: <String>{'SESSION_REPLAY'},
        allowlistedSurfaces: <String>{'NATIVE:timetable_help'},
        excludedFields: <String>{},
        replayEventInventory: <String>{'screen_view'},
        retentionDays: 0,
      );
      expect(
        _harness(noRetention).c.capture(_view()).decision.reason,
        'NO_RETENTION',
      );
    });

    test(
      'a non-inventory event emits event_schema_denied without its name',
      () {
        final h = _harness();
        h.c.capture(
          const ReplayCandidate(
            variant: 'NATIVE',
            surface: 'timetable_help',
            eventType: 'secret_event_name',
            contentKind: 'STATIC',
            record: <String, Object?>{},
          ),
        );
        expect(h.sig.single.signal, ReplayPrivacySignals.eventSchemaDenied);
        expect(
          jsonEncode(h.sig.map((s) => s.toJson()).toList()),
          isNot(contains('secret_event_name')),
        );
      },
    );
  });

  group('FR-020 canaries and withdrawal', () {
    final jwt = [
      'ey',
      'JhbGciOiJIUzI1NiJ9',
      '.',
      'ey',
      'JzdWIiOiIxMjM0NTY3ODkwIn0',
      '.',
      'c2lnbmF0dXJlLXZhbHVl',
    ].join();
    final canaries = <String, Map<String, Object?>>{
      'grade': {'grade': 'A-'},
      'grade text': {'note': 'student grade: 87'},
      'health': {'note': 'diagnosis: asthma'},
      'health field': {'allergy': 'peanut'},
      'device fingerprint': {'device_fingerprint': 'abc'},
      'source map': {'src': '//# sourceMappingURL=main.js.map'},
      'provider jwt': {'value': jwt},
      'session cookie': {'header': 'Cookie: __Host-bp_session=abc'},
    };
    for (final entry in canaries.entries) {
      test('${entry.key} canary is denied with external_disclosure_denied', () {
        expect(containsSensitiveCanary(entry.value), isTrue);
        final h = _harness();
        final result = h.c.capture(_view(entry.value));
        expect(result.decision.reason, 'SENSITIVE_CANARY');
        expect(h.c.flush(), 0);
        expect(h.sink.sent, isEmpty);
        expect(
          h.sig.single.signal,
          ReplayPrivacySignals.externalDisclosureDenied,
        );
        final serialized = jsonEncode(h.sig.map((s) => s.toJson()).toList());
        for (final value in entry.value.values) {
          expect(serialized, isNot(contains(value! as String)));
        }
      });
    }

    test('withdrawing consent with queued replay drops it immediately', () {
      final h = _harness();
      h.c
        ..capture(_view())
        ..capture(_view());
      expect(h.c.queuedCount, 2);
      h.c.withdrawConsent();
      expect(h.c.queuedCount, 0);
      expect(h.c.flush(), 0);
      expect(h.sink.sent, isEmpty);
    });

    test('kill switch drops queued replay; outage at flush sends nothing', () {
      final killed = _harness();
      killed.c
        ..capture(_view())
        ..kill();
      expect(killed.c.queuedCount, 0);
      final outage = _harness();
      outage.c
        ..capture(_view())
        ..setProviderAvailable(false);
      expect(outage.c.flush(), 0);
      expect(outage.sink.sent, isEmpty);
    });

    test('policy-excluded fields are redacted from an admitted event', () {
      final h = _harness();
      h.c.capture(_view(const {'title': 'ok', 'nickname': 'Ama'}));
      h.c.flush();
      expect(h.sink.sent.single.record, const {'title': 'ok'});
    });
  });
}
