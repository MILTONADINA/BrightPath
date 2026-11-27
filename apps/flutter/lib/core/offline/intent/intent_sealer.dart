import 'intent_partition.dart';

/// At-rest protection for an intent's semantic request (FR-007, FR-010).
///
/// The exact safe at-rest representation is a pending threat-model/ADR
/// decision (CLAUDE.md rule 3), and no approved cipher package is a
/// dependency, so production uses [RefusingIntentSealer]: authoring is refused
/// explicitly instead of writing an attendance roster or mark in plaintext.
/// An approved sealer binds the partition into its key or associated data so
/// a sealed request cannot be opened under another principal, tenant or
/// school.
abstract interface class IntentPayloadSealer {
  /// Throws [IntentSealFailure] when the key is missing or the seal fails.
  Future<String> seal(IntentPartition partition, String canonicalRequest);

  /// Throws [IntentSealFailure] when the key is missing, rotated away or the
  /// sealed text was not produced for [partition].
  Future<String> open(IntentPartition partition, String sealedRequest);
}

final class IntentSealFailure implements Exception {
  final String reason;
  const IntentSealFailure(this.reason);

  @override
  String toString() => 'IntentSealFailure($reason)';
}

/// Deny-by-default sealer used until an at-rest representation is approved.
final class RefusingIntentSealer implements IntentPayloadSealer {
  const RefusingIntentSealer();

  @override
  Future<String> seal(IntentPartition partition, String canonicalRequest) =>
      Future.error(const IntentSealFailure('no approved at-rest key'));

  @override
  Future<String> open(IntentPartition partition, String sealedRequest) =>
      Future.error(const IntentSealFailure('no approved at-rest key'));
}
