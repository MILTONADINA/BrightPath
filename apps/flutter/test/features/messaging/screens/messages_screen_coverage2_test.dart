import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart'
    show syncQueueProvider;
import '../../../core/offline/sync_service_test_helpers.dart'
    show InMemorySyncQueueLock;
// test/features/messaging/screens/messages_screen_coverage2_test.dart
//
// Round-2 coverage for lib/features/messaging/screens/messages_screen.dart.
//
// The existing split tests (messages_screen_mobile/tablet/desktop_test.dart)
// only render each ResponsiveBuilder branch in its *initial* state. They never
// fire the three callbacks wired by MessagesScreen.build():
//
//   1. mobile  -> onConversationTap: (id) => context.push('/messages/$id')
//   2. tablet  -> onConversationSelected: (id) => setState(...)  [wideLayout=false]
//   3. desktop -> onConversationSelected: (id) => setState(...)  [wideLayout=true]
//
// This file drives exactly those callbacks:
//   - Mobile: tap a conversation tile and assert context.push navigates to
//     '/messages/<id>' (via a real GoRouter that records the location).
//   - Tablet/Desktop: tap a tile and assert _selectedConversationId is set,
//     flipping the detail panel from EmptyDetail ("Select a conversation") to
//     the embedded ConversationDetailScreen.
//
// Everything that would otherwise hit the network / Supabase is faked:
//   - apiClientProvider          -> ApiClient(super(storage: FakeSecureStorage))
//   - conversationsProvider      -> StubConversationsNotifier (shared helper)
//   - authProvider               -> StubAuthNotifier (shared helper)
//   - conversationMessagesProvider / conversationMessagesStateProvider families
//     are overridden so the embedded ConversationDetailScreen renders without
//     constructing the production controller (which subscribes to Supabase
//     Realtime in its constructor).

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
// flutter_riverpod 3.x does not re-export the `Override` type from its main
// barrel; it lives in the `misc.dart` sub-library. Import it so the helper
// signature below (`List<Override>`) resolves.
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';
import 'package:brightpath/features/messaging/screens/messages_screen.dart';

import '../../../helpers/fake_secure_storage.dart';
import 'messages_screen_test_helpers.dart';

// ---------------------------------------------------------------------------
// Fakes for the embedded ConversationDetailScreen (tablet/desktop select path)
// ---------------------------------------------------------------------------

/// Minimal ApiClient with no network/platform channels — backs a fake repo.
class _FakeApiClient extends ApiClient {
  _FakeApiClient() : super(storage: FakeSecureStorage());
}

/// Builds a controller via the @visibleForTesting constructor, which skips
/// _loadInitial() and _subscribeToRealtime() (no Supabase.instance touch).
ConversationMessagesController _fakeController(String conversationId) {
  return ConversationMessagesController.forTesting(
    repo: MessagesRepository(_FakeApiClient()),
    conversationId: conversationId,
    currentUserId: '',
  );
}

/// Override list that makes the embedded ConversationDetailScreen renderable
/// without touching the production controller or Supabase.
List<Override> _detailOverrides() => [
      apiClientProvider.overrideWithValue(_FakeApiClient()),
      // Controller family: hand back the test-only controller so the
      // post-frame markAsRead() read in initState resolves to a safe stub.
      conversationMessagesProvider.overrideWith(
        (ref, conversationId) => _fakeController(conversationId),
      ),
      // State family: a fixed, already-loaded empty state stream so the body
      // renders deterministically (no spinner, no network).
      conversationMessagesStateProvider.overrideWith(
        (ref, conversationId) => Stream.value(
          const ConversationMessagesState(isLoading: false),
        ),
      ),
    ];

Widget _routedMobileScreen({
  required List<Conversation> conversations,
  required List<String> pushed,
}) {
  final router = GoRouter(
    routes: [
      GoRoute(path: '/', builder: (_, __) => const MessagesScreen()),
      GoRoute(
        path: '/messages/:id',
        builder: (context, state) {
          pushed.add(state.uri.toString());
          return const Scaffold(body: Text('DETAIL ROUTE'));
        },
      ),
    ],
  );

  return ProviderScope(
    overrides: [
      syncQueueProvider.overrideWith((ref) {
        final queue = SyncQueueManager(
          storage: FakeSecureStorage(),
          lock: InMemorySyncQueueLock(),
        );
        ref.onDispose(queue.dispose);
        return queue;
      }),
      authProvider.overrideWith(() => StubAuthNotifier()),
      conversationsProvider.overrideWith(
        () => StubConversationsNotifier(AsyncValue.data(conversations)),
      ),
    ],
    child: MaterialApp.router(routerConfig: router),
  );
}

Widget _masterDetailScreen({
  required List<Conversation> conversations,
}) {
  return ProviderScope(
    overrides: [
      syncQueueProvider.overrideWith((ref) {
        final queue = SyncQueueManager(
          storage: FakeSecureStorage(),
          lock: InMemorySyncQueueLock(),
        );
        ref.onDispose(queue.dispose);
        return queue;
      }),
      authProvider.overrideWith(() => StubAuthNotifier()),
      conversationsProvider.overrideWith(
        () => StubConversationsNotifier(AsyncValue.data(conversations)),
      ),
      ..._detailOverrides(),
    ],
    child: const MaterialApp(home: MessagesScreen()),
  );
}

void main() {
  // -------------------------------------------------------------------------
  // 1. Mobile branch: onConversationTap -> context.push('/messages/$id').
  // -------------------------------------------------------------------------
  group('MessagesScreen — mobile onConversationTap callback', () {
    testWidgets('tapping a conversation pushes /messages/<id>', (tester) async {
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final pushed = <String>[];
      await tester.pumpWidget(
        _routedMobileScreen(
          conversations: [makeConv('c-42', title: 'Parent — Bola')],
          pushed: pushed,
        ),
      );
      await tester.pump();

      expect(find.text('Parent — Bola'), findsOneWidget);
      expect(pushed, isEmpty);

      await tester.tap(find.text('Parent — Bola'));
      await tester.pumpAndSettle();

      // The mobile branch's onConversationTap fired context.push.
      expect(pushed, contains('/messages/c-42'));
      expect(find.text('DETAIL ROUTE'), findsOneWidget);
    });
  });

  // -------------------------------------------------------------------------
  // 2. Tablet branch: onConversationSelected -> setState (wideLayout=false).
  // -------------------------------------------------------------------------
  group('MessagesScreen — tablet onConversationSelected callback', () {
    testWidgets(
        'tapping a conversation selects it and swaps EmptyDetail for the '
        'embedded ConversationDetailScreen', (tester) async {
      // Tablet width: 600 <= w < 1024.
      await tester.binding.setSurfaceSize(const Size(900, 1000));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(
        _masterDetailScreen(
          conversations: [makeConv('t-1', title: 'Staff Room')],
        ),
      );
      await tester.pump();

      // Before selection: detail panel shows the empty placeholder.
      expect(find.text('Select a conversation'), findsOneWidget);

      await tester.tap(find.text('Staff Room'));
      await tester.pump();
      await tester.pump();

      // After selection: setState rebuilt with selectedConversationId != null,
      // so the EmptyDetail placeholder is gone (embedded detail took its place).
      expect(find.text('Select a conversation'), findsNothing);
    });
  });

  // -------------------------------------------------------------------------
  // 3. Desktop branch: onConversationSelected -> setState (wideLayout=true).
  // -------------------------------------------------------------------------
  group('MessagesScreen — desktop onConversationSelected callback', () {
    testWidgets(
        'tapping a conversation on desktop (wideLayout) selects it and '
        'removes the EmptyDetail placeholder', (tester) async {
      // Desktop width: w >= 1024.
      await tester.binding.setSurfaceSize(const Size(1400, 1000));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(
        _masterDetailScreen(
          conversations: [makeConv('d-1', title: 'Class 6B Parents')],
        ),
      );
      await tester.pump();

      expect(find.text('Select a conversation'), findsOneWidget);

      await tester.tap(find.text('Class 6B Parents'));
      await tester.pump();
      await tester.pump();

      expect(find.text('Select a conversation'), findsNothing);
    });
  });
}
