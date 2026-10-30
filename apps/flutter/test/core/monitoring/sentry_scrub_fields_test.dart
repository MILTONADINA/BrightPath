import 'package:brightpath/core/monitoring/sentry_privacy.dart';
import 'package:brightpath/core/monitoring/sentry_service.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

/// INV-SEC-045: fields the event scrub used to copy through unchanged, the
/// map-form device/app contexts, and a throwing `toString()` on capture.
class _BadToString {
  @override
  String toString() => throw StateError('no string form');
}

void main() {
  group('scrubSentryEvent: free-text fields are not copied through', () {
    final out = scrubSentryEvent(
      SentryEvent(
        fingerprint: ['Jane Student', 'grades'],
        modules: {'jane-package': '1.0'},
        sdk: SdkVersion(
          name: 'sentry.dart.flutter',
          version: '8.14.2',
          integrations: ['jane-integration'],
          packages: [const SentryPackage('jane-package', '1')],
        ),
        debugMeta: DebugMeta(
          sdk: const SdkInfo(sdkName: 'jane-sdk'),
          images: [
            const DebugImage(
              type: 'macho',
              debugId: 'abc-123',
              codeId: 'code-1',
              imageAddr: '0x1000',
              imageSize: 4096,
              name: '/Users/jane/Library/App/Frameworks/App',
              codeFile: '/data/user/0/ke.school/app_flutter/libapp.so',
              debugFile: '/data/user/0/ke.school/jane.sym',
            ),
          ],
        ),
        exceptions: [
          SentryException(
            type: 'StateError',
            value: 'x',
            stackTrace: SentryStackTrace(
              frames: [
                SentryStackFrame(
                  absPath: '/data/user/0/ke.school/jane/lib/main.dart',
                  fileName: '/data/user/0/ke.school/jane/lib/main.dart',
                  function: 'a',
                ),
                SentryStackFrame(
                  absPath: 'package:brightpath/main.dart',
                  fileName: 'package:brightpath/main.dart',
                  function: 'b',
                ),
                SentryStackFrame(fileName: 'main.dart', function: 'c'),
              ],
            ),
          ),
        ],
      ),
    );

    test('fingerprint and modules are dropped', () {
      expect(out.fingerprint, isNull);
      expect(out.modules, isNull);
    });

    test('sdk keeps name and version only', () {
      expect(out.sdk!.name, 'sentry.dart.flutter');
      expect(out.sdk!.version, '8.14.2');
      expect(out.sdk!.integrations, isEmpty);
      expect(out.sdk!.packages, isEmpty);
    });

    test('debug images keep ids and lose every file path', () {
      expect(out.debugMeta!.sdk, isNull);
      final image = out.debugMeta!.images.single;
      expect(image.debugId, 'abc-123');
      expect(image.codeId, 'code-1');
      expect(image.imageAddr, '0x1000');
      expect(image.imageSize, 4096);
      expect(image.name, isNull);
      expect(image.codeFile, isNull);
      expect(image.debugFile, isNull);
    });

    test('frames lose absPath; only library URIs and bare names stay', () {
      final frames = out.exceptions!.single.stackTrace!.frames;
      expect(frames.map((f) => f.absPath), everyElement(isNull));
      expect(frames[0].fileName, isNull);
      expect(frames[1].fileName, 'package:brightpath/main.dart');
      expect(frames[2].fileName, 'main.dart');
    });

    test('nothing seeded survives in the serialised event', () {
      final json = out.toJson().toString();
      for (final seed in ['Jane', 'jane', '/data/user', '/Users']) {
        expect(json, isNot(contains(seed)), reason: seed);
      }
    });

    test('null sdk and debugMeta pass safely', () {
      final e = scrubSentryEvent(SentryEvent());
      expect(e.debugMeta, isNull);
    });
  });

  group('scrubSentryContexts: map-form device and app', () {
    final out = scrubSentryContexts(
      Contexts()
        ..['device'] = {
          'family': 'Pixel',
          'model': 'Pixel 7',
          'name': 'Jane phone',
          'battery_level': 80,
        }
        ..['app'] = {
          'app_name': 'BrightPath',
          'app_version': '1.0',
          'view_names': ['/students/Jane'],
          'device_app_hash': 'h',
        }
        ..['os'] = {'name': 'Android', 'raw_description': 'Jane-MBP'}
        ..['unknown_map'] = {'who': 'Jane'},
    );

    test('device keeps its allow-listed keys only', () {
      expect(out['device'], {'family': 'Pixel', 'model': 'Pixel 7'});
    });

    test('app keeps its allow-listed keys only', () {
      expect(out['app'], {'app_name': 'BrightPath', 'app_version': '1.0'});
    });

    test('os map drops raw_description; unknown maps are removed', () {
      expect(out['os'], {'name': 'Android'});
      expect(out.containsKey('unknown_map'), isFalse);
    });
  });

  group('SentryService.captureException', () {
    test('a throwing toString does not lose the report', () async {
      SentryService.initialisedForTest = true;
      addTearDown(() => SentryService.initialisedForTest = false);
      // Initialised but with no live client the SDK call is a no-op; what is
      // asserted is that the local log step does not throw first.
      await expectLater(
        SentryService.captureException(_BadToString()),
        completes,
      );
    });

    test('uninitialised with a throwing toString also completes', () async {
      await expectLater(
        SentryService.captureException(_BadToString()),
        completes,
      );
    });
  });
}
