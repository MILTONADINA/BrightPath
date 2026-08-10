import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/offline/sync_owner_scope.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/messaging/data/conversation_start_service.dart';
import 'package:brightpath/features/messaging/data/message_replay_dispatch.dart';

void main() {
  late List<SyncOperation> queued;
  late List<List<String>> creates;

  ConversationStartService service({
    bool online = true,
    Object? createError,
  }) =>
      ConversationStartService(
        create: ({required participantIds, type = 'direct', name}) async {
          creates.add(participantIds);
          if (createError != null) throw createError;
          return 'conversation-server';
        },
        isOnline: () => online,
        enqueue: (operation) async => queued.add(operation),
        owner: () => SyncOwnerScope.require(
          tenantId: 'tenant-1',
          userId: 'user-1',
        ),
        newId: () => 'local-1',
      );

  setUp(() {
    queued = [];
    creates = [];
  });

  test('offline start writes an owner-scoped replay action before success',
      () async {
    final result = await service(online: false).start(['recipient-1']);

    expect(result.queuedOffline, isTrue);
    expect(result.conversationId, isNull);
    expect(creates, isEmpty);
    expect(queued, hasLength(1));
    final operation = queued.single;
    expect(operation.table, 'messages');
    expect(operation.tenantId, 'tenant-1');
    expect(operation.userId, 'user-1');
    expect(operation.data[offlineActionKey], createConversationOfflineAction);
    expect(operation.data['participantIds'], ['recipient-1']);
  });

  test('connectivity loss during create falls back to the durable action',
      () async {
    final error = DioException(
      requestOptions: RequestOptions(path: '/conversations'),
      type: DioExceptionType.connectionError,
    );

    final result = await service(createError: error).start(['recipient-1']);

    expect(result.queuedOffline, isTrue);
    expect(creates, [
      ['recipient-1'],
    ]);
    expect(queued, hasLength(1));
  });

  test('HTTP rejection is surfaced and never converted into a queued create',
      () async {
    final options = RequestOptions(path: '/conversations');
    final error = DioException(
      requestOptions: options,
      type: DioExceptionType.badResponse,
      response: Response<void>(requestOptions: options, statusCode: 403),
    );

    await expectLater(
      service(createError: error).start(['recipient-1']),
      throwsA(same(error)),
    );
    expect(queued, isEmpty);
  });

  test('online success returns the server id without touching the queue',
      () async {
    final result = await service().start(['recipient-1']);

    expect(result.queuedOffline, isFalse);
    expect(result.conversationId, 'conversation-server');
    expect(queued, isEmpty);
  });
}
