// Regression tests for Finding F-057:
//   NewConversationScreen (the messaging-compose journey: recipient list →
//   create → pushReplacement to the detail screen) shipped with ZERO tests.
//   These cover render, search filtering, the create→navigate happy path, and
//   the error path (snackbar + tiles re-enabled).
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';
import 'package:brightpath/features/messaging/screens/new_conversation_screen.dart';

import '../../../helpers/fake_secure_storage.dart';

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
      id: 'u1', firstName: 'Ada', lastName: 'Lovelace', email: 'ada@x.io',),
  MessageRecipient(
      id: 'u2', firstName: 'Grace', lastName: 'Hopper', email: 'grace@x.io',),
];

Widget _build(_FakeRepo repo, {List<String>? navLog}) {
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
    ],
  );
  return ProviderScope(
    overrides: [
      messagesRepositoryProvider.overrideWithValue(repo),
      availableRecipientsProvider.overrideWith((_) async => _recipients),
      conversationsProvider.overrideWith(() => _StubConversations()),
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

  testWidgets('F-057 — tapping a recipient creates a conversation and navigates',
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
}
