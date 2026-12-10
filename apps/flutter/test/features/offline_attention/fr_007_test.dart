import 'package:brightpath/core/offline/native_side_states.dart';
import 'package:brightpath/features/offline_attention/offline_attention_routes.dart';
import 'package:brightpath/features/offline_attention/side_state_host_screen.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

/// FR-007: unauthorized, revoked, profile-disabled, unsupported-version and
/// provider-degraded render five different screens, each with its own
/// primary action and a support route.
void main() {
  Widget host(NativeSideState state, List<SideStateAction> pressed) =>
      ProviderScope(
        child: MaterialApp(
          home: SideStateHostScreen(
            state: state,
            runAction: (context, ref, action) async => pressed.add(action),
          ),
        ),
      );

  testWidgets('five side states, five titles, five distinct primary actions', (
    tester,
  ) async {
    final pressed = <SideStateAction>[];
    final titles = <String>{};
    for (final state in NativeSideState.values) {
      await tester.pumpWidget(host(state, pressed));
      await tester.pumpAndSettle();
      expect(
        find.byKey(ValueKey('side-state-screen-${state.name}')),
        findsOneWidget,
      );
      final spec = sideStateSpecs[state]!;
      titles.add(spec.title);
      expect(
        find.byKey(ValueKey('side-state-support-${state.name}')),
        findsOneWidget,
        reason: 'every side state has a support route',
      );
      await tester.tap(
        find.byKey(ValueKey('side-state-action-${spec.action.name}')),
      );
      await tester.pump();
    }
    expect(titles, hasLength(5));
    expect(pressed.toSet(), SideStateAction.values.toSet());
    expect(pressed, hasLength(5));
  });

  test('side-state routes parse only the closed set of states', () {
    for (final state in NativeSideState.values) {
      expect(parseSideState(state.name), state);
      expect(sideStatePath(state), '/offline/side-state/${state.name}');
      expect(supportPathFor(state), '/offline/support?from=${state.name}');
    }
    expect(parseSideState('admin'), isNull);
    expect(parseSideState(null), isNull);
    expect(offlineAttentionRoutes, hasLength(3));
  });

  testWidgets('primary actions meet the 48 dp target', (tester) async {
    await tester.pumpWidget(host(NativeSideState.revoked, []));
    await tester.pumpAndSettle();
    final action = tester.getSize(
      find.byKey(const ValueKey('side-state-action-accessRemovedContactAdmin')),
    );
    expect(action.height, greaterThanOrEqualTo(48));
    final support = tester.getSize(
      find.byKey(const ValueKey('side-state-support-revoked')),
    );
    expect(support.height, greaterThanOrEqualTo(48));
  });
}
