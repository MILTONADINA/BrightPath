import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'messages_screen_test_helpers.dart';

void main() {
  group('MessagesScreen — tablet/desktop master-detail layout', () {
    testWidgets('shows empty detail placeholder when no conversation selected',
        (tester) async {
      // Tablet-width viewport
      tester.view.physicalSize = const Size(900, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(buildScreen(
        conversations: const AsyncValue.data([]),
      ),);
      await tester.pump();

      expect(find.text('Select a conversation'), findsOneWidget);
    });

    testWidgets('shows Messages header in master panel on tablet', (tester) async {
      tester.view.physicalSize = const Size(900, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(buildScreen(
        conversations: const AsyncValue.data([]),
      ),);
      await tester.pump();

      expect(find.text('Messages'), findsOneWidget);
    });

    testWidgets('shows chat_bubble_outline icon in empty detail panel',
        (tester) async {
      tester.view.physicalSize = const Size(900, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(buildScreen(
        conversations: const AsyncValue.data([]),
      ),);
      await tester.pump();

      // chat_bubble_outline may appear in both empty-detail panel and empty-list
      expect(find.byIcon(Icons.chat_bubble_outline), findsWidgets);
    });
  });
}
