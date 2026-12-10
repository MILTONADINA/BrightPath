import 'package:brightpath/core/api/error_envelope_contract.dart';
import 'package:brightpath/core/offline/native_side_states.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

ErrorOutcome _outcome(ClientTransition t) =>
    ErrorOutcome(kind: ErrorOutcomeKind.registered, transition: t);

void main() {
  group('FR-007 US-25.3 native side states', () {
    testWidgets(
      'journey: BP-BLUEPRINT-0364-R01-AC-001: Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses render',
      (tester) async {
        final states = [
          ClientTransition.signInAgain,
          ClientTransition.accessRemoved,
          ClientTransition.notAvailableForSchool,
          ClientTransition.updateApp,
          ClientTransition.providerWaitAndCheckStatus,
        ].map((t) => sideStateFor(_outcome(t))).toList();
        expect(states.toSet(), NativeSideState.values.toSet());

        final pressed = <SideStateAction>[];
        final titles = <String>{};
        for (final state in states) {
          await tester.pumpWidget(
            MaterialApp(
              home: Scaffold(
                body: NativeSideStateView(state: state!, onAction: pressed.add),
              ),
            ),
          );
          final spec = sideStateSpecs[state]!;
          titles.add(spec.title);
          // The unsupported-version title and its action share the same words
          // ("Update the app"), so the title is located by its own key.
          final title = find.byKey(ValueKey('side-state-title-${state.name}'));
          expect(title, findsOneWidget);
          expect((tester.widget(title) as Text).data, spec.title);
          expect(find.textContaining('not yet saved on the server'),
              findsOneWidget,);
          final button =
              find.byKey(ValueKey('side-state-action-${spec.action.name}'));
          expect(tester.getSize(button).height, greaterThanOrEqualTo(48));
          await tester.tap(button);
        }
        expect(titles, hasLength(5));
        expect(pressed.toSet(), SideStateAction.values.toSet());

        const facts = PresentedConnectionFacts(
          interfaceOnline: true,
          backendAnswered: false,
          pushReceived: true,
          authenticatedReadConfirmed: false,
          providerAccepted: true,
          settlementConfirmed: false,
        );
        expect(facts.backendReachable, isFalse);
        expect(facts.read, isFalse);
        expect(facts.settled, isFalse);
      },
    );
  });
}
