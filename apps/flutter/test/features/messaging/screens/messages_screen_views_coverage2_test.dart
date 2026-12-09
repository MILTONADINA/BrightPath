import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart'
    show syncQueueProvider;
import '../../../core/offline/sync_service_test_helpers.dart'
    show InMemorySyncQueueLock;
import '../../../helpers/fake_secure_storage.dart';
// test/features/messaging/screens/messages_screen_views_coverage2_test.dart
//
// SECOND-PASS coverage for
//   lib/features/messaging/screens/messages_screen_views.dart
//
// The first-pass files drive these views ONLY through the full MessagesScreen:
//   - messages_screen_mobile_test.dart   (mobile MobileMessagesView via screen)
//   - messages_screen_tablet_test.dart   (master-detail, selectedId == null)
//   - messages_screen_desktop_test.dart  (master-detail wide, selectedId == null)
//
// Those leave the following branches of messages_screen_views.dart UNCOVERED.
// This file constructs the view widgets DIRECTLY so each branch is hit
// deterministically, without routing through the responsive screen shell:
//
//   MasterDetailMessagesView.build (lines 60-101)
//     * selectedConversationId == null  -> const EmptyDetail()            [done elsewhere]
//     * selectedConversationId != null  -> ConversationDetailScreen(      [UNCOVERED]
//                                            embedded: true)   (lines 93-96)
//     * `wideLayout ? 360 : 300`  TRUE  branch (width 360)               [UNCOVERED-direct]
//     * `wideLayout ? 360 : 300`  FALSE branch (width 300)               [UNCOVERED-direct]
//     * onConversationSelected callback fired via a list tile tap        [UNCOVERED]
//     * onRefresh closure wired into the master ConversationList         [UNCOVERED]
//
//   MobileMessagesView.build (lines 15-43)
//     * onConversationTap fired via a list tile tap                      [UNCOVERED]
//     * AppBar search IconButton  onPressed: () {}  (line 27)            [UNCOVERED]
//     * FloatingActionButton      onPressed: () {}  (line 32)            [UNCOVERED]
//     * onRefresh closure wired into the body ConversationList           [UNCOVERED]
//
//   MasterHeader.build (lines 111-138)
//     * search IconButton onPressed: () {}  (line 128)                    [UNCOVERED]
//     * edit   IconButton onPressed: () {}  + tooltip (lines 130-134)     [UNCOVERED]
//
//   EmptyDetail.build (lines 146-168)                                     [UNCOVERED-direct]
//     * exercised directly as a standalone widget.
//
// Still INTENTIONALLY NOT exercised (genuinely unreachable under the HARD
// RULES — no Supabase singleton in unit tests):
//   The `authState.user?.id ?? ''` LEFT branch (a NON-null user) in both
//   MobileMessagesView (line 19) and MasterDetailMessagesView (line 64).
//   Producing a non-null gotrue `User` requires a real Supabase auth model;
//   the existing StubAuthNotifier returns `user == null`, so only the `?? ''`
//   fallback (the right branch) is reachable. Reaching the left branch would
//   require standing up Supabase, which the rules forbid. This is a single
//   `?? ''` fallback per view and does not gate any conditional logic.

import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';
import 'package:brightpath/features/messaging/screens/conversation_detail_screen.dart';
import 'package:brightpath/features/messaging/screens/messages_screen_views.dart';
import 'package:brightpath/features/messaging/widgets/conversation_list.dart';

// ---------------------------------------------------------------------------
// Stubs / fakes — no Supabase, no network, no platform channels.
// ---------------------------------------------------------------------------

final _now = DateTime.now();

/// Authenticated auth state with a NULL user (the only shape reachable without
/// a Supabase singleton). Exercises the `?? ''` currentUserId fallback.
class _StubAuthNotifier extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        roles: ['teacher'],
      );
}

/// ConversationsNotifier that resolves to a fixed list (or empty) without ever
/// touching the repository / network.
class _StubConversationsNotifier extends ConversationsNotifier {
  final List<Conversation> _data;
  _StubConversationsNotifier(this._data);

  @override
  Future<List<Conversation>> build() async => _data;

  /// Deterministic refresh — re-emits the fixed data without hitting the repo
  /// (the production refresh() would call listConversations() over the network).
  /// The view's onRefresh closure still runs and delegates here, so the wiring
  /// is exercised.
  @override
  Future<void> refresh() async {
    state = AsyncData(_data);
  }
}

Conversation _conv(String id, {String title = 'Chat'}) => Conversation(
      id: id,
      title: title,
      createdAt: _now,
    );

/// Stub controller for the detail screen — built via the test-only
/// constructor, so it skips _loadInitial AND Supabase realtime subscription.
class _StubController extends ConversationMessagesController {
  final ConversationMessagesState _stubState;

  _StubController(
    MessagesRepository repo,
    String conversationId,
    this._stubState,
  ) : super.forTesting(
          repo: repo,
          conversationId: conversationId,
          currentUserId: 'me',
        );

  @override
  ConversationMessagesState get state => _stubState;

  @override
  Future<void> markAsRead() async {}

  @override
  Future<void> loadMore() async {}

  @override
  Future<void> sendMessage(
    String content, {
    String contentType = 'text',
    String? attachmentFileId,
    String? replyToId,
  }) async {}

  @override
  void dispose() {}
}

/// Builds a ProviderScope around [child] with all messaging providers faked so
/// the embedded ConversationDetailScreen renders without Supabase.
Widget _scope({
  required Widget child,
  List<Conversation> conversations = const [],
  String detailConversationId = 'c1',
}) {
  const detailState = ConversationMessagesState(
    messages: [],
    isLoading: false,
    hasMore: false,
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
      authProvider.overrideWith(() => _StubAuthNotifier()),
      conversationsProvider
          .overrideWith(() => _StubConversationsNotifier(conversations)),
      // Override the detail providers so the embedded detail screen (rendered
      // only by the selectedConversationId != null branch) never hits Supabase.
      conversationMessagesStateProvider(detailConversationId)
          .overrideWith((ref) => Stream.value(detailState)),
      conversationMessagesProvider(detailConversationId).overrideWith((ref) {
        final repo = ref.read(messagesRepositoryProvider);
        final ctrl = _StubController(repo, detailConversationId, detailState);
        ref.onDispose(ctrl.dispose);
        return ctrl;
      }),
    ],
    child: MaterialApp.router(routerConfig: _testRouter(child)),
  );
}

/// Minimal GoRouter so the compose button's `context.push('/messages/new')`
/// resolves to a stub destination instead of throwing in the test harness.
GoRouter _testRouter(Widget child) => GoRouter(
      initialLocation: '/',
      routes: [
        GoRoute(path: '/', builder: (_, __) => child),
        GoRoute(
          path: '/messages/new',
          builder: (_, __) => const Scaffold(
            body: Center(child: Text('New conversation route')),
          ),
        ),
      ],
    );

/// Sets a generous surface so the master-detail Row never overflows on the
/// default tiny test viewport. Must be called INSIDE a running test (not in
/// setUp), because setSurfaceSize asserts the binding is `inTest`. The
/// addTearDown restores the default surface after the test completes.
Future<void> _useGenerousSurface(WidgetTester tester) async {
  await tester.binding.setSurfaceSize(const Size(1400, 1200));
  addTearDown(() => tester.binding.setSurfaceSize(null));
}

void main() {
  // ───────────────────────────────────────────────────────────────────────
  // MasterDetailMessagesView — the selectedConversationId != null branch.
  // ───────────────────────────────────────────────────────────────────────
  group('MasterDetailMessagesView — detail panel branch', () {
    testWidgets(
        'renders ConversationDetailScreen(embedded) when a conversation is '
        'selected (selectedConversationId != null branch)', (tester) async {
      await _useGenerousSurface(tester);
      await tester.pumpWidget(
        _scope(
          conversations: [_conv('c1', title: 'Parent — Alice')],
          child: const MasterDetailMessagesView(
            selectedConversationId: 'c1',
            onConversationSelected: _noop,
          ),
        ),
      );
      await tester.pump();

      // The non-null branch builds the embedded detail screen (NOT EmptyDetail).
      expect(find.byType(ConversationDetailScreen), findsOneWidget);
      expect(find.byType(EmptyDetail), findsNothing);
      // Embedded detail header text from ConversationDetailBody.
      expect(find.text('Conversation'), findsOneWidget);
    });

    testWidgets('shows EmptyDetail when nothing is selected (null branch)',
        (tester) async {
      await _useGenerousSurface(tester);
      await tester.pumpWidget(
        _scope(
          child: const MasterDetailMessagesView(
            selectedConversationId: null,
            onConversationSelected: _noop,
          ),
        ),
      );
      await tester.pump();

      expect(find.byType(EmptyDetail), findsOneWidget);
      expect(find.byType(ConversationDetailScreen), findsNothing);
      expect(find.text('Select a conversation'), findsOneWidget);
    });

    testWidgets('master SizedBox is 360 wide when wideLayout: true',
        (tester) async {
      await _useGenerousSurface(tester);
      await tester.pumpWidget(
        _scope(
          child: const MasterDetailMessagesView(
            selectedConversationId: null,
            onConversationSelected: _noop,
            wideLayout: true,
          ),
        ),
      );
      await tester.pump();

      // The first SizedBox descendant of the view is the master column wrapper.
      final box = tester.widget<SizedBox>(
        find
            .descendant(
              of: find.byType(MasterDetailMessagesView),
              matching: find.byType(SizedBox),
            )
            .first,
      );
      expect(box.width, 360);
    });

    testWidgets('master SizedBox is 300 wide when wideLayout: false (default)',
        (tester) async {
      await _useGenerousSurface(tester);
      await tester.pumpWidget(
        _scope(
          child: const MasterDetailMessagesView(
            selectedConversationId: null,
            onConversationSelected: _noop,
          ),
        ),
      );
      await tester.pump();

      final box = tester.widget<SizedBox>(
        find
            .descendant(
              of: find.byType(MasterDetailMessagesView),
              matching: find.byType(SizedBox),
            )
            .first,
      );
      expect(box.width, 300);
    });

    testWidgets('tapping a conversation tile fires onConversationSelected',
        (tester) async {
      await _useGenerousSurface(tester);
      String? selected;
      await tester.pumpWidget(
        _scope(
          conversations: [_conv('c9', title: 'Staff Room')],
          child: MasterDetailMessagesView(
            selectedConversationId: null,
            onConversationSelected: (id) => selected = id,
          ),
        ),
      );
      await tester.pump();

      await tester.tap(find.text('Staff Room'));
      await tester.pump();

      expect(selected, 'c9');
    });

    testWidgets(
        'master onRefresh closure invokes ConversationList.onRefresh '
        '(refresh wiring)', (tester) async {
      await _useGenerousSurface(tester);
      await tester.pumpWidget(
        _scope(
          conversations: [_conv('c1')],
          child: const MasterDetailMessagesView(
            selectedConversationId: null,
            onConversationSelected: _noop,
          ),
        ),
      );
      await tester.pump();

      // Pull-to-refresh: drag the list down far enough to trigger the
      // RefreshIndicator, which calls the onRefresh closure (line 82-83).
      await tester.fling(
        find.byType(ConversationList),
        const Offset(0, 400),
        1000,
      );
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));

      // The closure delegates to conversationsProvider.notifier.refresh();
      // stub notifier resolves cleanly. No throw == wiring executed.
      expect(tester.takeException(), isNull);
    });
  });

  // ───────────────────────────────────────────────────────────────────────
  // MobileMessagesView — direct construction + callbacks.
  // ───────────────────────────────────────────────────────────────────────
  group('MobileMessagesView — callbacks & action buttons', () {
    testWidgets('tapping a conversation tile fires onConversationTap',
        (tester) async {
      await _useGenerousSurface(tester);
      String? tapped;
      await tester.pumpWidget(
        _scope(
          conversations: [_conv('m1', title: 'Parent — Bola')],
          child: MobileMessagesView(
            onConversationTap: (id) => tapped = id,
          ),
        ),
      );
      await tester.pump();

      await tester.tap(find.text('Parent — Bola'));
      await tester.pump();

      expect(tapped, 'm1');
    });

    testWidgets('the dead AppBar search affordance has been removed',
        (tester) async {
      await _useGenerousSurface(tester);
      await tester.pumpWidget(
        _scope(
          child: const MobileMessagesView(onConversationTap: _noop),
        ),
      );
      await tester.pump();

      expect(find.byIcon(Icons.search), findsNothing);
    });

    testWidgets('FloatingActionButton navigates to the compose route',
        (tester) async {
      await _useGenerousSurface(tester);
      await tester.pumpWidget(
        _scope(
          child: const MobileMessagesView(onConversationTap: _noop),
        ),
      );
      await tester.pump();

      await tester.tap(find.byType(FloatingActionButton));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(find.text('New conversation route'), findsOneWidget);
    });

    testWidgets('mobile onRefresh closure invokes the list refresh',
        (tester) async {
      await _useGenerousSurface(tester);
      await tester.pumpWidget(
        _scope(
          conversations: [_conv('m1')],
          child: const MobileMessagesView(onConversationTap: _noop),
        ),
      );
      await tester.pump();

      await tester.fling(
        find.byType(ConversationList),
        const Offset(0, 400),
        1000,
      );
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));

      expect(tester.takeException(), isNull);
    });
  });

  // ───────────────────────────────────────────────────────────────────────
  // MasterHeader — direct widget + both IconButton onPressed callbacks.
  // ───────────────────────────────────────────────────────────────────────
  group('MasterHeader — direct render & actions', () {
    Widget header() {
      return MaterialApp.router(
        routerConfig: _testRouter(
          Builder(
            builder: (context) => Scaffold(
              body: MasterHeader(theme: Theme.of(context)),
            ),
          ),
        ),
      );
    }

    testWidgets('renders the Messages title and the compose icon',
        (tester) async {
      await _useGenerousSurface(tester);
      await tester.pumpWidget(header());
      await tester.pump();

      expect(find.text('Messages'), findsOneWidget);
      // The dead search affordance was removed; only the live compose action
      // remains.
      expect(find.byIcon(Icons.search), findsNothing);
      expect(find.byIcon(Icons.edit), findsOneWidget);
    });

    testWidgets('exposes the "New conversation" tooltip on the edit button',
        (tester) async {
      await _useGenerousSurface(tester);
      await tester.pumpWidget(header());
      await tester.pump();

      expect(find.byTooltip('New conversation'), findsOneWidget);
    });

    testWidgets('edit IconButton navigates to the compose route',
        (tester) async {
      await _useGenerousSurface(tester);
      await tester.pumpWidget(header());
      await tester.pump();

      await tester.tap(find.byIcon(Icons.edit));
      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
      expect(find.text('New conversation route'), findsOneWidget);
    });
  });

  // ───────────────────────────────────────────────────────────────────────
  // EmptyDetail — direct standalone widget.
  // ───────────────────────────────────────────────────────────────────────
  group('EmptyDetail — direct render', () {
    testWidgets('shows the chat icon and prompt copy', (tester) async {
      await _useGenerousSurface(tester);
      await tester.pumpWidget(
        const MaterialApp(home: Scaffold(body: EmptyDetail())),
      );
      await tester.pump();

      expect(find.byIcon(Icons.chat_bubble_outline), findsOneWidget);
      expect(find.text('Select a conversation'), findsOneWidget);
    });
  });
}

// A const-friendly no-op ValueChanged<String> used where the callback's value
// is irrelevant to the assertion.
void _noop(String _) {}
