// US-42.8 (privacy officer): session replay and screen capture are off by
// default and allowlisted in the native app. Independent test: with default
// configuration no replay SDK is a dependency, nothing is captured or sent and
// seeded sensitive canaries never appear in any payload or signal.
import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/monitoring/sentry_privacy.dart';
import 'package:brightpath/core/session_replay/session_replay.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

final String _backendPolicy = File(
  '../../backend/src/session-replay/session-replay.policy.ts',
).readAsStringSync();

const List<String> _replaySdkPackages = <String>[
  'posthog_flutter',
  'smartlook',
  'uxcam',
  'flutter_uxcam',
  'logrocket',
  'fullstory_flutter',
  'hotjar',
  'openreplay',
  'datadog_session_replay',
  'sentry_session_replay',
];

class _RecordingSink implements ReplayCaptureSink {
  final List<ReplayCandidate> sent = <ReplayCandidate>[];
  @override
  void send(List<ReplayCandidate> events) => sent.addAll(events);
}

const Map<String, Object?> _canaryRecord = <String, Object?>{
  'title': 'help',
  'note': 'grade: 91 diagnosis: asthma device_fingerprint=fp-123',
};

const List<ReplayCandidate> _candidates = <ReplayCandidate>[
  ReplayCandidate(
    variant: 'NATIVE',
    surface: 'timetable_help',
    eventType: 'screen_view',
    contentKind: 'STATIC',
    record: <String, Object?>{'title': 'ok'},
  ),
  ReplayCandidate(
    variant: 'NATIVE',
    surface: 'login',
    eventType: 'screen_view',
    contentKind: 'INPUT',
    record: <String, Object?>{'password': 'canary-pw'},
  ),
  ReplayCandidate(
    variant: 'NATIVE',
    surface: 'timetable_help',
    eventType: 'keypress',
    contentKind: 'ACCESSIBILITY_INPUT',
    record: <String, Object?>{},
  ),
  ReplayCandidate(
    variant: 'NATIVE',
    surface: 'timetable_help',
    eventType: 'screen_view',
    contentKind: 'STATIC',
    record: _canaryRecord,
  ),
];

void main() {
  group('US-42.8 replay is off by default in the native app', () {
    test('pubspec declares no replay SDK dependency', () {
      final pubspec = File('pubspec.yaml').readAsStringSync();
      for (final name in _replaySdkPackages) {
        expect(
          pubspec,
          isNot(matches(RegExp('^\\s+$name\\s*:', multiLine: true))),
          reason: name,
        );
      }
    });

    test('the crash SDK keeps its own replay and screenshots pinned off', () {
      final privacy = File('lib/core/monitoring/sentry_privacy.dart')
          .readAsStringSync();
      expect(privacy, contains('options.attachScreenshot = false'));
      expect(privacy, contains('replay.sessionSampleRate = 0.0'));
      expect(privacy, contains('replay.onErrorSampleRate = 0.0'));
    });

    test('behaviour: applying the privacy options turns SDK replay and screenshots off', () {
      final options = SentryFlutterOptions()
        ..attachScreenshot = true
        ..replay.sessionSampleRate = 1.0
        ..replay.onErrorSampleRate = 1.0;
      applySentryPrivacyOptions(options);
      expect(options.attachScreenshot, isFalse);
      expect(options.replay.sessionSampleRate, 0.0);
      expect(options.replay.onErrorSampleRate, 0.0);
    });

    test('default configuration captures nothing and leaks no canary', () {
      final signals = <ReplaySignalDetail>[];
      final controller = SessionReplayController(onSignal: signals.add);
      for (final candidate in _candidates) {
        final result = controller.capture(candidate);
        expect(result.decision.capture, isFalse);
        expect(result.decision.reason, 'KILL_SWITCH');
      }
      expect(controller.queuedCount, 0);
      expect(controller.flush(), 0);
      expect(controller.killSwitchOn, isTrue);
      expect(controller.retentionDays, isNull);
      final serialized = jsonEncode(signals.map((s) => s.toJson()).toList());
      expect(
        serialized,
        isNot(matches(RegExp('canary-pw|fp-123|asthma|login'))),
      );
    });
  });

  group('US-42.8 allowlisted low-risk replay with consent and kill switch', () {
    const policy = ReplayPolicy(
      killSwitch: false,
      approvedInventories: <String>{'SESSION_REPLAY'},
      allowlistedSurfaces: <String>{'NATIVE:timetable_help'},
      excludedFields: <String>{},
      replayEventInventory: <String>{'screen_view'},
      retentionDays: 30,
    );

    test('only the allowlisted static surface is captured; nothing leaks', () {
      final sink = _RecordingSink();
      final signals = <ReplaySignalDetail>[];
      final controller = SessionReplayController(
        policy: policy,
        context: const ReplayContext(
          consent: ReplayConsent.granted,
          providerAvailable: true,
        ),
        sink: sink,
        onSignal: signals.add,
      );
      final results = _candidates.map(controller.capture).toList();
      expect(results.map((r) => r.decision.capture), [
        true,
        false,
        false,
        false,
      ]);
      expect(results.skip(1).map((r) => r.decision.reason), [
        'SURFACE_NOT_ALLOWLISTED',
        'EVENT_NOT_IN_INVENTORY',
        'SENSITIVE_CANARY',
      ]);
      expect(signals.map((s) => s.signal), [
        ReplayPrivacySignals.captureDenied,
        ReplayPrivacySignals.eventSchemaDenied,
        ReplayPrivacySignals.externalDisclosureDenied,
      ]);
      controller.withdrawConsent();
      expect(controller.flush(), 0);
      expect(sink.sent, isEmpty);
      final serialized = jsonEncode(signals.map((s) => s.toJson()).toList());
      expect(serialized, isNot(matches(RegExp('canary-pw|fp-123|asthma'))));
    });

    test(
      'every backend denial maps to a US-42.8 signal named by the backend',
      () {
        for (final reason in replayDenials) {
          expect(ReplayPrivacySignals.all, contains(signalForDenial(reason)));
        }
        for (final signal in ReplayPrivacySignals.all) {
          expect(_backendPolicy, contains("'$signal'"));
        }
      },
    );
  });
}
