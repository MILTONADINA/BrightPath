import 'package:brightpath/core/api/error_envelope_contract.dart';
import 'package:brightpath/core/offline/error_preserves_work.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('FR-008 US-25.2 error preserves work', () {
    test(
      'journey: BP-BLUEPRINT-0371-R01-AC-001: Validation and pre-auth errors retain entered work without revealing account existence',
      () {
        final form = PreservedFormWork({'reason': 'Late bus', 'minutes': '20'});
        form.applyFailure(
          const ErrorOutcome(
            kind: ErrorOutcomeKind.registered,
            transition: ClientTransition.showFieldErrors,
            details: {'fields': ['minutes', 'bad value; drop table']},
          ),
          preAuth: false,
        );
        expect(form.entered, {'reason': 'Late bus', 'minutes': '20'});
        expect(form.fieldErrors.keys, ['minutes']);

        const known = ErrorOutcome(
          kind: ErrorOutcomeKind.registered,
          transition: ClientTransition.signInAgain,
          code: 'AUTH.SESSION.EXPIRED',
        );
        const unknown = ErrorOutcome(
          kind: ErrorOutcomeKind.registered,
          transition: ClientTransition.showFieldErrors,
          code: 'VALIDATION.FAILED',
        );
        expect(preAuthFailureMessageFor(known), preAuthFailureMessageFor(unknown));
        final signIn = PreservedFormWork({'email': 'a@school.test'});
        signIn.applyFailure(unknown, preAuth: true);
        expect(signIn.entered['email'], 'a@school.test');
        expect(signIn.fieldErrors, {'form': preAuthFailureMessage});

        const lost = ErrorOutcome(
          kind: ErrorOutcomeKind.lostResponse,
          transition: ClientTransition.checkResult,
        );
        expect(isUnknownProviderOutcome(lost), isTrue);
        final actions = actionsForUnknownProviderOutcome();
        expect(actions.first, UnknownOutcomeAction.checkResult);
        expect(
          actions.map((a) => a.name).join(' '),
          isNot(matches(RegExp('charge|pay|retry', caseSensitive: false))),
        );
      },
    );
  });
}
