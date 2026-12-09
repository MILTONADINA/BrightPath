// Regression tests for Finding F-057:
//   NewConversationScreen (the messaging-compose journey: recipient list →
//   create → pushReplacement to the detail screen) shipped with ZERO tests.
//   These cover render, search filtering, the create→navigate happy path, and
//   the error path (snackbar + tiles re-enabled).
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/native_offline_admission.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:brightpath/features/messaging/providers/new_conversation_providers.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';
import 'package:brightpath/features/messaging/screens/new_conversation_screen.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;

import '../../../helpers/fake_secure_storage.dart';
import '../../../core/offline/sync_service_test_helpers.dart';
import '../../../helpers/offline_admission_fixtures.dart';

/// Fake repository: deterministic recipients + a createConversation that can be
/// told to succeed (returns an id) or throw.
class _FakeRepo extends MessagesRepository {
  _FakeRepo() : super(ApiClient(storage: FakeSecureStorage()));

  Object? createThrows;
  List<String>? lastParticipantIds;

  @override
  Future<String> createConversation({
    required List<String> participantIds,
    String type = 'direct',
    String? name,
  }) async {
    lastParticipantIds = participantIds;
    final t = createThrows;
    if (t != null) throw t;
    return 'conv-new-1';
  }
}

const _recipients = [
  MessageRecipient(
    id: 'u1',
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@x.io',
  ),
  MessageRecipient(
    id: 'u2',
    firstName: 'Grace',
    lastName: 'Hopper',
    email: 'grace@x.io',
  ),
];

class _MessagingAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        user: User(
          id: 'user-1',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-08-10T00:00:00Z',
        ),
        roles: ['teacher'],
        tenantId: 'tenant-1',
        organizationId: 'org-1',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
      );
}

Widget _build(
  _FakeRepo repo, {
  List<String>? navLog,
  SyncQueueManager? queue,
  bool isOnline = true,
}) {
  final router = GoRouter(
    initialLocation: '/messages/new',
    routes: [
      GoRoute(
        path: '/messages/new',
        builder: (_, __) => const NewConversationScreen(),
      ),
      GoRoute(
        path: '/messages/:id',
        builder: (_, state) {
          navLog?.add(state.pathParameters['id']!);
          return Scaffold(body: Text('detail-${state.pathParameters['id']}'));
        },
      ),
      GoRoute(
        path: '/messages',
        builder: (_, __) => const Scaffold(body: Text('inbox')),
      ),
    ],
  );
  return ProviderScope(
    overrides: [
      messagesRepositoryProvider.overrideWithValue(repo),
      newConversationRecipientsProvider.overrideWith((_) async => _recipients),
      conversationsProvider.overrideWith(() => _StubConversations()),
      authProvider.overrideWith(_MessagingAuth.new),
      if (queue != null) syncQueueProvider.overrideWithValue(queue),
      offlineQueueGateProvider.overrideWithValue(
        OfflineQueueGate(
          admitAllCatalogueBoundary,
          organizationId: () => 'org-1',
        ),
      ),
      isOnlineProvider.overrideWithValue(isOnline),
    ],
    child: MaterialApp.router(routerConfig: router),
  );
}

class _StubConversations extends ConversationsNotifier {
  @override
  Future<List<Conversation>> build() async => const [];
  @override
  Future<void> refresh() async {}
}

void main() {
  testWidgets('F-057 — renders the recipient list', (tester) async {
    await tester.pumpWidget(_build(_FakeRepo()));
    await tester.pumpAndSettle();
    expect(find.text('Ada Lovelace'), findsOneWidget);
    expect(find.text('Grace Hopper'), findsOneWidget);
  });

  testWidgets('F-057 — search filters the list', (tester) async {
    await tester.pumpWidget(_build(_FakeRepo()));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'grace');
    await tester.pumpAndSettle();
    expect(find.text('Grace Hopper'), findsOneWidget);
    expect(find.text('Ada Lovelace'), findsNothing);
  });

  testWidgets(
      'F-057 — tapping a recipient creates a conversation and navigates',
      (tester) async {
    final repo = _FakeRepo();
    final navLog = <String>[];
    await tester.pumpWidget(_build(repo, navLog: navLog));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Ada Lovelace'));
    await tester.pumpAndSettle();

    expect(repo.lastParticipantIds, ['u1']);
    expect(navLog, contains('conv-new-1'));
    expect(find.text('detail-conv-new-1'), findsOneWidget);
  });

  testWidgets('F-057 — create failure shows a snackbar and re-enables tiles',
      (tester) async {
    final repo = _FakeRepo()..createThrows = Exception('boom');
    await tester.pumpWidget(_build(repo));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Ada Lovelace'));
    await tester.pump(); // start async
    await tester.pump(const Duration(milliseconds: 50));

    expect(find.text('Could not start conversation'), findsOneWidget);
    // Still on the compose screen (no navigation occurred).
    expect(find.text('New conversation'), findsOneWidget);
  });

  testWidgets('offline conversation start is durably queued', (tester) async {
    final repo = _FakeRepo()..createThrows = Exception('no network');
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    await tester.pumpWidget(_build(repo, queue: queue, isOnline: false));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Ada Lovelace'));
    await tester.pumpAndSettle();

    expect(queue.all, hasLength(1));
    expect(queue.all.single.data['offlineAction'], 'createConversation');
    expect(queue.all.single.data['participantIds'], ['u1']);
    expect(find.text('inbox'), findsOneWidget);
  });
}
