import 'package:brightpath/core/api/error_envelope_contract.dart';
import 'package:brightpath/core/offline/native_side_states.dart';
import 'package:brightpath/features/offline_attention/offline_attention_states.dart';
import 'package:brightpath/features/offline_attention/side_state_host_screen.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

/// US-25.3 / BP-BLUEPRINT-0364-R01-AC-001: each backend answer drives its own
/// side-state screen; interface-online is never shown as backend-reachable,
/// a push is never read and provider acceptance is never settlement.
void main() {
  testWidgets(
    'journey: BP-BLUEPRINT-0364-R01-AC-001: Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses render',
    (tester) async {
      const wire = {
        'sign_in_again': NativeSideState.unauthorized,
        'access_removed': NativeSideState.revoked,
        'not_available_for_school': NativeSideState.profileDisabled,
        'update_app': NativeSideState.unsupportedAppVersion,
        'provider_wait_and_check_status': NativeSideState.providerDegraded,
      };
      final screens = <String>{};
      for (final entry in wire.entries) {
        final outcome = decodeErrorResponse(
          status: 403,
          contentType: 'application/json',
          body: {
            'error': {
              'code': 'X.${entry.key}',
              'correlation_id': 'c',
              'envelope_version': 1,
              'client_transition': entry.key,
            },
          },
        );
        final state = sideStateFor(outcome);
        expect(state, entry.value);
        await tester.pumpWidget(
          ProviderScope(
            child: MaterialApp(
              home: SideStateHostScreen(
                state: state!,
                runAction: (_, __, ___) async {},
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        screens.add(sideStateSpecs[state]!.title);
        expect(
          find.textContaining('not yet saved on the server'),
          findsOneWidget,
          reason: 'queued work is labelled as not saved on the server',
        );
      }
      expect(screens, hasLength(5));
    },
  );

  testWidgets('interface-online is not presented as backend reachable', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(body: AttentionLocalLabel(interfaceOnline: true)),
      ),
    );
    expect(
      find.textContaining('Not yet confirmed with the school server.'),
      findsOneWidget,
    );
    expect(find.textContaining('The school server answered.'), findsNothing);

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
  });
}
