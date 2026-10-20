import 'dart:convert';

import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/monitoring/sentry_bootstrap.dart';
import 'package:brightpath/core/monitoring/sentry_service.dart';
import 'package:brightpath/core/offline/sync_queue_persistence.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

import '../../helpers/fake_secure_storage.dart';

/// INV-SEC-038: what the real app call sites hand to Sentry is scrubbed, as
/// observed on the wire (the envelope the transport receives).
class _Wire implements Transport {
  final List<String> bodies = [];

  @override
  Future<SentryId?> send(SentryEnvelope envelope) async {
    for (final i in envelope.items) {
      bodies.add(utf8.decode(await i.dataFactory()));
    }
    return envelope.header.eventId;
  }

  String get all => bodies.join('\n');
}

class _NoopHandler extends ErrorInterceptorHandler {
  Future<void> get settled => future.then<void>((_) {}, onError: (_) {});
}

Future<_Wire> _startSentry() async {
  final wire = _Wire();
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
      ..environment = flutterOptions.environment
      ..beforeSend = flutterOptions.beforeSend
      ..beforeSendTransaction = flutterOptions.beforeSendTransaction
      ..beforeBreadcrumb = flutterOptions.beforeBreadcrumb
      ..sendDefaultPii = flutterOptions.sendDefaultPii
      ..transport = wire;
  });
  SentryService.initialisedForTest = true;
  addTearDown(() async {
    SentryService.initialisedForTest = false;
    await Sentry.close();
  });
  return wire;
}

void main() {
  test('captureException: free text extras, name and exception text', () async {
    final wire = await _startSentry();
    await SentryService.captureException(
      StateError('Grade for Jane Student failed'),
      extras: {
        'url': 'https://api.x/students/123',
        'error': 'FormatException: Jane Student',
        'reason': 'jane_doe',
        'status': 502,
      },
      screenName: 'Jane Student',
    );
    expect(wire.bodies, isNotEmpty);
    expect(wire.all, contains('StateError'));
    expect(wire.all, contains('"status":502'));
    for (final leak in ['Jane', 'api.x', 'jane_doe', 'Grade for']) {
      expect(wire.all, isNot(contains(leak)), reason: leak);
    }
  });

  test('captureMessage: message text and free text extras stay off the wire',
      () async {
    final wire = await _startSentry();
    await SentryService.captureMessage(
      'Grade for Jane Student failed',
      level: SentryLevel.warning,
      extras: {
        'url': 'https://api.x/students/123',
        'reason': 'jane_doe',
        'status': 502,
      },
    );
    expect(wire.bodies, isNotEmpty);
    expect(wire.all, contains('"status":502'));
    for (final leak in ['Jane', 'api.x', 'jane_doe', 'Grade for']) {
      expect(wire.all, isNot(contains(leak)), reason: leak);
    }
  });

  test('addBreadcrumb: message, data and free-text labels stay off the wire',
      () async {
    final wire = await _startSentry();
    SentryService.addBreadcrumb(
      message: 'Opened Jane Student',
      category: 'jane@x.com',
      data: {'student': 'Jane', 'url': 'https://api.x/students/123'},
    );
    SentryService.addBreadcrumb(message: 'Tapped Jane', category: 'ui.click');
    await SentryService.captureException(StateError('boom'));
    expect(wire.bodies, isNotEmpty);
    expect(wire.all, contains('"category":"ui.click"'));
    for (final leak in ['Jane', 'jane@x.com', 'api.x', 'Opened', 'Tapped']) {
      expect(wire.all, isNot(contains(leak)), reason: leak);
    }
  });

  test('auth interceptor 5xx: the request URL never reaches the wire',
      () async {
    final wire = await _startSentry();
    final interceptor = AuthInterceptor(FakeSecureStorage(), Dio());
    final req = RequestOptions(
      path: 'https://api.x/students/Jane-Student/grades?name=Jane',
      method: 'POST',
    );
    final handler = _NoopHandler();
    final settled = handler.settled;
    interceptor.onError(
      DioException(
        requestOptions: req,
        response: Response<dynamic>(requestOptions: req, statusCode: 503),
        message: 'failed for Jane',
      ),
      handler,
    );
    await settled;
    await Future<void>.delayed(const Duration(milliseconds: 50));
    expect(wire.bodies, isNotEmpty);
    expect(wire.all, contains('"method":"POST"'));
    expect(wire.all, contains('"status":503'));
    for (final leak in ['Jane', 'api.x', 'students', 'failed for']) {
      expect(wire.all, isNot(contains(leak)), reason: leak);
    }
  });

  test('sync queue corruption: error text is replaced by the type name',
      () async {
    final wire = await _startSentry();
    final storage = FakeSecureStorage();
    await storage.write(
      key: SyncQueuePersistence.storageKey,
      value: 'not json {Jane Student',
    );
    final captured = <Map<String, dynamic>?>[];
    final persistence = SyncQueuePersistence(
      storage: storage,
      capture: (error, {stackTrace, extras}) {
        captured.add(extras);
        return SentryService.captureException(
          error,
          stackTrace: stackTrace,
          extras: extras,
        );
      },
    );
    await persistence.load();
    expect(captured.single, {
      'reason': 'top_level_unparseable',
      'error_type': 'FormatException',
    });
    expect(wire.all, contains('top_level_unparseable'));
    expect(wire.all, contains('FormatException'));
    expect(wire.all, isNot(contains('Jane')));
  });
}
