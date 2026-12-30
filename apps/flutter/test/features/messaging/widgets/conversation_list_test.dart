import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/widgets/conversation_list.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';

void main() {
  final now = DateTime.now();

  Conversation makeConv(String id, {String title = 'Chat'}) => Conversation(
        id: id,
        title: title,
        createdAt: now,
      );

  Widget buildWidget({
    required AsyncValue<List<Conversation>> conversationsAsync,
    String currentUserId = 'u1',
    String? selectedId,
    ValueChanged<String>? onTap,
    Future<void> Function()? onRefresh,
  }) {
    return ProviderScope(
      child: MaterialApp(
        home: Scaffold(
          body: ConversationList(
            conversationsAsync: conversationsAsync,
            currentUserId: currentUserId,
            selectedId: selectedId,
            onTap: onTap ?? (_) {},
            onRefresh: onRefresh ?? () async {},
          ),
        ),
      ),
    );
  }

  testWidgets('ConversationList renders', (tester) async {
    await tester.pumpWidget(
      buildWidget(
        conversationsAsync: const AsyncValue.data([]),
      ),
    );
    expect(find.byType(ConversationList), findsOneWidget);
  });

  testWidgets('shows loading spinner while loading', (tester) async {
    await tester.pumpWidget(
      buildWidget(
        conversationsAsync: const AsyncValue.loading(),
      ),
    );
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('shows error state when loading fails', (tester) async {
    await tester.pumpWidget(
      buildWidget(
        conversationsAsync:
            const AsyncValue.error('Connection timeout', StackTrace.empty),
      ),
    );
    expect(find.text('Failed to load conversations'), findsOneWidget);
    expect(find.text('Check your connection and try again.'), findsOneWidget);
    expect(find.textContaining('Connection timeout'), findsNothing);
    expect(find.text('Retry'), findsOneWidget);
  });

  testWidgets('shows empty state when no conversations', (tester) async {
    await tester.pumpWidget(
      buildWidget(
        conversationsAsync: const AsyncValue.data([]),
      ),
    );
    expect(find.text('No conversations yet'), findsOneWidget);
  });

  testWidgets('shows conversation tiles for each conversation', (tester) async {
    final convs = [
      makeConv('c1', title: 'Group A'),
      makeConv('c2', title: 'Group B'),
      makeConv('c3', title: 'Group C'),
    ];
    await tester.pumpWidget(
      buildWidget(
        conversationsAsync: AsyncValue.data(convs),
      ),
    );
    expect(find.text('Group A'), findsOneWidget);
    expect(find.text('Group B'), findsOneWidget);
    expect(find.text('Group C'), findsOneWidget);
  });

  testWidgets('calls onTap with conversation id when tile is tapped',
      (tester) async {
    final convs = [makeConv('conv-42', title: 'Staff Room')];
    String? tappedId;
    await tester.pumpWidget(
      buildWidget(
        conversationsAsync: AsyncValue.data(convs),
        onTap: (id) => tappedId = id,
      ),
    );
    await tester.tap(find.text('Staff Room'));
    await tester.pump();
    expect(tappedId, 'conv-42');
  });

  testWidgets('shows RefreshIndicator wrapping list', (tester) async {
    final convs = [makeConv('c1', title: 'Chat')];
    await tester.pumpWidget(
      buildWidget(
        conversationsAsync: AsyncValue.data(convs),
      ),
    );
    expect(find.byType(RefreshIndicator), findsOneWidget);
  });

  testWidgets('compose button hint is visible in empty state', (tester) async {
    await tester.pumpWidget(
      buildWidget(
        conversationsAsync: const AsyncValue.data([]),
      ),
    );
    expect(
      find.textContaining('compose button'),
      findsOneWidget,
    );
  });
}
