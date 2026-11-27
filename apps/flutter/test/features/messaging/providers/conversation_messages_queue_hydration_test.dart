import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart' show AppDatabase;
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/native_offline_admission.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:drift/native.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;

import '../../../core/offline/sync_service_test_helpers.dart';
import '../../../helpers/async_wait.dart';
import '../../../helpers/fake_secure_storage.dart';
import '../../../helpers/offline_admission_fixtures.dart';
import '../../../helpers/isolated_sync_queue.dart';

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
        organizationId: 'org-1',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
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
  DioExceptionType failureType = DioExceptionType.connectionError;
  List<Map<String, dynamic>> messages = const [];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    if (failReads) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        type: failureType,
        response: failureType == DioExceptionType.badResponse
            ? Response<void>(
                requestOptions: RequestOptions(path: path),
                statusCode: 403,
              )
            : null,
        message: 'still offline',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: <String, dynamic>{
        'data': <String, dynamic>{
          'data': messages,
          'hasMore': false,
        },
      } as T,
    );
  }

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) {
    throw DioException(
      requestOptions: RequestOptions(path: path),
      type: DioExceptionType.connectionError,
      message: 'offline',
    );
  }
}

Future<void> _waitUntilLoaded(ConversationMessagesController controller) async {
  await waitForCondition(
    () => !controller.state.isLoading,
    reason: 'conversation messages to finish loading',
  );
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
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        authProvider.overrideWith(_MessagingAuth.new),
        syncQueueProvider.overrideWithValue(queue),
        appDatabaseProvider.overrideWithValue(db),
        offlineQueueGateProvider.overrideWithValue(
          OfflineQueueGate(
            admitAllCatalogueBoundary,
            organizationId: () => 'org-1',
          ),
        ),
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
    await container.pump();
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

  test('reopening offline restores a non-empty committed conversation',
      () async {
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final api = _OfflineMessagesApiClient()
      ..messages = [
        {
          'id': 'server-message-1',
          'conversationId': 'conversation-1',
          'sender': {'id': 'teacher-2', 'displayName': 'Other Teacher'},
          'content': 'Committed history',
          'contentType': 'text',
          'isEdited': false,
          'createdAt': '2026-08-10T08:00:00.000Z',
        },
      ];
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        authProvider.overrideWith(_MessagingAuth.new),
        syncQueueProvider.overrideWithValue(queue),
        appDatabaseProvider.overrideWithValue(db),
        offlineQueueGateProvider.overrideWithValue(
          OfflineQueueGate(
            admitAllCatalogueBoundary,
            organizationId: () => 'org-1',
          ),
        ),
      ],
    );
    addTearDown(container.dispose);

    const conversationId = 'conversation-1';
    final onlineSubscription = container.listen(
      conversationMessagesProvider(conversationId),
      (_, __) {},
      fireImmediately: true,
    );
    final onlineController = onlineSubscription.read();
    await _waitUntilLoaded(onlineController);
    expect(onlineController.state.messages, isNotEmpty);
    expect(onlineController.state.messages.single.id, 'server-message-1');

    onlineSubscription.close();
    await container.pump();
    api
      ..messages = const []
      ..failReads = true;

    final offlineSubscription = container.listen(
      conversationMessagesProvider(conversationId),
      (_, __) {},
      fireImmediately: true,
    );
    addTearDown(offlineSubscription.close);
    final offlineController = offlineSubscription.read();
    await _waitUntilLoaded(offlineController);

    expect(identical(offlineController, onlineController), isFalse);
    expect(offlineController.state.messages, isNotEmpty);
    expect(offlineController.state.messages.single.id, 'server-message-1');
  });

  test(
      '[R101-6 regression] an authoritative empty refresh prevents deleted '
      'messages from returning offline', () async {
    final queue = isolatedSyncQueue(storage: FakeSecureStorage());
    await queue.init();
    final api = _OfflineMessagesApiClient()
      ..messages = [
        {
          'id': 'deleted-server-message',
          'conversationId': 'conversation-1',
          'sender': {'id': 'teacher-2'},
          'content': 'deleted remotely',
          'createdAt': '2026-08-10T08:00:00.000Z',
        },
      ];
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        authProvider.overrideWith(_MessagingAuth.new),
        syncQueueProvider.overrideWithValue(queue),
        appDatabaseProvider.overrideWithValue(db),
        offlineQueueGateProvider.overrideWithValue(
          OfflineQueueGate(
            admitAllCatalogueBoundary,
            organizationId: () => 'org-1',
          ),
        ),
      ],
    );
    addTearDown(container.dispose);

    final populated = container.listen(
      conversationMessagesProvider('conversation-1'),
      (_, __) {},
      fireImmediately: true,
    );
    await _waitUntilLoaded(populated.read());
    expect(populated.read().state.messages, hasLength(1));
    expect(populated.read().state.messages.single.id, 'deleted-server-message');
    populated.close();
    await container.pump();

    api.messages = const [];
    final refreshed = container.listen(
      conversationMessagesProvider('conversation-1'),
      (_, __) {},
      fireImmediately: true,
    );
    await _waitUntilLoaded(refreshed.read());
    expect(refreshed.read().state.messages, isEmpty);
    expect(refreshed.read().state.messages.length, 0);
    refreshed.close();
    await container.pump();

    api.failReads = true;
    final offline = container.listen(
      conversationMessagesProvider('conversation-1'),
      (_, __) {},
      fireImmediately: true,
    );
    addTearDown(offline.close);
    await _waitUntilLoaded(offline.read());

    expect(offline.read().state.messages, isEmpty);
    expect(offline.read().state.messages.length, 0);
    expect(
      offline
          .read()
          .state
          .messages
          .any((message) => message.id == 'deleted-server-message'),
      isFalse,
    );
  });

  test('a real HTTP rejection never serves cached conversation history',
      () async {
    final queue = isolatedSyncQueue(storage: FakeSecureStorage());
    await queue.init();
    final api = _OfflineMessagesApiClient()
      ..messages = [
        {
          'id': 'cached-private-message',
          'conversationId': 'conversation-1',
          'sender': {'id': 'teacher-2'},
          'content': 'Must not mask a 403',
          'createdAt': '2026-08-10T08:00:00.000Z',
        },
      ];
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        authProvider.overrideWith(_MessagingAuth.new),
        syncQueueProvider.overrideWithValue(queue),
        appDatabaseProvider.overrideWithValue(db),
        offlineQueueGateProvider.overrideWithValue(
          OfflineQueueGate(
            admitAllCatalogueBoundary,
            organizationId: () => 'org-1',
          ),
        ),
      ],
    );
    addTearDown(container.dispose);

    final online = container.listen(
      conversationMessagesProvider('conversation-1'),
      (_, __) {},
      fireImmediately: true,
    );
    final onlineController = online.read();
    await _waitUntilLoaded(onlineController);
    expect(onlineController.state.messages, isNotEmpty);
    online.close();
    await container.pump();
    api
      ..failReads = true
      ..failureType = DioExceptionType.badResponse;

    final rejected = container.listen(
      conversationMessagesProvider('conversation-1'),
      (_, __) {},
      fireImmediately: true,
    );
    addTearDown(rejected.close);
    final rejectedController = rejected.read();
    await _waitUntilLoaded(rejectedController);

    expect(rejectedController.state.messages, isEmpty);
    expect(rejectedController.state.error, isA<DioException>());
  });
}
