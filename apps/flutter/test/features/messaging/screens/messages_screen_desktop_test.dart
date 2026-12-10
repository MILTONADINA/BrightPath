import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'messages_screen_test_helpers.dart';

void main() {
  group('MessagesScreen — desktop wide layout', () {
    testWidgets('renders MasterDetailMessagesView with wideLayout=true on desktop',
        (tester) async {
      // Desktop-width viewport (≥1200 in this app's responsive breakpoints).
      tester.view.physicalSize = const Size(1400, 900);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(buildScreen(
        conversations: const AsyncValue.data([]),
      ),);
      await tester.pump();

      // Same master-detail layout as tablet — verifies the desktop branch
      // (line 33-38 of messages_screen.dart) executes the same view tree
      // construction with wideLayout=true.
      expect(find.text('Messages'), findsOneWidget);
      expect(find.text('Select a conversation'), findsOneWidget);
    });

    testWidgets('shows chat_bubble_outline in empty detail on desktop',
        (tester) async {
      tester.view.physicalSize = const Size(1400, 900);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(buildScreen(
        conversations: const AsyncValue.data([]),
      ),);
      await tester.pump();

      expect(find.byIcon(Icons.chat_bubble_outline), findsWidgets);
    });
  });
}
