import 'correction_models.dart';

/// Validation problems the sheet reports in text.
enum CorrectionDraftError { valueRequired, valueUnchanged, reasonRequired }

enum CorrectionPhase { editing, submitting, settled }

/// Pure state of one "Correct with reason" sheet (FR-008).
///
/// - The reason is mandatory (trimmed, non-empty) and travels with the
///   correction; no length limit is invented here, the server validates.
/// - One intent id per sheet. A retry after [CorrectionOutcomeKind.notSent]
///   of the SAME payload reuses it; after a rejection, or when the payload
///   changed, the next submit takes a fresh intent id so an idempotency key
///   is never bound to two different payloads.
/// - A final outcome (committed, indeterminate, conflict, disabled, ...)
///   ends the sheet: no resubmit and no undo.
class CorrectionDraft {
  final CorrectionTarget target;
  final String Function() newIntentId;

  String correctedValue = '';
  String reason = '';
  CorrectionPhase phase = CorrectionPhase.editing;
  CorrectionOutcome? outcome;

  String _intentId;
  String? _attemptedDigest;
  bool _intentSpent = false;

  CorrectionDraft({required this.target, required this.newIntentId})
      : _intentId = newIntentId();

  String get intentId => _intentId;

  List<CorrectionDraftError> get errors => [
        if (correctedValue.trim().isEmpty) CorrectionDraftError.valueRequired,
        if (correctedValue.trim().isNotEmpty &&
            correctedValue.trim() == target.priorValue.trim())
          CorrectionDraftError.valueUnchanged,
        if (reason.trim().isEmpty) CorrectionDraftError.reasonRequired,
      ];

  bool get canSubmit =>
      phase == CorrectionPhase.editing &&
      target.operationId != null &&
      errors.isEmpty;

  String get _digest => '${correctedValue.trim()}\u0000${reason.trim()}';

  /// Build the request and move to submitting; null when not submittable.
  CorrectionRequest? begin() {
    if (!canSubmit) return null;
    if (_intentSpent ||
        (_attemptedDigest != null && _attemptedDigest != _digest)) {
      _intentId = newIntentId();
      _intentSpent = false;
    }
    _attemptedDigest = _digest;
    phase = CorrectionPhase.submitting;
    return CorrectionRequest(
      aggregate: target.aggregate,
      recordId: target.recordId,
      operationId: target.operationId!,
      baseVersion: target.committedVersion,
      correctedValue: correctedValue.trim(),
      reason: reason.trim(),
      intentId: _intentId,
    );
  }

  /// Record the submitter's answer. A thrown submitter is indeterminate: the
  /// request may have reached the server, so it must not be sent again.
  void settle(CorrectionOutcome result) {
    outcome = result;
    if (result.isFinal) {
      phase = CorrectionPhase.settled;
      return;
    }
    if (result.kind == CorrectionOutcomeKind.rejected) _intentSpent = true;
    phase = CorrectionPhase.editing;
  }
}
