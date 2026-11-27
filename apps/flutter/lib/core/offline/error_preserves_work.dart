import '../api/error_envelope_contract.dart';

/// Feature 25 (FR-008, US-25.2): validation and pre-authentication errors keep
/// what the user entered and name the affected field without revealing
/// whether an account exists; an unknown provider/payment outcome offers only
/// "check the result", never a charge-again or retry-the-effect prompt.

/// One identity-opaque pre-auth failure copy for known and unknown accounts.
const String preAuthFailureMessage =
    'We could not sign you in with those details. Check them and try again.';

String preAuthFailureMessageFor(ErrorOutcome _) => preAuthFailureMessage;

/// Entered form values plus the field errors of the last failed submit.
class PreservedFormWork {
  PreservedFormWork(Map<String, String> entered)
    : _entered = Map<String, String>.of(entered);

  final Map<String, String> _entered;
  Map<String, String> _fieldErrors = const {};

  Map<String, String> get entered => Map.unmodifiable(_entered);
  Map<String, String> get fieldErrors => Map.unmodifiable(_fieldErrors);

  void update(String field, String value) => _entered[field] = value;

  /// Apply a failure. Entered values are never cleared by an error.
  void applyFailure(ErrorOutcome outcome, {required bool preAuth}) {
    if (preAuth) {
      // No per-field hint that could separate known from unknown accounts.
      _fieldErrors = const {'form': preAuthFailureMessage};
      return;
    }
    if (outcome.transition != ClientTransition.showFieldErrors) {
      _fieldErrors = const {};
      return;
    }
    _fieldErrors = {
      for (final field in safeFieldPaths(outcome)) field: 'Check this field',
    };
  }
}

/// Safe field paths from a VALIDATION.FAILED envelope (paths only, no values).
List<String> safeFieldPaths(ErrorOutcome outcome) {
  final raw = outcome.details['fields'];
  if (raw is! List) return const [];
  return [
    for (final item in raw)
      if (item is String && RegExp(r'^[A-Za-z0-9_.\[\]]{1,80}$').hasMatch(item))
        item,
  ];
}

enum UnknownOutcomeAction { checkResult, contactSupport }

/// The only actions offered while a provider/payment outcome is unknown.
List<UnknownOutcomeAction> actionsForUnknownProviderOutcome() => const [
  UnknownOutcomeAction.checkResult,
  UnknownOutcomeAction.contactSupport,
];

/// True when [outcome] leaves a provider/payment effect possibly completed.
bool isUnknownProviderOutcome(ErrorOutcome outcome) =>
    outcome.kind == ErrorOutcomeKind.lostResponse ||
    outcome.transition == ClientTransition.checkResult ||
    outcome.transition == ClientTransition.providerWaitAndCheckStatus;
