import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/screens/messages_screen.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/core/auth/auth_service.dart';

import 'messages_screen_test_helpers.dart';

void main() {
  group('MessagesScreen — mobile layout (narrow viewport)', () {
    // Default test viewport is 800×600 which ResponsiveBuilder treats as tablet.
    // Force a narrow viewport to get mobile layout.

    testWidgets('renders without error', (tester) async {
      await tester.pumpWidget(buildScreen());
      expect(find.byType(MessagesScreen), findsOneWidget);
    });

    testWidgets('shows Messages AppBar on mobile viewport', (tester) async {
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(buildScreen(
        conversations: const AsyncValue.data([]),
      ));

      expect(find.text('Messages'), findsOneWidget);
    });

    testWidgets('shows FAB compose button on mobile', (tester) async {
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(buildScreen(
        conversations: const AsyncValue.data([]),
      ));

      expect(find.byType(FloatingActionButton), findsOneWidget);
    });

    testWidgets('shows search icon in AppBar on mobile', (tester) async {
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(buildScreen(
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
            authProvider.overrideWith(() => StubAuthNotifier()),
            conversationsProvider.overrideWith(() => NeverConversationsNotifier()),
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

      await tester.pumpWidget(buildScreen(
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
        makeConv('c1', title: 'Parent — Alice'),
        makeConv('c2', title: 'Staff Room'),
      ];

      await tester.pumpWidget(buildScreen(
        conversations: AsyncValue.data(convs),
      ));
      await tester.pump();

      expect(find.text('Parent — Alice'), findsOneWidget);
      expect(find.text('Staff Room'), findsOneWidget);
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
            authProvider.overrideWith(() => StubAuthNotifier()),
            conversationsProvider.overrideWith(
              () => StubConversationsNotifier(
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
