import 'package:brightpath/core/monitoring/crash_inventory_gate.dart';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';

import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/monitoring/sentry_bootstrap.dart';
import 'package:brightpath/core/monitoring/sentry_privacy.dart';
import 'package:brightpath/core/monitoring/sentry_service.dart';
import 'package:brightpath/core/offline/sync_queue_persistence.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

import '../../helpers/fake_secure_storage.dart';

/// INV-SEC-045: telemetry privacy.
String _lib(String name) =>
    File('lib/core/monitoring/$name').readAsStringSync();

const _tenant = '0b9f6a3e-5c1d-4e7a-9f20-3d8a1c6b7e42';
const _uid = '7c1e2d4f-8a3b-4c5d-9e6f-1a2b3c4d5e6f';

// Any assignment of these flags whose value is not a bare `false` (so `true`,
// `(true)`, a variable or an expression all match). Behaviour is proved by the
// option tests below and by the Semgrep rule; this is only a quick text check.
final _leakEnabled = RegExp(
  r'(attachScreenshot|attachViewHierarchy|sendDefaultPii)\s*(\?\?)?=(?!=)'
  r'(?!\s*false\s*[;,)])\s*\S',
);

SentryEvent _leakyEvent({Object? throwable}) => SentryEvent(
      throwable: throwable,
      serverName: 'host-of-student-laptop',
      message: const SentryMessage('Grade for Jane Student failed'),
      tags: {'screen': 'grades', 'user_email': 'parent@school.ke'},
      transaction: '/students/12345/grades',
      culprit: 'Jane Student',
      threads: [SentryThread(id: 1, name: 'Jane thread', crashed: true)],
      request: SentryRequest(
        url: 'https://api.x/students/123?name=Jane',
        cookies: 'sid=secret',
        data: {'name': 'Jane'},
      ),
      breadcrumbs: [
        Breadcrumb(
          message: 'GET /students/123',
          category: 'http',
          data: {'url': 'https://api.x/students/123'},
        ),
      ],
      exceptions: [
        SentryException(
          type: 'StateError',
          value: 'queue had Jane',
          mechanism: Mechanism(
            type: 'generic',
            handled: true,
            data: {'who': 'Jane'},
            description: 'Jane failed',
          ),
          stackTrace: SentryStackTrace(
            frames: [
              SentryStackFrame(
                function: 'load',
                lineNo: 3,
                vars: {'student': 'Jane Student'},
              ),
            ],
          ),
        ),
      ],
      contexts: Contexts()
        ..['extras'] = {
          'reason': 'not_a_list',
          'url': 'https://api.x/students/123',
          'error': 'FormatException: Jane Student',
        }
        ..['device'] = const SentryDevice(name: 'Jane phone', model: 'Pixel')
        ..['flutter_error_details'] = {'information': 'Jane Student row'}
        ..['culture'] = {'timezone': 'Africa/Nairobi'}
        ..['os'] = {'name': 'Android', 'raw_description': 'Jane-MBP kernel'},
      user: SentryUser(
        id: _uid,
        email: 'parent@school.ke',
        username: 'jane',
        name: 'Jane Student',
        ipAddress: '10.0.0.1',
        segment: 'vip',
        geo: SentryGeo(city: 'Nairobi', countryCode: 'KE'),
        data: {'tenant_id': _tenant, 'roles': 'teacher', 'phone': '+254700'},
      ),
    );

/// Runs a real transaction through a Hub and returns the raw
/// [SentryTransaction] the SDK hands to `beforeSendTransaction`.
Future<SentryTransaction> _transaction({
  void Function(SentryFlutterOptions)? configure,
}) async {
  SentryTransaction? raw;
  final options = SentryFlutterOptions(dsn: 'https://k@o.ingest/1')
    ..tracesSampleRate = 1.0
    ..serverName = 'host-of-jane-laptop'
    ..transport = _RecordingTransport();
  configure?.call(options);
  final inner = options.beforeSendTransaction;
  options.beforeSendTransaction = (t) async {
    raw = t;
    return inner == null ? null : await inner(t);
  };
  final hub = Hub(options)..bindClient(SentryClient(options));
  final tx = hub.startTransaction('/students/12345/grades', 'ui.load');
  tx.setData('student', 'Jane');
  tx.setTag('who', 'Jane');
  final child = tx.startChild(
    'http.client',
    description: 'GET https://api.x/students/123',
  );
  child.setData('student', 'Jane');
  child.setTag('who', 'Jane');
  await child.finish();
  await tx.finish();
  return raw!;
}

class _ThrowingToString {
  @override
  String toString() => throw StateError('toString bug');
}

class _RecordingTransport implements Transport {
  final List<SentryEnvelope> sent = [];

  @override
  Future<SentryId?> send(SentryEnvelope envelope) async {
    sent.add(envelope);
    return envelope.header.eventId;
  }
}

class _NoopHandler extends ErrorInterceptorHandler {
  Future<void> get settled => future.then<void>((_) {}, onError: (_) {});
}

/// Every item body the recording transport received, as text.
Future<String> _wireText(_RecordingTransport transport) async {
  final bodies = <String>[];
  for (final e in transport.sent) {
    for (final i in e.items) {
      bodies.add(utf8.decode(await i.dataFactory()));
    }
  }
  return bodies.join('\n');
}

void main() {
  group('applySentryPrivacyOptions', () {
    test('disables screenshots and default PII from a true start', () {
      final options = SentryFlutterOptions()
        ..attachScreenshot = true
        ..sendDefaultPii = true;
      applySentryPrivacyOptions(options);
      expect(options.attachScreenshot, isFalse);
      expect(options.sendDefaultPii, isFalse);
    });

    // attachViewHierarchy is experimental; reading it through a dynamic
    // reference avoids needing a lint suppression.
    test('view hierarchy is forced off from a true start', () {
      final options = SentryFlutterOptions();
      final dynamic loose = options;
      loose.attachViewHierarchy = true;
      expect(loose.attachViewHierarchy, isTrue);
      applySentryPrivacyOptions(options);
      expect(loose.attachViewHierarchy, isFalse);
    });

    test('source smoke check: no monitoring file textually sets a leak flag',
        () {
      for (final f in [
        'sentry_privacy.dart',
        'sentry_bootstrap.dart',
        'sentry_service.dart',
      ]) {
        expect(_lib(f), isNot(matches(_leakEnabled)), reason: f);
      }
    });
  });

  group('configureSentryOptions (init wiring)', () {
    SentryFlutterOptions configured({
      required bool dropAll,
      String env = 'development',
    }) {
      final options = SentryFlutterOptions()
        ..attachScreenshot = true
        ..sendDefaultPii = true;
      // Start from a leaking value so the assertions below prove the wiring.
      final dynamic loose = options;
      loose.attachViewHierarchy = true;
      configureSentryOptions(
        options,
        dsn: 'https://k@o.ingest/1',
        environment: env,
        dropAll: dropAll,
      );
      return options;
    }

    test('applies privacy options and dsn/environment', () {
      final o = configured(dropAll: false, env: 'production');
      expect(o.attachScreenshot, isFalse);
      expect(o.sendDefaultPii, isFalse);
      expect(o.dsn, 'https://k@o.ingest/1');
      expect(o.environment, 'production');
      expect(o.tracesSampleRate, 0.2);
      expect(configured(dropAll: false).tracesSampleRate, 1.0);
      // An unrecognised or misspelt name is treated as production.
      for (final env in ['Production', 'prod', 'x', '']) {
        final o = configured(dropAll: false, env: env);
        expect(o.tracesSampleRate, 0.2, reason: env);
        expect(o.debug, isFalse, reason: env);
      }
    });

    test('tracing flags and debug logging are explicit', () {
      final prod = configured(dropAll: false, env: 'production');
      expect(prod.enableAutoPerformanceTracing, isTrue);
      expect(prod.enableUserInteractionTracing, isTrue);
      expect(prod.debug, isFalse);
      expect(configured(dropAll: false).debug, isTrue);
      final dynamic o = prod;
      expect(o.attachViewHierarchy, isFalse);
      expect(o.attachScreenshot, isFalse);
      expect(o.sendDefaultPii, isFalse);
    });

    test('beforeSend scrubs PII when not dropping', () async {
      final o = configured(dropAll: false);
      final event = SentryEvent(
        serverName: 'host-of-student-laptop',
        message: const SentryMessage('generic failure'),
        tags: {'screen': 'home'},
        user: SentryUser(
          id: _uid,
          email: 'parent@school.ke',
          username: 'jane',
          name: 'Jane Student',
          ipAddress: '10.0.0.1',
        ),
        contexts: Contexts()
          ..['extras'] = {
            'reason': 'not_a_list',
            'url': 'https://api.x/students/123',
          },
      );
      final out = await o.beforeSend!(event, Hint());
      expect(out, isNotNull);
      expect(out!.user!.email, isNull);
      expect(out.serverName, isNull);
    });

    test('beforeSend drops everything when dropAll', () async {
      final o = configured(dropAll: true);
      expect(await o.beforeSend!(_leakyEvent(), Hint()), isNull);
    });
  });

  group('scrubSentryEvent', () {
    final out = scrubSentryEvent(_leakyEvent());

    test('keeps only the opaque id and allow-listed triage data', () {
      final user = out.user!;
      expect(user.id, _uid);
      expect(user.email, isNull);
      expect(user.username, isNull);
      expect(user.name, isNull);
      expect(user.ipAddress, isNull);
      expect(user.toJson().containsKey('segment'), isFalse);
      expect(user.toJson().containsKey('geo'), isFalse);
      expect(user.data, {'tenant_id': _tenant, 'roles': 'teacher'});
    });

    test('removes request, server name, message and exception values', () {
      expect(out.request, isNull);
      expect(out.serverName, isNull);
      expect(out.message, isNull);
      expect(out.exceptions!.single.type, 'StateError');
      expect(out.exceptions!.single.value, isEmpty);
    });

    test('strips breadcrumb message and data, keeps category', () {
      final b = out.breadcrumbs!.single;
      expect(b.message, isNull);
      expect(b.data, isNull);
      expect(b.category, 'http');
    });

    test('keeps only allow-listed extras with safe values', () {
      expect(out.contexts['extras'], {'reason': 'not_a_list'});
      final free = scrubSentryEvent(
        SentryEvent(
          contexts: Contexts()
            ..['extras'] = {
              'reason': 'FormatException: Jane Student',
              'error_type': 'FormatException',
              'status': 404,
              'corrupt': 3,
              'method': 'GET',
              1: 'non-string key',
            },
        ),
      );
      expect(free.contexts['extras'], {
        'error_type': 'FormatException',
        'status': 404,
        'corrupt': 3,
        'method': 'GET',
      });
      // A name that is a perfectly good snake_case token is still refused:
      // values come from closed sets, not from a token shape.
      for (final bad in <Map<String, dynamic>>[
        {'reason': 'jane_doe'},
        {'method': 'jane'},
        {'status': 'jane'},
        {'status': 99999},
        {'corrupt': true},
        {'error_type': 'JaneDoe'},
        {'error_type': 'jane_doe_error'},
      ]) {
        final e = scrubSentryEvent(
          SentryEvent(contexts: Contexts()..['extras'] = bad),
        );
        expect(e.contexts.containsKey('extras'), isFalse, reason: '$bad');
      }
    });

    test('contexts: device name, error details and culture are removed', () {
      final device = out.contexts['device'] as SentryDevice;
      expect(device.name, isNull);
      expect(device.model, 'Pixel');
      expect(out.contexts['flutter_error_details'], isNull);
      expect(out.contexts['culture'], isNull);
      expect(out.contexts['os'], {'name': 'Android'});
      final os = scrubSentryEvent(
        SentryEvent(
          contexts: Contexts(
            operatingSystem: const SentryOperatingSystem(
              name: 'Android',
              version: '14',
              rawDescription: 'Jane-MBP',
            ),
            app: const SentryApp(
              name: 'BrightPath',
              version: '1.0',
              viewNames: ['JaneStudentScreen'],
              deviceAppHash: 'abc',
            ),
            runtimes: [
              const SentryRuntime(name: 'Dart', rawDescription: 'Jane-MBP'),
            ],
          ),
        ),
      ).contexts;
      expect(os.operatingSystem!.name, 'Android');
      expect(os.operatingSystem!.rawDescription, isNull);
      expect(os.app!.name, 'BrightPath');
      expect(os.app!.viewNames, isNull);
      expect(os.app!.deviceAppHash, isNull);
      expect(os.runtimes.single.name, 'Dart');
      expect(os.runtimes.single.rawDescription, isNull);
    });

    test('tags are allow-listed; transaction ids and culprit are removed', () {
      expect(out.tags, {'screen': 'grades'});
      expect(out.transaction, '/students/:id/grades');
      expect(out.culprit, isNull);
      expect(scrubSentryName('Jane Student'), '<redacted>');
      final bad = scrubSentryEvent(
        SentryEvent(
          tags: {
            'screen': 'Jane Student 12',
            'event.origin': 'jane.doe',
            'handled': 'maybe',
          },
        ),
      );
      expect(bad.tags, isEmpty);
      // Token-shaped names are refused too: only the closed value set passes.
      for (final name in ['jane', 'jane.doe', 'jane_doe', 'Grades']) {
        final t = scrubSentryEvent(SentryEvent(tags: {'screen': name}));
        expect(t.tags, isEmpty, reason: name);
      }
      // Name-shaped route segments become :id; router segments survive.
      for (final name in ['jane.doe', 'jane_doe', 'jane']) {
        expect(scrubSentryName(name), ':id', reason: name);
        expect(scrubSentryName('/grades/$name'), '/grades/:id', reason: name);
      }
      expect(scrubSentryName('/payments/pending'), '/payments/pending');
    });

    test('threads lose names; frames lose vars; mechanism loses data', () {
      expect(out.threads!.single.name, isNull);
      expect(out.threads!.single.crashed, isTrue);
      final x = out.exceptions!.single;
      expect(x.stackTrace!.frames.single.vars, isEmpty);
      expect(x.stackTrace!.frames.single.function, 'load');
      expect(x.mechanism!.data, isEmpty);
      expect(x.mechanism!.description, isNull);
      expect(x.mechanism!.type, 'generic');
    });

    test('drops the extras context when nothing is allow-listed', () {
      final e = SentryEvent(
        contexts: Contexts()..['extras'] = {'url': 'https://x'},
      );
      expect(scrubSentryEvent(e).contexts.containsKey('extras'), isFalse);
    });

    test('event without a user or with empty data passes safely', () {
      expect(scrubSentryEvent(SentryEvent()).user, isNull);
      final u = scrubSentryEvent(
        SentryEvent(user: SentryUser(id: _uid, email: 'a@b.c')),
      ).user!;
      expect(u.data, isNull);
      expect(u.email, isNull);
    });

    test('a user without an id is dropped', () {
      final e = SentryEvent(user: SentryUser(email: 'a@b.c'));
      expect(scrubSentryEvent(e).user, isNull);
    });

    test('empty allow-listed values are treated as absent', () {
      final u = scrubSentryUser(
        SentryUser(id: _uid, data: {'tenant_id': '', 'roles': ''}),
      )!;
      expect(u.data, isNull);
    });

    test('key-only allow-listing is not enough: values are validated', () {
      final u = scrubSentryUser(
        SentryUser(
          id: _uid,
          data: {
            'tenant_id': 'Jane Student',
            'roles': 'jane.doe,Jane Student,nurse',
          },
        ),
      )!;
      expect(u.data, {'roles': 'nurse'});
      final names = scrubSentryUser(
        SentryUser(id: _uid, data: {'tenant_id': 'jane', 'roles': 'jane.doe'}),
      )!;
      expect(names.data, isNull);
    });
  });

  group('transactions (performance telemetry)', () {
    test('scrubSentryTransaction keeps its type and removes span text',
        () async {
      final raw = await _transaction();
      expect(raw.spans, isNotEmpty);
      final out = scrubSentryTransaction(raw);
      expect(out, isA<SentryTransaction>());
      expect(out.transaction, '/students/:id/grades');
      expect(out.spans, isEmpty);
      final json = out.toJson();
      expect(json.containsKey('spans'), isFalse);
      expect(json.toString(), isNot(contains('Jane')));
      expect(json.toString(), isNot(contains('api.x')));
    });

    test('serverName, request and tracer data are absent, tracer untouched',
        () async {
      final raw = await _transaction();
      final spansBefore = raw.spans.length;
      expect(raw.serverName, 'host-of-jane-laptop');
      expect(raw.contexts.trace!.data, containsPair('student', 'Jane'));
      final withRequest = raw.copyWith(
        request: SentryRequest(url: 'https://api.x/students/123?name=Jane'),
      );
      final out = scrubSentryTransaction(withRequest);
      final json = out.toJson();
      for (final key in ['server_name', 'request', 'extra', 'spans']) {
        expect(json.containsKey(key), isFalse, reason: key);
      }
      expect(json.toString(), isNot(contains('Jane')));
      expect(json.toString(), isNot(contains('host-of')));
      expect(out.contexts.trace!.data, isNull);
      expect(out.contexts.trace!.toJson().containsKey('data'), isFalse);
      // The live tracer's children list was not cleared.
      expect(raw.spans, hasLength(spansBefore));
      expect(raw.spans, isNotEmpty);
    });

    test('filterSentryEvent routes a transaction to the transaction scrub',
        () async {
      final raw = await _transaction();
      final out = filterSentryEvent(raw, dropAll: false);
      expect(out, isA<SentryTransaction>());
    });

    test('beforeSendTransaction is wired: dropAll drops, otherwise scrubs',
        () async {
      SentryFlutterOptions wired({required bool dropAll}) {
        final o = SentryFlutterOptions();
        configureSentryOptions(
          o,
          dsn: 'https://k@o/1',
          environment: 'x',
          dropAll: dropAll,
        );
        return o;
      }

      final raw = await _transaction();
      expect(await wired(dropAll: true).beforeSendTransaction!(raw), isNull);
      final kept = await wired(dropAll: false).beforeSendTransaction!(raw);
      expect(kept, isA<SentryTransaction>());
      expect(kept!.transaction, '/students/:id/grades');
    });

    test('end to end: the sent transaction envelope carries no PII', () async {
      final transport = _RecordingTransport();
      final raw = await _transaction(
        configure: (o) {
          configureSentryOptions(
            o,
            dsn: 'https://k@o.ingest/1',
            environment: 'development',
            dropAll: false,
          );
          o.transport = transport;
        },
      );
      expect(raw, isA<SentryTransaction>());
      expect(transport.sent, hasLength(1));
      final items = transport.sent.single.items;
      final body = [
        for (final i in items) utf8.decode(await i.dataFactory()),
      ].join('\n');
      expect(body, contains('"type":"transaction"'));
      expect(body, contains('/students/:id/grades'));
      expect(body, isNot(contains('Jane')));
      expect(body, isNot(contains('12345')));
      expect(body, isNot(contains('api.x')));
    });
  });

  group('buildSentryUser', () {
    test('never carries an email and keeps id + triage data', () {
      final u = buildSentryUser(
        id: _uid,
        tenantId: _tenant,
        roles: ['teacher', 'nurse'],
      )!;
      expect(u.id, _uid);
      expect(u.email, isNull);
      expect(u.username, isNull);
      expect(u.data, {'tenant_id': _tenant, 'roles': 'teacher,nurse'});
    });

    test('a name in the tenant or role slot is not sent', () {
      final u = buildSentryUser(
        id: _uid,
        tenantId: 'Jane Student',
        roles: ['jane.doe', 'Jane Student', 'teacher'],
      )!;
      expect(u.data, {'roles': 'teacher'});
      expect(
        buildSentryUser(id: _uid, tenantId: 'jane', roles: ['jane'])!.data,
        isNull,
      );
    });

    test('null or empty id means signed out', () {
      expect(buildSentryUser(), isNull);
      expect(buildSentryUser(id: '', tenantId: 't'), isNull);
    });

    test('empty tenant and empty roles are omitted', () {
      final u = buildSentryUser(id: _uid, tenantId: '', roles: ['', '']);
      expect(u!.data, isNull);
    });

    test('SentryService.setUser sends only id, tenant and roles to scope',
        () async {
      final scope = Scope(SentryOptions(dsn: 'https://k@o.ingest/1'));
      SentryService.initialisedForTest = true;
      SentryService.configureScope = (cb) => cb(scope);
      addTearDown(() {
        SentryService.initialisedForTest = false;
        SentryService.configureScope = Sentry.configureScope;
      });
      SentryService.setUser(id: _uid, tenantId: _tenant, roles: ['teacher']);
      final json = scope.user!.toJson();
      expect(json['id'], _uid);
      expect(json['data'], {'tenant_id': _tenant, 'roles': 'teacher'});
      expect(json.keys.toSet(), {'id', 'data'});
      SentryService.setUser();
      expect(scope.user, isNull);
    });
  });

  group('filterSentryEvent', () {
    test('drops all events in debug/profile', () {
      expect(filterSentryEvent(SentryEvent(), dropAll: true), isNull);
    });

    test('drops each connectivity-noise error', () {
      for (final msg in [
        'SocketException: x',
        'Connection refused',
        'Network is unreachable',
      ]) {
        expect(
          filterSentryEvent(
            SentryEvent(throwable: Exception(msg)),
            dropAll: false,
          ),
          isNull,
          reason: msg,
        );
      }
    });

    test('fails closed: an event whose scrub throws is dropped', () async {
      SentryEvent boom(SentryEvent e) => throw StateError('scrub bug');
      expect(
        filterSentryEvent(SentryEvent(), dropAll: false, scrub: boom),
        isNull,
      );
      expect(
        filterSentryTransaction(
          await _transaction(),
          dropAll: false,
          scrub: (t) => throw StateError('scrub bug'),
        ),
        isNull,
      );
    });

    test('fails closed: a throwable whose toString throws is dropped', () {
      final event = SentryEvent(
        throwable: _ThrowingToString(),
        user: SentryUser(id: _uid, email: 'a@b.c'),
      );
      expect(filterSentryEvent(event, dropAll: false), isNull);
    });

    test('scrubs and keeps other events', () {
      final out = filterSentryEvent(
        SentryEvent(
          throwable: Exception('boom'),
          user: SentryUser(id: _uid, email: 'a@b.c'),
        ),
        dropAll: false,
      );
      expect(out!.user!.email, isNull);
      expect(out.user!.id, _uid);
    });
  });

  group('DSN-missing state', () {
    test('resolveSentryInitState covers all three states', () {
      expect(
        resolveSentryInitState(dsn: '', isReleaseBuild: false),
        SentryInitState.disabledDebug,
      );
      expect(
        resolveSentryInitState(dsn: '', isReleaseBuild: true),
        SentryInitState.disabledMissingDsnRelease,
      );
      for (final release in [true, false]) {
        expect(
          resolveSentryInitState(
            dsn: 'https://k@o/1',
            isReleaseBuild: release,
            crash: CrashInventoryAdmission.admittedForTest,
          ),
          SentryInitState.enabled,
        );
      }
    });

    Future<(SentryInitState, List<String>, int, int)> run({
      required String dsn,
      bool? release,
    }) async {
      final logs = <String>[];
      var inits = 0;
      var runs = 0;
      final state = await startSentry(
        crash: CrashInventoryAdmission.admittedForTest,
        dsn: dsn,
        environment: 'staging',
        appRunner: () => runs++,
        initializer: (cfg, {appRunner}) async {
          inits++;
          cfg(SentryFlutterOptions());
          await appRunner?.call();
        },
        isReleaseBuild: release ?? false,
        log: logs.add,
      );
      return (state, logs, inits, runs);
    }

    test('debug without DSN logs, runs the app, does not init', () async {
      final (state, logs, inits, runs) = await run(dsn: '');
      expect(state, SentryInitState.disabledDebug);
      expect(logs, [sentryInitMessage(SentryInitState.disabledDebug)]);
      expect(inits, 0);
      expect(runs, 1);
    });

    test('release without DSN logs DISABLED, runs the app, no init', () async {
      final (state, logs, inits, runs) = await run(dsn: '', release: true);
      expect(state, SentryInitState.disabledMissingDsnRelease);
      expect(logs, hasLength(1));
      expect(logs.single, contains('DISABLED'));
      expect(logs.single, contains('release'));
      expect(inits, 0);
      expect(runs, 1);
    });

    test('with a DSN, Sentry is initialised with the app runner', () async {
      final (state, logs, inits, runs) = await run(dsn: 'https://k@o/1');
      expect(state, SentryInitState.enabled);
      expect(logs, [sentryInitMessage(SentryInitState.enabled)]);
      expect(inits, 1);
      expect(runs, 1);
    });

    test('default wiring drops events under flutter test (debug mode)',
        () async {
      SentryFlutterOptions? captured;
      await startSentry(
        crash: CrashInventoryAdmission.admittedForTest,
        dsn: 'https://k@o/1',
        environment: 'staging',
        appRunner: () {},
        initializer: (cfg, {appRunner}) async {
          captured = SentryFlutterOptions();
          cfg(captured!);
        },
        log: (_) {},
      );
      expect(await captured!.beforeSend!(SentryEvent(), Hint()), isNull);
    });

    test('startSentry defaults resolve to debug under flutter test', () async {
      expect(kReleaseMode, isFalse);
      final state = await startSentry(
        crash: CrashInventoryAdmission.admittedForTest,
        dsn: '',
        environment: 'x',
        appRunner: () {},
        initializer: (cfg, {appRunner}) async {},
        log: (_) {},
      );
      expect(state, SentryInitState.disabledDebug);
    });

    test('SentryService.init with a DSN but no inventory stays disabled',
        () async {
      addTearDown(() => SentryService.initialisedForTest = false);
      SentryFlutterOptions? captured;
      await SentryService.init(
        appRunner: () {},
        dsn: 'https://k@o.ingest/1',
        initializer: (cfg, {appRunner}) async {
          captured = SentryFlutterOptions();
          cfg(captured!);
        },
      );
      expect(
        SentryService.lastInitState,
        SentryInitState.disabledCrashInventory,
      );
      expect(SentryService.isInitialised, isFalse);
      expect(captured, isNull);
    });

    test('SentryService.init in release without DSN records the loud state',
        () async {
      final logs = <String>[];
      var ran = false;
      await SentryService.init(
        appRunner: () => ran = true,
        dsn: '',
        isReleaseBuild: true,
        log: logs.add,
      );
      expect(ran, isTrue);
      expect(
        SentryService.lastInitState,
        SentryInitState.disabledMissingDsnRelease,
      );
      expect(SentryService.isInitialised, isFalse);
      expect(
        logs,
        [sentryInitMessage(SentryInitState.disabledMissingDsnRelease)],
      );
    });

    test('SentryService.init without DSN records disabledDebug', () async {
      var ran = false;
      await SentryService.init(appRunner: () => ran = true);
      expect(ran, isTrue);
      expect(SentryService.lastInitState, SentryInitState.disabledDebug);
      expect(SentryService.isInitialised, isFalse);
    });
  });

  group('navigation observer', () {
    test('records no auto-transactions; a default observer would', () {
      final off = SentryOptions(dsn: 'https://k@o.ingest/1');
      sentryNavigatorObserver(hub: Hub(off));
      expect(off.sdk.integrations, isNot(contains('UINavigationTracing')));
      // The helper the service uses: active -> Sentry observer without
      // auto-transactions; inactive -> a plain no-op observer.
      final viaHelper = SentryOptions(dsn: 'https://k@o.ingest/1');
      final active = navigatorObserverFor(active: true, hub: Hub(viaHelper));
      expect(active, isA<SentryNavigatorObserver>());
      expect(
        viaHelper.sdk.integrations,
        isNot(contains('UINavigationTracing')),
      );
      final inactive = navigatorObserverFor(active: false);
      expect(inactive, isNot(isA<SentryNavigatorObserver>()));
      final on = SentryOptions(dsn: 'https://k@o.ingest/1');
      SentryNavigatorObserver(hub: Hub(on));
      expect(on.sdk.integrations, contains('UINavigationTracing'));
    });

    test('SentryService.navigatorObserver builds it without auto-transactions',
        () {
      final options = SentryOptions(dsn: 'https://k@o.ingest/1');
      SentryService.initialisedForTest = true;
      SentryService.navigatorHub = Hub(options);
      addTearDown(() {
        SentryService.initialisedForTest = false;
        SentryService.navigatorHub = null;
      });
      final observer = SentryService.navigatorObserver;
      expect(observer, isA<SentryNavigatorObserver>());
      expect(options.sdk.integrations, isNot(contains('UINavigationTracing')));
    });
  });

  group('call-site extras (behaviour: sentry_call_sites_test)', () {
    test('sync queue corruption capture carries only reason and error type',
        () async {
      final storage = FakeSecureStorage();
      await storage.write(
        key: SyncQueuePersistence.storageKey,
        value: 'not json {Jane',
      );
      final captured = <Map<String, dynamic>?>[];
      final persistence = SyncQueuePersistence(
        storage: storage,
        capture: (error, {stackTrace, extras}) {
          captured.add(extras);
          return Future<void>.value();
        },
      );
      await persistence.load();
      expect(captured.single, {
        'reason': 'top_level_unparseable',
        'error_type': 'FormatException',
      });
    });

    test(
        'auth interceptor 5xx keeps the exception class, omitting request metadata',
        () async {
      final transport = _RecordingTransport();
      final flutterOptions = SentryFlutterOptions();
      configureSentryOptions(
        flutterOptions,
        dsn: 'https://k@o.ingest/1',
        environment: 'production',
        dropAll: false,
      );
      await Sentry.init((o) {
        o
          ..dsn = flutterOptions.dsn
          ..beforeSend = flutterOptions.beforeSend
          ..beforeSendTransaction = flutterOptions.beforeSendTransaction
          ..transport = transport;
      });
      addTearDown(Sentry.close);
      SentryService.initialisedForTest = true;
      addTearDown(() {
        SentryService.initialisedForTest = false;
      });

      final req = RequestOptions(
        path: 'https://api.x/students/Jane-Student/grades?name=Jane',
        method: 'POST',
      );
      final handler = _NoopHandler();
      final settled = handler.settled;
      AuthInterceptor(FakeSecureStorage(), Dio()).onError(
        DioException(
          requestOptions: req,
          response: Response<dynamic>(requestOptions: req, statusCode: 503),
          message: 'failed for Jane',
        ),
        handler,
      );
      await settled;
      await Future<void>.delayed(const Duration(milliseconds: 50));
      final wire = await _wireText(transport);
      expect(wire, isNot(contains('"method"')));
      expect(wire, contains('DioException'));
      expect(wire, isNot(contains('"status"')));
      for (final leak in ['Jane', 'api.x', 'students', 'failed for']) {
        expect(wire, isNot(contains(leak)), reason: leak);
      }
    });
  });
}
