import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;

import '../../../core/offline/sync_service_test_helpers.dart';
import '../../../helpers/fake_secure_storage.dart';

class _MessagingAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        user: User(
          id: 'teacher-1',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-07-31T00:00:00Z',
        ),
        tenantId: 'tenant-1',
        roles: ['teacher'],
      );
}

class _EmptyAsyncStorage extends GotrueAsyncStorage {
  const _EmptyAsyncStorage();

  @override
  Future<String?> getItem({required String key}) async => null;

  @override
  Future<void> removeItem({required String key}) async {}

  @override
  Future<void> setItem({required String key, required String value}) async {}
}

class _OfflineMessagesApiClient extends ApiClient {
  _OfflineMessagesApiClient() : super(storage: FakeSecureStorage());

  bool failReads = false;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    if (failReads) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
        message: 'still offline',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: <String, dynamic>{
        'data': <String, dynamic>{
          'data': <dynamic>[],
          'hasMore': false,
        },
      } as T,
    );
  }

  @override
  Future<Response<T>> post<T>(String path, {dynamic data}) {
    throw DioException(
      requestOptions: RequestOptions(path: path),
      type: DioExceptionType.connectionError,
      message: 'offline',
    );
  }
}

Future<void> _waitUntilLoaded(ConversationMessagesController controller) async {
  for (var i = 0; i < 20 && controller.state.isLoading; i++) {
    await Future<void>.delayed(Duration.zero);
  }
  expect(controller.state.isLoading, isFalse);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    await Supabase.initialize(
      url: 'http://127.0.0.1:1',
      publishableKey: 'test-publishable-key',
      accessToken: () async => null,
      authOptions: const FlutterAuthClientOptions(
        localStorage: EmptyLocalStorage(),
        pkceAsyncStorage: _EmptyAsyncStorage(),
      ),
      debug: false,
    );
  });

  tearDownAll(() => Supabase.instance.dispose());

  test('reopening an auto-disposed conversation restores its queued message',
      () async {
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final api = _OfflineMessagesApiClient();
    final container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        authProvider.overrideWith(_MessagingAuth.new),
        syncQueueProvider.overrideWithValue(queue),
      ],
    );
    addTearDown(container.dispose);

    const conversationId = 'conversation-1';
    final firstSubscription = container.listen(
      conversationMessagesProvider(conversationId),
      (_, __) {},
      fireImmediately: true,
    );
    final firstController = firstSubscription.read();
    await _waitUntilLoaded(firstController);

    await firstController.sendMessage('Please keep this message');
    final queuedClientMessageId =
        queue.pending.single.data['clientMessageId'] as String;
    expect(
      firstController.state.messages.single.clientMessageId,
      queuedClientMessageId,
    );

    for (final foreign in <SyncOperation>[
      SyncOperation(
        id: 'other-tenant',
        type: SyncOperationType.create,
        table: 'messages',
        entityId: 'other-tenant',
        tenantId: 'tenant-2',
        userId: 'teacher-1',
        data: const {
          'conversationId': conversationId,
          'content': 'private tenant message',
          'clientMessageId': 'other-tenant',
        },
      ),
      SyncOperation(
        id: 'other-user',
        type: SyncOperationType.create,
        table: 'messages',
        entityId: 'other-user',
        tenantId: 'tenant-1',
        userId: 'teacher-2',
        data: const {
          'conversationId': conversationId,
          'content': 'private user message',
          'clientMessageId': 'other-user',
        },
      ),
      SyncOperation(
        id: 'other-conversation',
        type: SyncOperationType.create,
        table: 'messages',
        entityId: 'other-conversation',
        tenantId: 'tenant-1',
        userId: 'teacher-1',
        data: const {
          'conversationId': 'conversation-2',
          'content': 'different thread',
          'clientMessageId': 'other-conversation',
        },
      ),
    ]) {
      await queue.enqueue(foreign);
    }

    firstSubscription.close();
    await Future<void>.delayed(Duration.zero);
    await Future<void>.delayed(Duration.zero);
    api.failReads = true;

    final secondSubscription = container.listen(
      conversationMessagesProvider(conversationId),
      (_, __) {},
      fireImmediately: true,
    );
    addTearDown(secondSubscription.close);
    final secondController = secondSubscription.read();
    await _waitUntilLoaded(secondController);

    expect(identical(secondController, firstController), isFalse);
    expect(secondController.state.messages, hasLength(1));
    expect(secondController.state.error, isA<DioException>());
    expect(
      secondController.state.messages.single.clientMessageId,
      queuedClientMessageId,
    );
  });
}
