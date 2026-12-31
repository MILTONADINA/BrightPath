import 'package:brightpath/features/notifications/data/generated_notification_feed.dart';
import 'package:brightpath/features/notifications/domain/notification_feed.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'notification_session_fixtures.dart';

/// features/feature-09 NI-5: the port over the generated client, fed the
/// server's own wire bodies.
void main() {
  final wire = wireFixture();

  (GeneratedNotificationFeed, StubTransport) feedOver(
    Future<ResponseBody> Function(RequestOptions request) answer,
  ) {
    final transport = StubTransport(answer);
    return (GeneratedNotificationFeed(stubDio(transport)), transport);
  }

  GeneratedNotificationFeed answering(Object? body, [int status = 200]) =>
      feedOver((_) async => jsonBody(body, status)).$1;

  GeneratedNotificationFeed failing(DioExceptionType type) => feedOver(
        (request) async =>
            throw DioException(requestOptions: request, type: type),
      ).$1;

  Map<String, Object?> refusal(String code) => {
        'success': false,
        'error': {'code': code, 'message': 'refused'},
      };

  test('a page decodes the enveloped list and its cursor', () async {
    final (feed, transport) = feedOver((_) async => jsonBody(wire['list']));
    final result = await feed.page(limit: 25);
    final page = result as NotificationPageLoaded;
    expect(page.items.map((n) => n.title), ['Subject 3', 'Subject 2']);
    expect(page.items.map((n) => n.read), [false, true]);
    expect(page.items.first.data, {
      'route': '/messages/abc',
      'type': 'message',
      'id': 'abc',
    });
    expect(page.items.last.data, isEmpty);
    expect(page.items.first.createdAt, DateTime.utc(2026, 1, 1, 0, 0, 3));
    expect(page.nextCursor, startsWith('eyJ'));
    final request = transport.requests.single;
    expect(request.method, 'GET');
    expect(request.path, '/notifications');
    expect(request.queryParameters, {'limit': 25});
  });

  test('the next page sends the cursor back', () async {
    final (feed, transport) = feedOver((_) async => jsonBody(wire['list']));
    await feed.page(limit: 25, after: 'c2');
    expect(
      transport.requests.single.queryParameters,
      {'limit': 25, 'after': 'c2'},
    );
  });

  test('the unread count decodes, and a failure is unknown', () async {
    expect(await answering(wire['unreadCount']).unreadCount(), 2);
    expect(await answering(refusal('X'), 500).unreadCount(), isNull);
  });

  test('mark-read decodes the bare receipt and sends an intent key', () async {
    final (feed, transport) = feedOver((_) async => jsonBody(wire['markRead']));
    expect(await feed.markRead('n1'), MarkReadOutcome.read);
    expect(await feed.markRead('n1'), MarkReadOutcome.read);
    expect(transport.requests.first.method, 'POST');
    expect(transport.requests.first.path, '/notifications/n1/read');
    final keys =
        transport.requests.map((r) => r.headers['Idempotency-Key']).toList();
    expect(keys, everyElement(isA<String>()));
    expect(keys.toSet(), hasLength(2));
  });

  test('a receipt that says not read is not a read', () async {
    final feed = answering({'success': true, 'read': false});
    expect(await feed.markRead('n1'), MarkReadOutcome.notRecorded);
  });

  for (final (name, status, body) in <(String, int, Object?)>[
    ('a forbidden caller', 403, refusal('FORBIDDEN')),
    ('an expired session', 401, refusal('UNAUTHORIZED')),
    ('a disabled operation', 404, refusal('RELEASE.OPERATION.DISABLED')),
    ('no release authority', 503, refusal('RELEASE_AUTHORITY_UNAVAILABLE')),
  ]) {
    test('$name refuses the page', () async {
      final result = await answering(body, status).page(limit: 25);
      expect(result, isA<NotificationPageRefused>());
    });
  }

  test('a 401 on mark-read is a failed mark, not a refusal', () async {
    // The transport does not resend a POST after refreshing the session.
    final feed = answering(refusal('UNAUTHORIZED'), 401);
    expect(await feed.markRead('n1'), MarkReadOutcome.failed);
  });

  test('a refused mark-read is a refusal', () async {
    final feed = answering(refusal('RELEASE.OPERATION.DISABLED'), 404);
    expect(await feed.markRead('n1'), MarkReadOutcome.refused);
  });

  // Whatever the app's transport classifier calls unavailable: nothing
  // reached the server.
  for (final type in [
    DioExceptionType.connectionError,
    DioExceptionType.connectionTimeout,
    DioExceptionType.badCertificate,
  ]) {
    test('${type.name} is offline', () async {
      final feed = failing(type);
      expect(await feed.page(limit: 25), isA<NotificationPageOffline>());
      expect(await feed.markRead('n1'), MarkReadOutcome.offline);
    });
  }

  test('a mark that may have arrived is failed, never "nothing saved"',
      () async {
    final feed = failing(DioExceptionType.receiveTimeout);
    expect(await feed.markRead('n1'), MarkReadOutcome.failed);
  });

  for (final (name, status, body) in <(String, int, Object?)>[
    ('a server error', 500, refusal('INTERNAL')),
    ('another 503', 503, refusal('UPSTREAM_DOWN')),
    ('a body that is not the contract', 200, <String, Object?>{'x': 1}),
  ]) {
    test('$name is a failure, never an empty page', () async {
      final result = await answering(body, status).page(limit: 25);
      expect(result, isA<NotificationPageFailed>());
    });
  }
}
