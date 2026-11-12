// FR-019 (BP-SESSION-REPLAY-001 / AC BP-SESSION-REPLAY-CAPTURE-AC-001):
// native session replay is default off, depends on no replay SDK, makes no
// request and captures nothing outside the allowlist; the vocabulary mirrors
// backend/src/session-replay/session-replay.policy.ts.
import 'dart:io';

import 'package:brightpath/core/session_replay/session_replay.dart';
import 'package:flutter_test/flutter_test.dart';

final String _backendPolicy = File(
  '../../backend/src/session-replay/session-replay.policy.ts',
).readAsStringSync();

List<String> _backendList(String name) {
  final match = RegExp(
    'export const $name[^=]*=\\s*Object\\.freeze\\(\\[([\\s\\S]*?)\\]',
  ).firstMatch(_backendPolicy);
  if (match == null) throw StateError('backend list $name not found');
  return RegExp("'([^']+)'")
      .allMatches(match.group(1)!)
      .map((m) => m.group(1)!)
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
  excludedFields: <String>{},
  replayEventInventory: <String>{'screen_view'},
  retentionDays: 7,
);
const ReplayContext _granted = ReplayContext(
  consent: ReplayConsent.granted,
  providerAvailable: true,
);

ReplayCandidate _view({
  String variant = 'NATIVE',
  String surface = 'timetable_help',
  String eventType = 'screen_view',
  String contentKind = 'STATIC',
  Map<String, Object?> record = const <String, Object?>{'title': 'Help'},
}) => ReplayCandidate(
  variant: variant,
  surface: surface,
  eventType: eventType,
  contentKind: contentKind,
  record: record,
);

void main() {
  group('FR-019 vocabulary mirrors the backend policy', () {
    final copies = <String, List<String>>{
      'REPLAY_VARIANTS': replayVariants,
      'TELEMETRY_INVENTORIES': telemetryInventories,
      'REPLAY_DENIALS': replayDenials,
      'REPLAY_CONTENT_KINDS': replayContentKinds,
      'ALWAYS_EXCLUDED_REPLAY_FIELDS': alwaysExcludedReplayFields,
    };
    for (final entry in copies.entries) {
      test('${entry.key} has not drifted', () {
        expect(entry.value, _backendList(entry.key));
      });
    }
  });

  group('FR-019 replay is default off on the native variant', () {
    test('default policy: kill switch on, nothing approved, no retention', () {
      expect(defaultReplayPolicy.killSwitch, isTrue);
      expect(defaultReplayPolicy.approvedInventories, isEmpty);
      expect(defaultReplayPolicy.allowlistedSurfaces, isEmpty);
      expect(defaultReplayPolicy.replayEventInventory, isEmpty);
      expect(defaultReplayPolicy.retentionDays, isNull);
    });

    test('default controller captures and sends nothing', () {
      final controller = SessionReplayController();
      final result = controller.capture(_view());
      expect(result.decision.capture, isFalse);
      expect(result.decision.reason, 'KILL_SWITCH');
      expect(controller.queuedCount, 0);
      expect(controller.flush(), 0);
    });

    test('the library imports no SDK, network API or sink implementation', () {
      final dir = Directory('lib/core/session_replay');
      for (final file in dir.listSync().whereType<File>()) {
        final source = file.readAsStringSync();
        expect(source, isNot(contains('package:')), reason: file.path);
        expect(source, isNot(contains('dart:io')), reason: file.path);
        expect(source, isNot(contains('WebView')), reason: file.path);
        expect(
          source,
          isNot(matches(RegExp(r'implements\s+ReplayCaptureSink'))),
          reason: file.path,
        );
      }
    });

    test(
      'no sink means provider unavailable even when all else is approved',
      () {
        final controller = SessionReplayController(
          policy: _approved,
          context: _granted,
        );
        expect(
          controller.capture(_view()).decision.reason,
          'PROVIDER_UNAVAILABLE',
        );
      },
    );
  });

  group('FR-019 zero capture outside the allowlist', () {
    final cases = <String, (ReplayCandidate, String)>{
      'excluded screen': (_view(surface: 'grades'), 'SURFACE_NOT_ALLOWLISTED'),
      'web variant of a native surface': (
        _view(variant: 'WEB'),
        'SURFACE_NOT_ALLOWLISTED',
      ),
      'input field': (_view(contentKind: 'INPUT'), 'CONTENT_EXCLUDED'),
      'dynamic content': (
        _view(contentKind: 'DYNAMIC_CONTENT'),
        'CONTENT_EXCLUDED',
      ),
      'accessibility input': (
        _view(contentKind: 'ACCESSIBILITY_INPUT'),
        'CONTENT_EXCLUDED',
      ),
      'unknown content kind': (_view(contentKind: 'OTHER'), 'CONTENT_EXCLUDED'),
      'event outside the inventory': (
        _view(eventType: 'tap'),
        'EVENT_NOT_IN_INVENTORY',
      ),
      'excluded field': (
        _view(record: const <String, Object?>{'password': 'x'}),
        'SENSITIVE_CANARY',
      ),
    };
    for (final entry in cases.entries) {
      test('${entry.key} is denied', () {
        final sink = _RecordingSink();
        final controller = SessionReplayController(
          policy: _approved,
          context: _granted,
          sink: sink,
        );
        final result = controller.capture(entry.value.$1);
        expect(result.decision.capture, isFalse);
        expect(result.decision.reason, entry.value.$2);
        expect(controller.flush(), 0);
        expect(sink.sent, isEmpty);
      });
    }

    test('outage, consent withdrawal and kill switch each stop capture', () {
      final controller = SessionReplayController(
        policy: _approved,
        context: _granted,
        sink: _RecordingSink(),
      );
      controller.setProviderAvailable(false);
      expect(
        controller.capture(_view()).decision.reason,
        'PROVIDER_UNAVAILABLE',
      );
      controller
        ..setProviderAvailable(true)
        ..withdrawConsent();
      expect(controller.capture(_view()).decision.reason, 'NO_CONSENT');
      controller
        ..grantConsent()
        ..kill();
      expect(controller.capture(_view()).decision.reason, 'KILL_SWITCH');
    });

    test('only static content on an allowlisted surface is captured', () {
      final sink = _RecordingSink();
      final controller = SessionReplayController(
        policy: _approved,
        context: _granted,
        sink: sink,
      );
      final result = controller.capture(_view());
      expect(result.decision.capture, isTrue);
      expect(result.queued, isTrue);
      expect(controller.flush(), 1);
      expect(sink.sent, hasLength(1));
    });
  });
}
