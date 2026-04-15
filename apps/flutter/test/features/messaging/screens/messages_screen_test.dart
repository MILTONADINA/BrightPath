import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/screens/messages_screen.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/core/auth/auth_service.dart';

// ---------------------------------------------------------------------------
// Stubs
// ---------------------------------------------------------------------------

final _now = DateTime.now();

class _StubAuthNotifier extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        roles: ['teacher'],
      );
}

class _StubConversationsNotifier extends ConversationsNotifier {
  final AsyncValue<List<Conversation>> _value;
  _StubConversationsNotifier(this._value);

  @override
  Future<List<Conversation>> build() {
    return _value.when(
      data: (d) => Future.value(d),
      loading: () => Future.value(<Conversation>[]),
      error: (e, _) => Future.error(e),
    );
  }
}

/// Never resolves — keeps state as AsyncLoading for spinner tests.
class _NeverConversationsNotifier extends ConversationsNotifier {
  @override
  Future<List<Conversation>> build() => Completer<List<Conversation>>().future;
}

Conversation _makeConv(String id, {String title = 'Chat'}) => Conversation(
      id: id,
      title: title,
      createdAt: _now,
    );

Widget _buildScreen({
  AsyncValue<List<Conversation>> conversations =
      const AsyncValue.data([]),
}) {
  return ProviderScope(
    overrides: [
      authProvider.overrideWith(() => _StubAuthNotifier()),
      conversationsProvider.overrideWith(
        () => _StubConversationsNotifier(conversations),
      ),
    ],
    child: const MaterialApp(
      home: MessagesScreen(),
    ),
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

void main() {
  group('MessagesScreen — mobile layout (narrow viewport)', () {
    // Default test viewport is 800×600 which ResponsiveBuilder treats as tablet.
    // Force a narrow viewport to get mobile layout.

    testWidgets('renders without error', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.byType(MessagesScreen), findsOneWidget);
    });

    testWidgets('shows Messages AppBar on mobile viewport', (tester) async {
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(_buildScreen(
        conversations: const AsyncValue.data([]),
      ));

      expect(find.text('Messages'), findsOneWidget);
    });

    testWidgets('shows FAB compose button on mobile', (tester) async {
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(_buildScreen(
        conversations: const AsyncValue.data([]),
      ));

      expect(find.byType(FloatingActionButton), findsOneWidget);
    });

    testWidgets('shows search icon in AppBar on mobile', (tester) async {
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(_buildScreen(
        conversations: const AsyncValue.data([]),
      ));

      expect(find.byIcon(Icons.search), findsOneWidget);
    });

    testWidgets('shows loading spinner on mobile while conversations load',
        (tester) async {
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            authProvider.overrideWith(() => _StubAuthNotifier()),
            conversationsProvider.overrideWith(() => _NeverConversationsNotifier()),
          ],
          child: const MaterialApp(home: MessagesScreen()),
        ),
      );
      await tester.pump();

      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });

    testWidgets('shows empty state on mobile when no conversations',
        (tester) async {
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(_buildScreen(
        conversations: const AsyncValue.data([]),
      ));
      await tester.pump();

      expect(find.text('No conversations yet'), findsOneWidget);
    });

    testWidgets('shows conversations on mobile', (tester) async {
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      final convs = [
        _makeConv('c1', title: 'Parent — Alice'),
        _makeConv('c2', title: 'Staff Room'),
      ];

      await tester.pumpWidget(_buildScreen(
        conversations: AsyncValue.data(convs),
      ));
      await tester.pump();

      expect(find.text('Parent — Alice'), findsOneWidget);
      expect(find.text('Staff Room'), findsOneWidget);
    });
  });

  group('MessagesScreen — tablet/desktop master-detail layout', () {
    testWidgets('shows empty detail placeholder when no conversation selected',
        (tester) async {
      // Tablet-width viewport
      tester.view.physicalSize = const Size(900, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(_buildScreen(
        conversations: const AsyncValue.data([]),
      ));
      await tester.pump();

      expect(find.text('Select a conversation'), findsOneWidget);
    });

    testWidgets('shows Messages header in master panel on tablet', (tester) async {
      tester.view.physicalSize = const Size(900, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(_buildScreen(
        conversations: const AsyncValue.data([]),
      ));
      await tester.pump();

      expect(find.text('Messages'), findsOneWidget);
    });

    testWidgets('shows chat_bubble_outline icon in empty detail panel',
        (tester) async {
      tester.view.physicalSize = const Size(900, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(_buildScreen(
        conversations: const AsyncValue.data([]),
      ));
      await tester.pump();

      // chat_bubble_outline may appear in both empty-detail panel and empty-list
      expect(find.byIcon(Icons.chat_bubble_outline), findsWidgets);
    });
  });

  group('MessagesScreen — error state', () {
    testWidgets('shows error state on mobile', (tester) async {
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            authProvider.overrideWith(() => _StubAuthNotifier()),
            conversationsProvider.overrideWith(
              () => _StubConversationsNotifier(
                AsyncValue.error('timeout', StackTrace.empty),
              ),
            ),
          ],
          child: const MaterialApp(home: MessagesScreen()),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Failed to load conversations'), findsOneWidget);
    });
  });
}
