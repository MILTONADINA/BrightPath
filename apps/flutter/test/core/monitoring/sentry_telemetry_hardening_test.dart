import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/monitoring/sentry_bootstrap.dart';
import 'package:brightpath/core/monitoring/sentry_privacy.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

/// INV-SEC-038: context string values, attachments, the real SDK ordering of
/// the envelope scrub, header fields, user-id form and role-list parity.
const _uid = '7C1E2D4F-8A3B-4C5D-9E6F-1A2B3C4D5E6F';
const _tenant = '0B9F6A3E-5C1D-4E7A-9F20-3D8A1C6B7E42';
const _pii = 'jane@x.com';
const _name = 'Jane Doe';

class _Capture implements Transport {
  final List<SentryEnvelope> sent = [];

  @override
  Future<SentryId?> send(SentryEnvelope envelope) async {
    sent.add(envelope);
    return envelope.header.eventId;
  }

  List<String> get itemTypes => [
        for (final e in sent)
          for (final i in e.items) i.header.type,
      ];

  Future<String> everything() async {
    final parts = <String>[];
    for (final e in sent) {
      parts.add(jsonEncode(e.header.toJson()));
      for (final i in e.items) {
        final data = await i.dataFactory();
        parts
          ..add(jsonEncode(await i.header.toJson(data.length)))
          ..add(utf8.decode(data));
      }
    }
    return parts.join('\n');
  }
}

/// Starts the real SDK the way production does: options configured by
/// [configureSentryOptions], the integration list copied, the transport last.
Future<_Capture> _start() async {
  final capture = _Capture();
  final fo = SentryFlutterOptions();
  configureSentryOptions(
    fo,
    dsn: 'https://k@o.ingest/1',
    environment: 'development',
    dropAll: false,
  );
  await Sentry.init((o) {
    o
      ..dsn = fo.dsn
      ..tracesSampleRate = 1.0
      ..beforeSend = fo.beforeSend
      ..beforeSendTransaction = fo.beforeSendTransaction
      ..transport = capture;
    for (final i in fo.integrations) {
      o.addIntegration(i);
    }
  });
  addTearDown(Sentry.close);
  return capture;
}

Contexts _contexts(Map<String, Object?> m) {
  final c = Contexts();
  m.forEach((k, v) => c[k] = v);
  return c;
}

String _roleBlock(String source) {
  final start = source.indexOf('export const APP_ROLES = {');
  final end = source.indexOf('} as const', start);
  return source.substring(start, end);
}

void main() {
  group('context string values are validated, not only the keys', () {
    test('typed device, os and app drop hostile strings', () {
      final out = scrubSentryContexts(
        _contexts({
          'device': const SentryDevice(
            brand: _pii,
            manufacturer: _name,
            family: _pii,
            model: _pii,
            arch: _name,
          ),
          'os': const SentryOperatingSystem(
            name: _pii,
            version: _name,
            build: _name,
            kernelVersion: _pii,
            theme: _name,
          ),
          'app': const SentryApp(
            name: _name,
            version: _pii,
            identifier: _name,
            build: _pii,
            buildType: _name,
          ),
        }),
      );
      final all = jsonEncode([
        (out['device'] as SentryDevice).toJson(),
        (out['os'] as SentryOperatingSystem).toJson(),
        (out['app'] as SentryApp).toJson(),
      ]);
      expect(all, isNot(contains('Jane')));
      expect(all, isNot(contains('@')));
    });

    test('map-form contexts drop hostile strings and keep SDK shapes', () {
      final out = scrubSentryContexts(
        _contexts({
          'device': {'brand': _pii, 'model': 'Pixel 7 Pro', 'arch': 'arm64'},
          'os': {'name': _name, 'version': '14', 'theme': 'dark'},
          'app': {'app_name': _name, 'app_version': '1.2.3'},
        }),
      );
      expect(out['device'], {'model': 'Pixel 7 Pro', 'arch': 'arm64'});
      expect(out['os'], {'version': '14', 'theme': 'dark'});
      expect(out['app'], {'app_version': '1.2.3'});
    });

    test('runtimes keep only a leading version number', () {
      final out = scrubSentryContexts(
        Contexts()
          ..runtimes = [
            const SentryRuntime(
              key: _name,
              name: 'Dart',
              version: '3.5.0 (stable) on "macos_arm64"',
              compiler: _pii,
              build: _name,
            ),
            const SentryRuntime(name: _name, version: _pii),
          ],
      );
      final json = jsonEncode([for (final r in out.runtimes) r.toJson()]);
      expect(json, contains('"version":"3.5.0"'));
      expect(json, contains('"name":"Dart"'));
      expect(json, isNot(contains('Jane')));
      expect(json, isNot(contains('@')));
      expect(json, isNot(contains('macos_arm64')));
    });

    test('trace operation and origin must be SDK-shaped', () {
      final out = scrubSentryContexts(
        Contexts()
          ..['trace'] = SentryTraceContext(
            traceId: SentryId.newId(),
            spanId: SpanId.newId(),
            operation: _name,
            origin: _pii,
          ),
      );
      final trace = out.trace!;
      expect(trace.origin, isNull);
      expect(trace.operation, 'unknown');
      final ok = scrubSentryTrace(
        SentryTraceContext(
          traceId: SentryId.newId(),
          spanId: SpanId.newId(),
          operation: 'ui.load',
          origin: 'auto.ui.navigation',
        ),
      );
      expect(ok.operation, 'ui.load');
      expect(ok.origin, 'auto.ui.navigation');
    });
  });

  group('envelope scrub runs last in the real SDK, for errors too', () {
    test('an error event leaves with a scrubbed header and no attachment',
        () async {
      final capture = await _start();
      await Sentry.captureException(
        StateError('Grade for $_name'),
        withScope: (scope) {
          scope.addAttachment(
            SentryAttachment.fromIntList(
              utf8.encode('$_name $_pii'),
              'jane.txt',
            ),
          );
        },
      );
      expect(capture.sent, isNotEmpty);
      expect(capture.itemTypes, everyElement(anyOf('event', 'transaction')));
      final all = await capture.everything();
      expect(all, isNot(contains('attachment')));
      expect(all, isNot(contains('jane.txt')));
      expect(all, isNot(contains('Jane')));
      expect(all, isNot(contains(_pii)));
    });

    test('the hint attachments are cleared by beforeSend', () async {
      final fo = SentryFlutterOptions();
      configureSentryOptions(
        fo,
        dsn: 'https://k@o.ingest/1',
        environment: 'development',
        dropAll: false,
      );
      final att = SentryAttachment.fromIntList([1], 'shot.png');
      final hint = Hint.withAttachment(att)
        ..screenshot = att
        ..viewHierarchy = att;
      await fo.beforeSend!(SentryEvent(), hint);
      expect(hint.attachments, isEmpty);
      expect(hint.screenshot, isNull);
      expect(hint.viewHierarchy, isNull);
    });

    test('only event and transaction items are kept; no items, no send',
        () async {
      final capture = _Capture();
      final base = SentryEnvelope.fromEvent(
        SentryEvent(),
        SdkVersion(name: 'sentry.dart', version: '8.14.2'),
        dsn: 'https://k@o.ingest/1',
      );
      final withAttachment = SentryEnvelope(
        base.header,
        [
          ...base.items,
          SentryEnvelopeItem.fromAttachment(
            SentryAttachment.fromIntList([1, 2], 'a.bin'),
          ),
        ],
      );
      await ScrubbingTransport(capture).send(withAttachment);
      expect(capture.itemTypes, ['event']);
      final onlyAttachment = SentryEnvelope(
        base.header,
        [
          SentryEnvelopeItem.fromAttachment(
            SentryAttachment.fromIntList([1], 'a.bin'),
          ),
        ],
      );
      expect(await ScrubbingTransport(capture).send(onlyAttachment), isNull);
      expect(capture.sent, hasLength(1));
    });

    test('header keeps sentAt, sampleRate and the unhandled flag', () async {
      final sentAt = DateTime.utc(2026, 10, 22, 12);
      final envelope = SentryEnvelope.fromEvent(
        SentryEvent(),
        SdkVersion(name: 'sentry.dart', version: '8.14.2'),
        dsn: 'https://k@o.ingest/1',
        traceContext: SentryTraceContextHeader(
          SentryId.newId(),
          'k',
          sampleRate: '0.2',
          sampled: 'true',
        ),
      );
      envelope.header.sentAt = sentAt;
      final unhandled = SentryEnvelope(
        envelope.header,
        envelope.items,
        containsUnhandledException: true,
      );
      final out = scrubSentryEnvelope(unhandled);
      expect(out.header.sentAt, sentAt);
      expect(out.header.traceContext!.sampleRate, '0.2');
      expect(out.header.traceContext!.sampled, 'true');
      expect(out.containsUnhandledException, isTrue);
      expect(
        scrubSentryEnvelope(envelope).containsUnhandledException,
        isFalse,
      );
    });
  });

  group('stack and thread ids pass through', () {
    test('stackStart and thread ids are kept', () {
      final out = scrubSentryEvent(
        SentryEvent(
          exceptions: [
            SentryException(
              type: 'StateError',
              value: _pii,
              threadId: 7,
              stackTrace: SentryStackTrace(
                frames: [SentryStackFrame(function: 'main', stackStart: true)],
              ),
            ),
          ],
          threads: [SentryThread(id: 9, name: _name)],
        ),
      );
      expect(out.exceptions!.single.threadId, 7);
      expect(out.exceptions!.single.stackTrace!.frames.single.stackStart, true);
      expect(out.threads!.single.id, 9);
      expect(out.threads!.single.name, isNull);
    });
  });

  group('user and tenant ids are one value per id', () {
    test('upper-case UUIDs are lower-cased', () {
      final user = buildSentryUser(id: _uid, tenantId: _tenant);
      expect(user!.id, _uid.toLowerCase());
      expect(user.data!['tenant_id'], _tenant.toLowerCase());
      final scrubbed = scrubSentryUser(
        SentryUser(id: _uid, data: {'tenant_id': _tenant}),
      );
      expect(scrubbed!.id, _uid.toLowerCase());
      expect(scrubbed.data!['tenant_id'], _tenant.toLowerCase());
    });
  });

  group('role list parity with the backend', () {
    test('sentryAllowedRoles equals the backend APP_ROLES values', () {
      final file = File('../../backend/src/auth/app-roles.ts');
      expect(file.existsSync(), isTrue, reason: file.absolute.path);
      final block = _roleBlock(file.readAsStringSync());
      final values = RegExp(r"^\s*[A-Z_]+:\s*'([a-z_]+)'", multiLine: true)
          .allMatches(block)
          .map((m) => m.group(1)!)
          .toSet();
      expect(values.length, greaterThan(40));
      expect(sentryAllowedRoles, values);
    });
  });

  group('init messages and fail-closed logging', () {
    test('the enabled message says native crashes are not reported', () {
      final m = sentryInitMessage(SentryInitState.enabled);
      expect(m, contains('native'));
      expect(m, contains('NOT reported'));
    });

    test('a failed scrub is logged by type, never by text', () {
      final saved = debugPrint;
      final lines = <String>[];
      debugPrint = (String? m, {int? wrapWidth}) => lines.add(m ?? '');
      addTearDown(() => debugPrint = saved);
      final out = filterSentryEvent(
        SentryEvent(),
        dropAll: false,
        scrub: (_) => throw StateError('Grade for $_name'),
      );
      expect(out, isNull);
      expect(lines.join('\n'), contains('StateError'));
      expect(lines.join('\n'), isNot(contains('Jane')));
    });
  });
}
