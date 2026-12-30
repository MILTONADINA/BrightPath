import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/realtime/event_feed_gateway.dart';
import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../helpers/fake_secure_storage.dart';

class _TypedEventsApiClient extends ApiClient {
  _TypedEventsApiClient(this.envelope) : super(storage: FakeSecureStorage());

  final EventsControllerList200Response envelope;
  String? requestedAfter;
  int? requestedLimit;

  @override
  Future<Response<EventsControllerList200Response>> listDurableEvents({
    String? after,
    int limit = 25,
  }) async {
    requestedAfter = after;
    requestedLimit = limit;
    return Response(
      data: envelope,
      requestOptions: RequestOptions(path: '/events'),
      statusCode: 200,
    );
  }
}

EventsControllerList200Response _generatedEnvelope() {
  final decoded = standardSerializers.deserializeWith(
    EventsControllerList200Response.serializer,
    {
      'success': true,
      'data': {
        'events': [
          {
            'id': '11111111-1111-4111-8111-111111111111',
            'type': 'new_message',
            'entity_type': 'conversation_message',
            'entity_id': '22222222-2222-4222-8222-222222222222',
            'payload': {'conversationId': 'conversation-1'},
            'occurred_at': '2026-09-04T12:00:00.000Z',
          },
        ],
        'pagination': 'LIVE_KEYSET',
        'next_cursor': 'signed_cursor',
        'has_more': false,
        'resync_required': false,
        'retry_after_ms': 10000,
      },
      'meta': {'count': 1},
    },
  );
  if (decoded == null) throw StateError('Fixture did not deserialize');
  return decoded;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('gateway uses generated envelope and preserves typed hint semantics',
      () async {
    final api = _TypedEventsApiClient(_generatedEnvelope());

    final page = await NestEventFeedGateway(api).fetch(
      after: 'prior_cursor',
      limit: 40,
    );

    expect(api.requestedAfter, 'prior_cursor');
    expect(api.requestedLimit, 40);
    expect(page.nextCursor, 'signed_cursor');
    expect(page.retryAfter, const Duration(seconds: 10));
    expect(page.events.single.type, EventFeedItemDtoTypeEnum.newMessage);
    expect(page.events.single.payload, {'conversationId': 'conversation-1'});
  });

  test('cursor persistence is isolated by tenant and user principal', () async {
    SharedPreferences.setMockInitialValues({});
    final first = SharedPreferencesEventCursorStore(
      tenantId: 'tenant-a',
      userId: 'user-a',
    );
    final otherTenant = SharedPreferencesEventCursorStore(
      tenantId: 'tenant-b',
      userId: 'user-a',
    );
    final samePrincipal = SharedPreferencesEventCursorStore(
      tenantId: 'tenant-a',
      userId: 'user-a',
    );

    await first.write('cursor_a');

    expect(await otherTenant.read(), isNull);
    expect(await samePrincipal.read(), 'cursor_a');
  });
}
