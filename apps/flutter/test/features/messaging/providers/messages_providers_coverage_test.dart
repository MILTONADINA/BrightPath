// ignore_for_file: unused_element_parameter
// test/features/messaging/providers/messages_providers_coverage_test.dart
//
// Coverage-focused tests for lib/features/messaging/providers/messages_providers.dart.
//
// What this file drives:
//   - messagesRepositoryProvider  → resolves a real MessagesRepository wired to
//                                    a fake ApiClient (no network, no Supabase).
//   - conversationsProvider        → ConversationsNotifier.build() success +
//                                    error branches, and refresh() (which sets
//                                    AsyncLoading then re-fetches via
//                                    AsyncValue.guard).
//
// Deliberately NOT exercised (would touch forbidden platform/Supabase code):
//   - conversationMessagesProvider / conversationMessagesStateProvider both
//     construct the PRODUCTION ConversationMessagesController, whose constructor
//     calls _subscribeToRealtime() → Supabase.instance.client. Per the test
//     rules we never touch Supabase.instance, so those families are left alone.
//
// Every collaborator that would otherwise hit the network, secure storage, or
// Supabase is faked:
//   - apiClientProvider → a fake ApiClient (super(storage: FakeSecureStorage)).

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../../../helpers/fake_auth_notifier.dart';
import '../../../helpers/fake_secure_storage.dart';

// ---------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------

/// Fake ApiClient that returns canned conversation payloads for GET requests.
/// Subclasses ApiClient with FakeSecureStorage so no platform channel or real
/// network is ever touched.
class _FakeApiClient extends ApiClient {
  /// Conversation JSON list returned by GET /messages/conversations.
  List<Map<String, dynamic>> conversations;

  /// When true, every GET throws to drive the error branch.
  bool shouldThrow;

  /// Counts how many times listConversations hit the network so we can prove
  /// refresh() re-fetches.
  int getCount = 0;

  _FakeApiClient({
    this.conversations = const [],
    this.shouldThrow = false,
  }) : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    getCount++;
    if (shouldThrow) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        message: 'network error',
      );
    }
    final body = <String, dynamic>{'data': conversations};
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: body as T,
    );
  }
}

class _MutableMessagingAuth extends FakeAuthNotifier {
  _MutableMessagingAuth() : super(fakeUserId: 'user-a');

  void switchTo(String userId) {
    state = AuthState(
      status: AuthStatus.authenticated,
      tenantId: 'tenant-1',
      // tenantClockProvider fails closed for a signed-in tenant with no zone
      tenantTimezone: 'Africa/Nairobi',
      roles: const ['teacher'],
      user: User(
        id: userId,
        appMetadata: const {},
        userMetadata: const {},
        aud: 'authenticated',
        createdAt: '2026-01-01T00:00:00Z',
      ),
    );
  }

  void updateRoles() => state = state.copyWith(roles: const ['admin']);

  void expireSession() => state = state.signedOut();
}

Map<String, dynamic> _conversationJson(String id, {String? title}) => {
      'id': id,
      'type': 'direct',
      if (title != null) 'title': title,
      'participants': <dynamic>[],
      'unreadCount': 0,
      'createdAt': '2026-01-01T00:00:00.000Z',
    };

ProviderContainer _containerWith(_FakeApiClient api) {
  return ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(api),
      authProvider.overrideWith(
        () => FakeAuthNotifier(fakeUserId: 'user-a'),
      ),
    ],
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('messagesRepositoryProvider', () {
    test('resolves a MessagesRepository backed by the overridden ApiClient',
        () {
      final api = _FakeApiClient();
      final container = _containerWith(api);
      addTearDown(container.dispose);

      final repo = container.read(messagesRepositoryProvider);
      expect(repo, isA<MessagesRepository>());
    });

    test('repository instance is memoized across reads', () {
      final api = _FakeApiClient();
      final container = _containerWith(api);
      addTearDown(container.dispose);

      final a = container.read(messagesRepositoryProvider);
      final b = container.read(messagesRepositoryProvider);
      expect(identical(a, b), isTrue);
    });

    test('the resolved repository actually performs requests via the fake api',
        () async {
      final api = _FakeApiClient(
        conversations: [_conversationJson('c-1', title: 'Hello')],
      );
      final container = _containerWith(api);
      addTearDown(container.dispose);

      final repo = container.read(messagesRepositoryProvider);
      final list = await repo.listConversations();

      expect(list, hasLength(1));
      expect(list.first.id, 'c-1');
      expect(api.getCount, 1);
    });
  });

  group('conversationsProvider — build()', () {
    test('emits the conversations returned by the repository', () async {
      final api = _FakeApiClient(
        conversations: [
          _conversationJson('c-1', title: 'One'),
          _conversationJson('c-2', title: 'Two'),
        ],
      );
      final container = _containerWith(api);
      addTearDown(container.dispose);

      final result = await container.read(conversationsProvider.future);

      expect(result, hasLength(2));
      expect(result.map((c) => c.id), ['c-1', 'c-2']);
      expect(container.read(conversationsProvider).hasValue, isTrue);
    });

    test('emits an empty list when the repository returns none', () async {
      final api = _FakeApiClient(conversations: const []);
      final container = _containerWith(api);
      addTearDown(container.dispose);

      final result = await container.read(conversationsProvider.future);
      expect(result, isEmpty);
    });

    test('publishes the server-cap completeness signal with the inbox',
        () async {
      final api = _FakeApiClient(
        conversations: [
          for (var index = 0; index < conversationListServerCap; index++)
            _conversationJson('conversation-$index'),
        ],
      );
      final container = _containerWith(api);
      addTearDown(container.dispose);

      final result = await container.read(conversationsProvider.future);
      expect(result, hasLength(conversationListServerCap));
      expect(container.read(conversationsMayBeTruncatedProvider), isTrue);
    });

    test('account switch cannot retain the previous inbox', () async {
      final api = _FakeApiClient(
        conversations: [_conversationJson('conversation-a')],
      );
      final auth = _MutableMessagingAuth();
      final container = ProviderContainer(
        overrides: [
          apiClientProvider.overrideWithValue(api),
          authProvider.overrideWith(() => auth),
        ],
      );
      addTearDown(container.dispose);
      container.read(authProvider);

      final first = await container.read(conversationsProvider.future);
      expect(first.map((conversation) => conversation.id), ['conversation-a']);
      api.conversations = [_conversationJson('conversation-b')];

      auth.expireSession();
      await Future<void>.delayed(Duration.zero);
      final signedOut = await container.read(conversationsProvider.future);
      expect(signedOut, isEmpty);
      expect(
        api.getCount,
        1,
        reason: 'signed-out state must not fetch an inbox',
      );

      auth.switchTo('user-b');
      await Future<void>.delayed(Duration.zero);

      final second = await container.read(conversationsProvider.future);
      expect(api.getCount, 2);
      expect(second.map((conversation) => conversation.id), ['conversation-b']);
    });

    test('same-account role refresh does not refetch the inbox', () async {
      final api = _FakeApiClient(
        conversations: [_conversationJson('conversation-a')],
      );
      final auth = _MutableMessagingAuth();
      final container = ProviderContainer(
        overrides: [
          apiClientProvider.overrideWithValue(api),
          authProvider.overrideWith(() => auth),
        ],
      );
      addTearDown(container.dispose);
      container.read(authProvider);
      await container.read(conversationsProvider.future);

      auth.updateRoles();
      await Future<void>.delayed(Duration.zero);

      expect(api.getCount, 1);
      expect(
        container.read(conversationsProvider).requireValue.single.id,
        'conversation-a',
      );
    });

    // NOTE: the AsyncNotifier build()-throws → AsyncError path is intentionally
    // not asserted here — Riverpod 3.x leaves `.future` pending when build()
    // throws and no frame pumps, which hangs the test. The error path is
    // exercised via refresh() below (which fails after a successful build).
  });

  group('ConversationsNotifier.refresh()', () {
    test('re-fetches and replaces the value, hitting the network again',
        () async {
      final api = _FakeApiClient(
        conversations: [_conversationJson('c-1')],
      );
      final container = _containerWith(api);
      addTearDown(container.dispose);

      // Prime the initial build.
      final first = await container.read(conversationsProvider.future);
      expect(first, hasLength(1));
      expect(api.getCount, 1);

      // Change the data the backend will return, then refresh.
      api.conversations = [
        _conversationJson('c-2'),
        _conversationJson('c-3'),
      ];

      final notifier = container.read(conversationsProvider.notifier);
      await notifier.refresh();

      final refreshed = container.read(conversationsProvider);
      expect(refreshed.hasValue, isTrue);
      expect(refreshed.requireValue.map((c) => c.id), ['c-2', 'c-3']);
      expect(api.getCount, 2);
    });

    test('refresh() ends in AsyncError when the re-fetch fails', () async {
      final api = _FakeApiClient(
        conversations: [_conversationJson('c-1')],
      );
      final container = _containerWith(api);
      addTearDown(container.dispose);

      await container.read(conversationsProvider.future);

      // Make the next fetch fail.
      api.shouldThrow = true;

      final notifier = container.read(conversationsProvider.notifier);
      await notifier.refresh();

      final state = container.read(conversationsProvider);
      expect(state.hasError, isTrue);
      expect(state.error, isA<DioException>());
    });
  });

  group('re-exports', () {
    test(
        'ConversationMessagesState and ConversationMessagesController are '
        'visible through messages_providers.dart', () {
      // These symbols are re-exported by messages_providers.dart; referencing
      // them here proves the `export ... show` line compiles and is reachable.
      const stateType = ConversationMessagesState;
      expect(stateType, isNotNull);
      expect(ConversationMessagesController, isNotNull);
    });
  });
}
