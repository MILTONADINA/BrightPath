/// Raised when the student typeahead could not be RUN — as distinct from a
/// query that genuinely matched no student.
///
/// INV-TRUTH-001: a failed read must not be presented as a genuine empty
/// result. The clinic picker's empty state reads as "this student is not
/// enrolled", and the form's validator then blocks the save; producing it from
/// a locked or corrupt local database (or from a lookup with no tenant scope at
/// all) tells a nurse at the point of care something about the pupil that the
/// app never established.
class StudentLookupUnavailable implements Exception {
  /// Why the lookup could not run (a cache error, or a missing tenant scope).
  final Object reason;

  const StudentLookupUnavailable(this.reason);

  @override
  String toString() => 'Student lookup is unavailable: $reason';
}
