import 'dart:convert';

import 'package:brightpath/core/monitoring/sentry_scrub_contexts.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

/// Feature 81 FR-006: root, debug and device-status canaries never reach a
/// crash payload while no feature-83 field inventory is approved.
Contexts _contexts(Map<String, Object?> m) {
  final c = Contexts();
  m.forEach((k, v) => c[k] = v);
  return c;
}

void main() {
  group('FR-006 device-status canaries are never emitted', () {
    test('FR-006 typed os/device/app contexts drop rooted, simulator and build type', () {
      final out = scrubSentryContexts(
        _contexts({
          'device': const SentryDevice(model: 'Pixel 7', simulator: true),
          'os': const SentryOperatingSystem(name: 'Android', rooted: true),
          'app': const SentryApp(name: 'BrightPath', buildType: 'debug'),
        }),
      );
      final os = (out['os'] as SentryOperatingSystem).toJson();
      final device = (out['device'] as SentryDevice).toJson();
      final app = (out['app'] as SentryApp).toJson();
      expect(os.containsKey('rooted'), isFalse);
      expect(device.containsKey('simulator'), isFalse);
      expect(app.containsKey('build_type'), isFalse);
      expect(os['name'], 'Android');
    });

    test('FR-006 map-form contexts drop a rooted canary and keep the truthful rest', () {
      final out = scrubSentryContexts(
        _contexts({
          'os': {'name': 'Android', 'version': '14', 'rooted': true},
          'device': {'model': 'Pixel 7', 'simulator': true},
        }),
      );
      expect(out['os'], {'name': 'Android', 'version': '14'});
      expect(out['device'], {'model': 'Pixel 7'});
      expect(jsonEncode(out['os']), isNot(contains('rooted')));
    });
  });
}
