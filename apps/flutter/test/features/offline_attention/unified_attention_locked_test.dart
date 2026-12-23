// Feature 57 FR-023/FR-024: a locked "Needs attention" list shows no saved
// work from any store. Alone in its file: the session fence is process-wide
// and nothing returns it to unknown, so it would change every later test.

import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/unified_attention/unified_offline_counts.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'attention_test_helpers.dart';

void main() {
  testWidgets('a locked list shows no saved work', (tester) async {
    markSyncSessionFenceHydrating();
    final queue = await attentionQueue([]);
    await tester.pumpWidget(
      attentionApp(
        queue,
        saved: () => Stream.value(
          UnifiedOfflineCounts(
            const {},
            items: const [
              (
                intentId: 'held',
                operationId: 'attendance.capture.commit',
                state: OfflineWorkState.locked,
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byKey(const ValueKey('attention-denied')), findsOneWidget);
    expect(find.byKey(const ValueKey('attention-work-held')), findsNothing);
  });
}
