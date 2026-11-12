import 'intent_refusal.dart';

/// Storage and dispatch partition (FR-010): every intent, pull checkpoint and
/// dataset descriptor belongs to exactly one (principal, tenant, school).
/// Nothing is read, sent or shown across partitions, so a shared device or a
/// tenant/school switch never surfaces or replays another session's work.
final class IntentPartition {
  final String principalId;
  final String tenantId;

  /// Leaf school (organization) the work was authored in.
  final String schoolId;

  const IntentPartition._(this.principalId, this.tenantId, this.schoolId);

  /// Null when any dimension is unknown; callers refuse rather than guess.
  static IntentPartition? tryCreate({
    String? principalId,
    String? tenantId,
    String? schoolId,
  }) {
    final principal = principalId?.trim() ?? '';
    final tenant = tenantId?.trim() ?? '';
    final school = schoolId?.trim() ?? '';
    if (principal.isEmpty || tenant.isEmpty || school.isEmpty) return null;
    return IntentPartition._(principal, tenant, school);
  }

  factory IntentPartition.require({
    String? principalId,
    String? tenantId,
    String? schoolId,
  }) {
    final partition = tryCreate(
      principalId: principalId,
      tenantId: tenantId,
      schoolId: schoolId,
    );
    if (partition == null) {
      throw const IntentRefusal(IntentRefusalReason.missingScope);
    }
    return partition;
  }

  @override
  bool operator ==(Object other) =>
      other is IntentPartition &&
      other.principalId == principalId &&
      other.tenantId == tenantId &&
      other.schoolId == schoolId;

  @override
  int get hashCode => Object.hash(principalId, tenantId, schoolId);
}

/// Resolves the signed-in session's partition, or null while it is unknown.
typedef IntentPartitionResolver = IntentPartition? Function();
