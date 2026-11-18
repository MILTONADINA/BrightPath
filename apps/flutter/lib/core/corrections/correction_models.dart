/// Versioned correction of a committed high-integrity record (feature 41
/// FR-008, BP-UX-STATUS-CORRECTION-001; backend policy
/// `status-correction.policy.ts`).
///
/// A correction appends a version that links the prior one; it never
/// rewrites the committed record and has no expiry. There is no undo after
/// commit. The endpoint (`POST /{aggregate}/{id}/corrections`) is owned by
/// each domain feature, so this layer only describes the request.
library;

/// The high-integrity aggregates the policy admits corrections for.
enum CorrectionAggregate {
  attendance('attendance'),
  grade('grade'),
  payment('payment'),
  correction('correction');

  final String wireName;
  const CorrectionAggregate(this.wireName);
}

/// One selectable corrected value (for example an attendance status).
class CorrectionChoice {
  final String value;
  final String label;

  const CorrectionChoice({required this.value, required this.label});
}

/// The committed record being corrected, as the domain screen knows it.
class CorrectionTarget {
  final CorrectionAggregate aggregate;
  final String recordId;

  /// Catalogue operation id of this aggregate's correction operation. Null
  /// until the signed catalogue publishes one: then the sheet never opens.
  final String? operationId;

  /// Committed version being corrected (the base for optimistic CAS).
  final int committedVersion;

  /// What the record is, for people ("Attendance, Grade 4B, 12 March").
  final String recordLabel;

  /// The committed value and its human label, shown read-only.
  final String priorValue;
  final String priorValueLabel;

  /// Closed set of corrected values; null means free text (e.g. a mark).
  final List<CorrectionChoice>? choices;

  const CorrectionTarget({
    required this.aggregate,
    required this.recordId,
    required this.operationId,
    required this.committedVersion,
    required this.recordLabel,
    required this.priorValue,
    required this.priorValueLabel,
    this.choices,
  });
}

/// What the submitter sends. [intentId] is fixed per sheet and reused on a
/// retry of the same payload, so a retry never duplicates the effect.
class CorrectionRequest {
  final CorrectionAggregate aggregate;
  final String recordId;
  final String operationId;
  final int baseVersion;
  final String correctedValue;
  final String reason;
  final String intentId;

  const CorrectionRequest({
    required this.aggregate,
    required this.recordId,
    required this.operationId,
    required this.baseVersion,
    required this.correctedValue,
    required this.reason,
    required this.intentId,
  });
}

enum CorrectionOutcomeKind {
  committed,
  conflict,
  rejected,
  disabled,
  revoked,
  unauthenticated,
  updateRequired,
  providerDegraded,
  indeterminate,

  /// Definitely not sent (no connection before the request left).
  notSent,
}

class CorrectionOutcome {
  final CorrectionOutcomeKind kind;

  /// The appended version number, only for [CorrectionOutcomeKind.committed].
  final int? newVersion;

  /// The registered response `code`, when the server answered with one.
  final String? code;

  const CorrectionOutcome(this.kind, {this.newVersion, this.code});

  /// Map a server answer by its registered `code`, never by HTTP status
  /// alone (503 is shared by release containment and provider degradation).
  factory CorrectionOutcome.fromCode(String? code) {
    final kind = switch (code) {
      'VERSION_CONFLICT' => CorrectionOutcomeKind.conflict,
      'AUTHORITY_REVOKED' => CorrectionOutcomeKind.revoked,
      'AUTH_REQUIRED' => CorrectionOutcomeKind.unauthenticated,
      'RELEASE_AUTHORITY_UNAVAILABLE' ||
      'RELEASE.AUTHORITY.UNAVAILABLE' ||
      'RELEASE.OPERATION.DISABLED' =>
        CorrectionOutcomeKind.disabled,
      'CLIENT_VERSION_UNSUPPORTED' => CorrectionOutcomeKind.updateRequired,
      'PROVIDER_DEGRADED' => CorrectionOutcomeKind.providerDegraded,
      'OUTCOME_INDETERMINATE' => CorrectionOutcomeKind.indeterminate,
      // An unknown or missing code cannot prove nothing changed: the
      // submitter constructs `rejected` itself for a known refusal.
      _ => CorrectionOutcomeKind.indeterminate,
    };
    return CorrectionOutcome(kind, code: code);
  }

  factory CorrectionOutcome.committed(int newVersion) => CorrectionOutcome(
        CorrectionOutcomeKind.committed,
        newVersion: newVersion,
      );

  /// After these the sheet offers no submit again: the effect may exist, the
  /// operation is off, or access changed. Only [rejected] and [notSent]
  /// leave the form editable.
  bool get isFinal =>
      kind != CorrectionOutcomeKind.rejected &&
      kind != CorrectionOutcomeKind.notSent;
}
