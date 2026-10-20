import 'dart:io';

import 'package:brightpath/core/monitoring/sentry_bootstrap.dart';
import 'package:brightpath/core/monitoring/sentry_privacy.dart';
import 'package:brightpath/core/monitoring/sentry_service.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

/// INV-SEC-038: telemetry privacy.
String _lib(String name) =>
    File('lib/core/monitoring/$name').readAsStringSync();

final _leakEnabled = RegExp(
  r'(attachScreenshot|attachViewHierarchy|sendDefaultPii)\s*=\s*true',
);

SentryEvent _leakyEvent({Object? throwable}) => SentryEvent(
      throwable: throwable,
      serverName: 'host-of-student-laptop',
      message: const SentryMessage('Grade for Jane Student failed'),
      tags: {'screen': 'grades'},
      transaction: '/grades',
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
        const SentryException(type: 'StateError', value: 'queue had Jane'),
      ],
      contexts: Contexts()
        ..['extras'] = {
          'reason': 'x',
          'url': 'https://api.x/students/123',
          'error': 'FormatException: Jane Student',
        }
        ..['device'] = {'name': 'phone'},
      user: SentryUser(
        id: 'opaque-1',
        email: 'parent@school.ke',
        username: 'jane',
        name: 'Jane Student',
        ipAddress: '10.0.0.1',
        segment: 'vip',
        geo: SentryGeo(city: 'Nairobi', countryCode: 'KE'),
        data: {'tenant_id': 't1', 'roles': 'teacher', 'phone': '+254700'},
      ),
    );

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

    // Reading attachViewHierarchy needs an experimental_member_use ignore,
    // so the view-hierarchy guard is pinned on the source instead.
    test('source disables view hierarchy and never enables the leaks', () {
      final src = _lib('sentry_privacy.dart');
      expect(src, contains('options.attachViewHierarchy = false;'));
      for (final f in [
        'sentry_privacy.dart',
        'sentry_bootstrap.dart',
        'sentry_service.dart',
      ]) {
        expect(
          _lib(f),
          isNot(matches(_leakEnabled)),
          reason: f,
        );
      }
    });
  });

  group('configureSentryOptions (init wiring)', () {
    SentryFlutterOptions configured({required bool dropAll, String env = 'x'}) {
      final options = SentryFlutterOptions()
        ..attachScreenshot = true
        ..sendDefaultPii = true;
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
    });

    test('beforeSend scrubs PII when not dropping', () async {
      final o = configured(dropAll: false);
      final out = await o.beforeSend!(_leakyEvent(), Hint());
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
      expect(user.id, 'opaque-1');
      expect(user.email, isNull);
      expect(user.username, isNull);
      expect(user.name, isNull);
      expect(user.ipAddress, isNull);
      expect(user.toJson().containsKey('segment'), isFalse);
      expect(user.toJson().containsKey('geo'), isFalse);
      expect(user.data, {'tenant_id': 't1', 'roles': 'teacher'});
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

    test('keeps only allow-listed extras, other contexts and tags', () {
      expect(out.contexts['extras'], {'reason': 'x'});
      expect(out.contexts['device'], {'name': 'phone'});
      expect(out.tags, {'screen': 'grades'});
      expect(out.transaction, '/grades');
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
        SentryEvent(user: SentryUser(id: 'u', email: 'a@b.c')),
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
        SentryUser(id: 'u', data: {'tenant_id': '', 'roles': ''}),
      )!;
      expect(u.data, isNull);
    });
  });

  group('buildSentryUser', () {
    test('never carries an email and keeps id + triage data', () {
      final u = buildSentryUser(
        id: 'u1',
        tenantId: 't1',
        roles: ['teacher', 'nurse'],
      )!;
      expect(u.id, 'u1');
      expect(u.email, isNull);
      expect(u.username, isNull);
      expect(u.data, {'tenant_id': 't1', 'roles': 'teacher,nurse'});
    });

    test('null or empty id means signed out', () {
      expect(buildSentryUser(), isNull);
      expect(buildSentryUser(id: '', tenantId: 't'), isNull);
    });

    test('empty tenant and empty roles are omitted', () {
      final u = buildSentryUser(id: 'u', tenantId: '', roles: ['', '']);
      expect(u!.data, isNull);
    });

    test('SentryService.setUser has no email parameter', () {
      expect(_lib('sentry_service.dart'), isNot(contains('String? email')));
      expect(_lib('sentry_privacy.dart'), isNot(contains('email:')));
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

    test('scrubs and keeps other events', () {
      final out = filterSentryEvent(
        SentryEvent(
          throwable: Exception('boom'),
          user: SentryUser(id: 'u', email: 'a@b.c'),
        ),
        dropAll: false,
      );
      expect(out!.user!.email, isNull);
      expect(out.user!.id, 'u');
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
          resolveSentryInitState(dsn: 'https://k@o/1', isReleaseBuild: release),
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

    test('SentryService.init without DSN records disabledDebug', () async {
      var ran = false;
      await SentryService.init(appRunner: () => ran = true);
      expect(ran, isTrue);
      expect(SentryService.lastInitState, SentryInitState.disabledDebug);
      expect(SentryService.isInitialised, isFalse);
    });
  });

  group('capture call sites stay free of raw URLs and error text', () {
    test('auth interceptor and sync queue send only fixed extras', () {
      final api = File('lib/core/api/auth_interceptor.dart');
      final queue = File('lib/core/offline/sync_queue_persistence.dart');
      expect(api.readAsStringSync(), isNot(contains("'url':")));
      final rawError = contains("'error': e.toString()");
      expect(queue.readAsStringSync(), isNot(rawError));
    });
  });
}
