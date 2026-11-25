import 'dart:convert';

import 'package:brightpath/core/monitoring/sentry_bootstrap.dart';
import 'package:brightpath/core/monitoring/sentry_privacy.dart';
import 'package:brightpath/core/monitoring/sentry_service.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

/// INV-SEC-045: free-text label fields, stack-trace allow-list, native
/// channels, transactions and log output.
const _uid = '7c1e2d4f-8a3b-4c5d-9e6f-1a2b3c4d5e6f';
const _tenant = '0b9f6a3e-5c1d-4e7a-9f20-3d8a1c6b7e42';
const _pii = 'jane@x.com';

class _Capture implements Transport {
  final List<SentryEnvelope> sent = [];

  @override
  Future<SentryId?> send(SentryEnvelope envelope) async {
    sent.add(envelope);
    return envelope.header.eventId;
  }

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

Map<String, dynamic> _json(SentryEvent e) =>
    jsonDecode(jsonEncode(e.toJson())) as Map<String, dynamic>;

Future<SentryTransaction> _rawTransaction(
  Hub hub,
  SentryFlutterOptions options,
  Future<void> Function(ISentrySpan tx) seed,
) async {
  SentryTransaction? raw;
  final inner = options.beforeSendTransaction;
  options.beforeSendTransaction = (t, hint) async {
    raw = t;
    return inner == null ? t : await inner(t, hint);
  };
  final tx = hub.startTransaction(
    '/students/12345/grades',
    'ui.load',
    bindToScope: true,
  );
  await seed(tx);
  await tx.finish();
  return raw!;
}

void main() {
  group('native channels and breadcrumb hook (finding 1)', () {
    test('scope sync, native crash handling and native breadcrumbs are off',
        () {
      final o = SentryFlutterOptions()
        ..enableScopeSync = true
        ..enableNdkScopeSync = true
        ..enableNativeCrashHandling = true
        ..enableAutoNativeBreadcrumbs = true;
      configureSentryOptions(
        o,
        dsn: 'https://k@o.ingest/1',
        environment: 'production',
        dropAll: false,
      );
      expect(o.enableScopeSync, isFalse);
      expect(o.enableNdkScopeSync, isFalse);
      expect(o.enableNativeCrashHandling, isFalse);
      expect(o.enableAutoNativeBreadcrumbs, isFalse);
    });

    test('beforeBreadcrumb is wired: drops under dropAll, else scrubs', () {
      final live = SentryFlutterOptions();
      configureSentryOptions(
        live,
        dsn: 'https://k@o.ingest/1',
        environment: 'p',
        dropAll: false,
      );
      final crumb = Breadcrumb(
        message: 'Grade for Jane',
        category: 'navigation',
        data: {'name': 'Jane'},
      );
      final kept = live.beforeBreadcrumb!(crumb, Hint())!;
      expect(kept.message, isNull);
      expect(kept.data, isNull);
      expect(kept.category, 'navigation');

      final dropped = SentryFlutterOptions();
      configureSentryOptions(
        dropped,
        dsn: 'https://k@o.ingest/1',
        environment: 'p',
        dropAll: true,
      );
      expect(dropped.beforeBreadcrumb!(crumb, Hint()), isNull);
    });

    test('filterSentryBreadcrumb fails closed and tolerates null', () {
      expect(filterSentryBreadcrumb(null, dropAll: false), isNull);
      expect(
        filterSentryBreadcrumb(
          Breadcrumb(category: 'navigation'),
          dropAll: false,
        )!
            .category,
        'navigation',
      );
    });

    test('breadcrumbs reach the scope already scrubbed', () async {
      final wire = _Capture();
      final fo = SentryFlutterOptions();
      configureSentryOptions(
        fo,
        dsn: 'https://k@o.ingest/1',
        environment: 'production',
        dropAll: false,
      );
      await Sentry.init((o) {
        o
          ..dsn = fo.dsn
          ..beforeBreadcrumb = fo.beforeBreadcrumb
          ..transport = wire;
      });
      addTearDown(Sentry.close);
      await Sentry.addBreadcrumb(
        Breadcrumb(message: 'Jane', category: 'navigation', data: {'a': _pii}),
      );
      late List<Breadcrumb> crumbs;
      await Sentry.configureScope((s) => crumbs = s.breadcrumbs);
      expect(
        jsonEncode(crumbs.map((c) => c.toJson()).toList()),
        isNot(contains('Jane')),
      );
      expect(crumbs.single.category, 'navigation');
    });
  });

  group('stack traces are rebuilt from an allow-list (finding 2)', () {
    SentryStackTrace trace() => SentryStackTrace.fromJson({
          'registers': {'rax': _pii},
          'lang': _pii,
          'snapshot': true,
          'pii': _pii,
          'frames': [
            {
              'filename': 'package:brightpath/a.dart',
              'abs_path': '/Users/jane/a.dart',
              'function': _pii,
              'raw_function': _pii,
              'module': _pii,
              'package': _pii,
              'platform': _pii,
              'instruction_addr': _pii,
              'image_addr': _pii,
              'symbol_addr': _pii,
              'symbol': _pii,
              'context_line': 'var name = "Jane";',
              'pre_context': ['pre Jane'],
              'post_context': ['post Jane'],
              'vars': {'name': 'Jane'},
              'in_app': true,
              'lineno': 7,
              'unknown_key': _pii,
            },
            {
              'function': 'State.build',
              'module': 'dart.core',
              'package': 'brightpath',
              'platform': 'dart',
              'instruction_addr': '0x7fff1234',
              'lineno': 9,
            },
          ],
        });

    test('exception and thread traces drop every unnamed field', () {
      final out = scrubSentryEvent(
        SentryEvent(
          exceptions: [
            SentryException(
              type: 'StateError',
              value: 'x',
              stackTrace: trace(),
            ),
          ],
          threads: [SentryThread(id: 1, stacktrace: trace())],
        ),
      );
      final text = jsonEncode(_json(out));
      for (final leak in [_pii, 'Jane', '/Users', 'registers', 'rax']) {
        expect(text, isNot(contains(leak)), reason: leak);
      }
      final ex = _json(out)['exception']['values'][0]['stacktrace'];
      expect(ex['snapshot'], isTrue);
      final frames = ex['frames'] as List;
      expect(frames[0]['filename'], 'package:brightpath/a.dart');
      expect(frames[0]['lineno'], 7);
      expect(frames[1]['function'], 'State.build');
      expect(frames[1]['module'], 'dart.core');
      expect(frames[1]['package'], 'brightpath');
      expect(frames[1]['instruction_addr'], '0x7fff1234');
    });

    test('exception type, module and mechanism type are validated', () {
      final out = scrubSentryEvent(
        SentryEvent(
          exceptions: [
            SentryException(
              type: _pii,
              value: 'v',
              module: _pii,
              mechanism: Mechanism(type: _pii, handled: true),
            ),
          ],
        ),
      );
      final text = jsonEncode(_json(out));
      expect(text, isNot(contains(_pii)));
      expect(text, contains('"type":"generic"'));
    });
  });

  group('label fields only carry the shape the SDK writes (finding 3)', () {
    test('breadcrumb category and type', () {
      final c = scrubSentryBreadcrumb(
        Breadcrumb(category: _pii, type: _pii, level: SentryLevel.warning),
      );
      expect(c.category, isNull);
      expect(c.type, isNull);
      expect(c.level, SentryLevel.warning);
      final ok = scrubSentryBreadcrumb(
        Breadcrumb(category: 'ui.click', type: 'navigation'),
      );
      expect(ok.category, 'ui.click');
      expect(ok.type, 'navigation');
    });

    test('user id must be a UUID: an e-mail or a name is no user', () {
      expect(buildSentryUser(id: _pii), isNull);
      expect(buildSentryUser(id: 'Jane Student'), isNull);
      expect(
        scrubSentryUser(SentryUser(id: _pii, data: {'tenant_id': _tenant})),
        isNull,
      );
      expect(buildSentryUser(id: _uid)!.id, _uid);
    });

    test('release, dist, environment, logger, platform, type', () {
      final bad = scrubSentryEvent(
        SentryEvent(
          release: _pii,
          dist: _pii,
          environment: _pii,
          logger: _pii,
          platform: _pii,
          type: _pii,
        ),
      );
      expect(bad.release, isNull);
      expect(bad.dist, isNull);
      expect(bad.environment, isNull);
      expect(bad.logger, isNull);
      expect(bad.platform, isNull);
      expect(bad.type, isNull);
      final good = scrubSentryEvent(
        SentryEvent(
          release: 'com.brightpath.app@1.2.3+45',
          dist: '45',
          environment: 'production',
          logger: 'my.logger',
          platform: 'dart',
        ),
      );
      expect(good.release, 'com.brightpath.app@1.2.3+45');
      expect(good.dist, '45');
      expect(good.environment, 'production');
      expect(good.logger, isNull);
      expect(good.platform, 'dart');
    });
  });

  group('transactions (finding 4)', () {
    test('sdk, measurements, info, user, contexts and crumbs are scrubbed',
        () async {
      final capture = _Capture();
      final options = SentryFlutterOptions(dsn: 'https://k@o.ingest/1')
        ..tracesSampleRate = 1.0
        ..traceLifecycle = SentryTraceLifecycle.static
        ..transport = capture;
      options.sdk.addIntegration(_pii);
      options.sdk.addPackage(_pii, '1.0.0');
      configureSentryOptions(
        options,
        dsn: 'https://k@o.ingest/1',
        environment: 'development',
        dropAll: false,
      );
      final hub = Hub(options)..bindClient(SentryClient(options));
      await hub.configureScope((s) async {
        await s.setUser(
          SentryUser(
            id: _pii,
            email: _pii,
            name: 'Jane',
            data: {'tenant_id': _tenant, 'phone': '+254'},
          ),
        );
        await s.setContexts('culture', {'tz': 'Jane'});
        await s.setContexts('device', SentryDevice(name: 'Jane phone'));
        await s.addBreadcrumb(
          Breadcrumb(message: 'Jane', category: _pii, data: {'a': 'Jane'}),
        );
      });
      final raw = await _rawTransaction(hub, options, (tx) async {
        tx.setMeasurement('jane_custom', 1);
        tx.setMeasurement('frames_total', 10);
        tx.setMeasurement(
          'time_to_initial_display',
          5,
          unit: DurationSentryMeasurementUnit.milliSecond,
        );
      });
      // Precondition: the raw transaction really carried the seeds.
      expect(raw.user?.email, _pii);
      expect(raw.breadcrumbs, isNotEmpty);
      expect(raw.measurements.keys, contains('jane_custom'));

      final out = scrubSentryTransaction(raw);
      expect(out.user, isNull);
      expect(
        out.measurements.keys.toSet(),
        {'frames_total', 'time_to_initial_display'},
      );
      expect(out.transactionInfo!.source, 'custom');
      final text = jsonEncode(out.toJson());
      for (final leak in [_pii, 'Jane', '+254', 'jane_custom']) {
        expect(text, isNot(contains(leak)), reason: leak);
      }
      expect(out.sdk!.integrations, isEmpty);
      expect(out.sdk!.packages, isEmpty);
    });

    test('a custom measurement unit and unknown name source are reduced', () {
      final ms = scrubSentryMeasurements({
        'frames_total': SentryMeasurement(
          'frames_total',
          3,
          unit: CustomSentryMeasurementUnit(_pii),
        ),
      });
      expect(ms['frames_total']!.unit, isNull);
      expect(
        scrubSentryTransactionInfo(SentryTransactionInfo(_pii))!.source,
        'custom',
      );
      expect(
        scrubSentryTransactionInfo(SentryTransactionInfo('route'))!.source,
        'route',
      );
      expect(scrubSentryTransactionInfo(null), isNull);
    });

    test('envelope header and items of a real transaction carry no name',
        () async {
      final capture = _Capture();
      final fo = SentryFlutterOptions();
      configureSentryOptions(
        fo,
        dsn: 'https://k@o.ingest/1',
        environment: 'production',
        dropAll: false,
      );
      await Sentry.init((o) {
        o
          ..dsn = fo.dsn
          ..tracesSampleRate = 1.0
          ..traceLifecycle = SentryTraceLifecycle.static
          ..beforeSend = fo.beforeSend
          ..beforeSendTransaction = fo.beforeSendTransaction
          ..release = _pii
          ..transport = capture;
        for (final i in fo.integrations) {
          o.addIntegration(i);
        }
      });
      addTearDown(Sentry.close);
      final tx =
          Sentry.startTransaction('/students/Jane-Doe/grades', 'ui.load');
      await tx.finish();
      expect(capture.sent, isNotEmpty);
      final all = await capture.everything();
      expect(all, isNot(contains('Jane')));
      expect(all, isNot(contains('Doe')));
      expect(all, isNot(contains(_pii)));
      expect(all, contains('"transaction":"/students/:id/grades"'));
    });

    test('the envelope scrub is installed by configureSentryOptions', () {
      final fo = SentryFlutterOptions();
      configureSentryOptions(
        fo,
        dsn: 'https://k@o.ingest/1',
        environment: 'production',
        dropAll: false,
      );
      expect(
        fo.integrations.whereType<EnvelopeScrubIntegration>(),
        hasLength(1),
      );
    });

    test('ScrubbingTransport reduces the header and fails closed', () async {
      final inner = _Capture();
      final t = ScrubbingTransport(inner);
      final envelope = SentryEnvelope.fromEvent(
        SentryEvent(),
        SdkVersion(name: 'sentry.dart', version: '8.14.2')
          ..addIntegration(_pii),
        dsn: 'https://k@o.ingest/1',
        traceContext: SentryTraceContextHeader(
          SentryId.newId(),
          'k',
          release: _pii,
          environment: _pii,
          transaction: '/students/Jane/grades',
          sampled: 'true',
        ),
      );
      expect(envelope.header.toJson().toString(), contains('Jane'));
      await t.send(envelope);
      final sent = await inner.everything();
      expect(sent, isNot(contains('Jane')));
      expect(sent, isNot(contains(_pii)));
      expect(sent, contains('"transaction":"/students/:id/grades"'));
      expect(sent, contains('"sampled":"true"'));
      expect(sent, contains('"dsn":"https://k@o.ingest/1"'));
      // Not scrubbable: the envelope is dropped, never forwarded raw.
      final failing = ScrubbingTransport(
        inner,
        scrub: (_) => throw StateError('boom'),
      );
      expect(await failing.send(envelope), isNull);
      expect(inner.sent, hasLength(1));
    });

    test('a failed envelope scrub logs the error type, never the text',
        () async {
      final saved = debugPrint;
      final lines = <String>[];
      debugPrint = (String? m, {int? wrapWidth}) => lines.add(m ?? '');
      addTearDown(() => debugPrint = saved);
      final t = ScrubbingTransport(
        _Capture(),
        scrub: (_) => throw StateError('boom'),
      );
      final envelope = SentryEnvelope.fromEvent(
        SentryEvent(),
        SdkVersion(name: 'sentry.dart', version: '1'),
      );
      expect(await t.send(envelope), isNull);
      expect(lines.join('\n'), contains('StateError'));
      expect(lines.join('\n'), isNot(contains('boom')));
    });

    test('filterSentryTransaction: dropAll, scrub, and fail closed', () async {
      final options = SentryFlutterOptions(dsn: 'https://k@o.ingest/1')
        ..tracesSampleRate = 1.0
        ..traceLifecycle = SentryTraceLifecycle.static
        ..transport = _Capture();
      final hub = Hub(options)..bindClient(SentryClient(options));
      final raw = await _rawTransaction(hub, options, (_) async {});
      expect(filterSentryTransaction(raw, dropAll: true), isNull);
      expect(
        filterSentryTransaction(raw, dropAll: false)!.transaction,
        '/students/:id/grades',
      );
      expect(
        filterSentryTransaction(
          raw,
          dropAll: false,
          scrub: (_) => throw StateError('boom'),
        ),
        isNull,
      );
    });
  });

  group('extras rule values (finding 9)', () {
    Map<String, dynamic>? extras(Map<String, dynamic> raw) {
      final out = scrubSentryEvent(
        SentryEvent(contexts: Contexts()..['extras'] = raw),
      );
      return out.contexts['extras'] as Map<String, dynamic>?;
    }

    test('every HTTP method is kept, an unknown one is not', () {
      for (final m in [
        'GET',
        'POST',
        'PUT',
        'PATCH',
        'DELETE',
        'HEAD',
        'OPTIONS',
      ]) {
        expect(extras({'method': m}), {'method': m});
      }
      expect(extras({'method': 'TRACE'}), isNull);
      expect(extras({'method': _pii}), isNull);
    });

    test('salvaged is a bounded integer', () {
      expect(extras({'salvaged': 3}), {'salvaged': 3});
      expect(extras({'salvaged': 0}), {'salvaged': 0});
      expect(extras({'salvaged': -1}), isNull);
      expect(extras({'salvaged': 100001}), isNull);
      expect(extras({'salvaged': '3'}), isNull);
    });
  });

  group('device, os and app typed fields (finding 9)', () {
    test('only the allow-listed device fields survive', () {
      final out = scrubSentryContexts(
        Contexts()
          ..['device'] = SentryDevice(
            name: 'Jane phone',
            family: 'Pixel',
            model: 'P7',
            modelId: 'jane-id',
            arch: 'arm64',
            brand: 'google',
            manufacturer: 'Google',
            deviceUniqueIdentifier: 'jane-uid',
            cpuDescription: 'Jane cpu',
            batteryLevel: 50,
            screenDpi: 400,
            bootTime: DateTime.utc(2026),
            deviceType: 'jane',
          )
          ..['os'] = SentryOperatingSystem(
            name: 'Android',
            version: '14',
            rawDescription: 'Jane-MBP kernel',
          )
          ..['app'] = SentryApp(
            name: 'BrightPath',
            version: '1.0.0',
            deviceAppHash: 'jane-hash',
            viewNames: ['/students/Jane'],
          ),
      );
      final device = (out['device'] as SentryDevice).toJson();
      expect(
        device.keys.toSet(),
        {'family', 'model', 'arch', 'brand', 'manufacturer'},
      );
      final os = (out['os'] as SentryOperatingSystem).toJson();
      expect(os.keys.toSet(), {'name', 'version'});
      final app = (out['app'] as SentryApp).toJson();
      expect(app.keys.toSet(), {'app_name', 'app_version'});
      expect(jsonEncode([device, os, app]), isNot(contains('Jane')));
    });

    test('map-shaped device, os and app contexts are filtered by key', () {
      final out = scrubSentryContexts(
        Contexts()
          ..['device'] = {'name': 'Jane', 'model': 'P7', 'boot_time': 'x'}
          ..['os'] = {'name': 'Android', 'raw_description': 'Jane'}
          ..['app'] = {
            'app_name': 'B',
            'view_names': ['Jane'],
          },
      );
      expect(out['device'], {'model': 'P7'});
      expect(out['os'], {'name': 'Android'});
      expect(out['app'], {'app_name': 'B'});
    });
  });

  group('device log output (finding 10)', () {
    late DebugPrintCallback saved;
    late List<String> lines;

    setUp(() {
      saved = debugPrint;
      lines = [];
      debugPrint = (String? m, {int? wrapWidth}) => lines.add(m ?? '');
    });
    tearDown(() => debugPrint = saved);

    test('captureException logs the type, never the text', () async {
      await SentryService.captureException(StateError('Grade for Jane'));
      expect(lines.join('\n'), contains('StateError'));
      expect(lines.join('\n'), isNot(contains('Jane')));
    });

    test('captureMessage logs the level only', () async {
      await SentryService.captureMessage(level: SentryLevel.warning);
      expect(lines.join('\n'), contains('warning'));
      expect(lines, isNotEmpty);
    });

    test('sentryLogLabel is the runtime type', () {
      expect(sentryLogLabel(StateError(_pii)), contains('StateError'));
      expect(sentryLogLabel(StateError(_pii)), isNot(contains(_pii)));
      expect(sentryLogLabel(null), 'Null');
    });
  });
}
