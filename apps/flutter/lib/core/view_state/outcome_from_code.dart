/// Code-only outcome mapping for native views (feature 41 FR-006,
/// BP-UX-STATE-MODEL-001; mirrors CODE_TO_OUTCOME in the backend
/// `ui-outcome.policy.ts` and the portal `outcomeFromCode.ts`).
///
/// A response is classified by the registered `code` of the platform error
/// body, never by HTTP status alone: 503 is shared by the release guard and
/// provider degradation, so a status-only mapping would collapse "feature
/// unavailable, no retry" into "wait and reconcile". Nothing in this file
/// reads a status code. An unknown or missing code maps to no side state.
library;

/// Outcome classes a server answer can put a view into (side states plus the
/// two recovery outcomes the server reports by code).
enum UiOutcome {
  unauthorized,
  revoked,
  disabled,
  unsupportedVersion,
  providerDegraded,
  conflicted,
  indeterminate,
}

/// One distinct safe action per outcome; two rows never share one.
enum SafeAction {
  /// Sign in again through the native session authority; keep the draft.
  signInKeepDraft,

  /// Lock, quarantine or purge protected content, then redirect.
  lockQuarantinePurgeThenRedirect,

  /// Explain the feature is not available in this plan/release; no retry.
  explainUnavailableNoRetry,

  /// Update the app; preserve the local intent.
  updateRequiredPreserveIntent,

  /// Wait and reconcile; do not claim failure, do not repeat the effect.
  waitAndReconcile,

  /// Show both versions and hand over to the domain resolver.
  showBothVersions,

  /// Show the status and a reconcile action; no repeat button.
  showStatusAndReconcile,
}

/// The rows of the feature 41 "Distinct outcome semantics" table. Each row
/// owns one outcome; its codes are the registered and legacy aliases.
class OutcomeRow {
  const OutcomeRow(this.row, this.outcome, this.codes);
  final String row;
  final UiOutcome outcome;
  final List<String> codes;
}

const List<OutcomeRow> outcomeTableRows = [
  OutcomeRow('Unauthenticated', UiOutcome.unauthorized, [
    'AUTH.SESSION.REQUIRED',
    'AUTH.SESSION.EXPIRED',
    'AUTH.TOKEN.EXPIRED',
    'AUTH.TOKEN.INVALID',
  ]),
  OutcomeRow(
    'Authority revoked',
    UiOutcome.revoked,
    ['AUTH.AUTHORITY.REVOKED'],
  ),
  OutcomeRow('Operation disabled', UiOutcome.disabled, [
    'RELEASE_AUTHORITY_UNAVAILABLE',
    'RELEASE.AUTHORITY.UNAVAILABLE',
    'RELEASE.OPERATION.DISABLED',
  ]),
  OutcomeRow(
    'Unsupported client version',
    UiOutcome.unsupportedVersion,
    ['CLIENT.VERSION.UNSUPPORTED'],
  ),
  OutcomeRow(
    'Provider degraded',
    UiOutcome.providerDegraded,
    ['PROVIDER.SERVICE.DEGRADED'],
  ),
  OutcomeRow(
    'Conflict',
    UiOutcome.conflicted,
    ['RECORD.VERSION.CONFLICT', 'SYNC.CONFLICT'],
  ),
  OutcomeRow('Indeterminate', UiOutcome.indeterminate, [
    'OUTCOME_INDETERMINATE',
    'OUTCOME.STATE.INDETERMINATE',
    'IDEMPOTENCY_OUTCOME_INDETERMINATE',
  ]),
];

/// Closed code table built from [outcomeTableRows].
final Map<String, UiOutcome> codeToOutcome = {
  for (final row in outcomeTableRows)
    for (final code in row.codes) code: row.outcome,
};

const Map<UiOutcome, SafeAction> outcomeSafeAction = {
  UiOutcome.unauthorized: SafeAction.signInKeepDraft,
  UiOutcome.revoked: SafeAction.lockQuarantinePurgeThenRedirect,
  UiOutcome.disabled: SafeAction.explainUnavailableNoRetry,
  UiOutcome.unsupportedVersion: SafeAction.updateRequiredPreserveIntent,
  UiOutcome.providerDegraded: SafeAction.waitAndReconcile,
  UiOutcome.conflicted: SafeAction.showBothVersions,
  UiOutcome.indeterminate: SafeAction.showStatusAndReconcile,
};

SafeAction safeActionFor(UiOutcome outcome) => outcomeSafeAction[outcome]!;

/// Map a registered code to its outcome; null for an unknown or missing
/// code (the caller then fails closed: a read re-reads, a mutation becomes
/// indeterminate). A bare 503 therefore never becomes provider-degraded.
UiOutcome? outcomeFromCode(String? code) {
  if (code == null || code.isEmpty) return null;
  return codeToOutcome[code];
}

/// The registered `code` of a platform error body. Accepts the flat body
/// `{statusCode, error, code, message}` and the backend envelope
/// `{success: false, error: {code, message}}`.
String? codeOfErrorBody(Object? body) {
  if (body is! Map) return null;
  final flat = body['code'];
  if (flat is String && flat.isNotEmpty) return flat;
  final nested = body['error'];
  if (nested is Map) {
    final code = nested['code'];
    if (code is String && code.isNotEmpty) return code;
  }
  return null;
}

/// May the UI offer a repeat of the mutation after [outcome]? Only after a
/// fresh sign-in; every other outcome may carry an effect or is final.
bool allowsRepeatMutation(UiOutcome outcome) =>
    outcome == UiOutcome.unauthorized;

/// Signal `ambiguous error mapping`: pairs of table rows sharing a safe
/// action. A correct mapping returns no pairs.
List<(String, String)> ambiguousOutcomeRows([
  Map<UiOutcome, SafeAction> actions = outcomeSafeAction,
]) {
  final pairs = <(String, String)>[];
  for (var i = 0; i < outcomeTableRows.length; i++) {
    for (var j = i + 1; j < outcomeTableRows.length; j++) {
      final a = outcomeTableRows[i];
      final b = outcomeTableRows[j];
      if (actions[a.outcome] == actions[b.outcome]) pairs.add((a.row, b.row));
    }
  }
  return pairs;
}
