/// One local partition of offline data (FR-003, FR-016): the exact tuple a
/// server cursor and lease are bound to, plus the active role profile so a
/// profile switch on the same account is also a different partition.
class PullPartition {
  const PullPartition({
    required this.principalId,
    required this.tenantId,
    required this.schoolId,
    required this.datasetId,
    required this.schemaVersion,
    required this.profile,
  });

  final String principalId;
  final String tenantId;
  final String schoolId;
  final String datasetId;
  final int schemaVersion;

  /// Sorted active roles; a profile switch fences the old partition.
  final String profile;

  /// Stable storage key. Every component is length-prefixed so no two
  /// distinct tuples can encode to the same key.
  String get key => _encode([
        principalId,
        tenantId,
        schoolId,
        datasetId,
        '$schemaVersion',
        profile,
      ]);

  /// What every key of this principal and tenant begins with, and no other key.
  String get ownerKeyPrefix => '${_encode([principalId, tenantId])}|';

  static String _encode(List<String> parts) =>
      parts.map((part) => '${part.length}:$part').join('|');

  /// Same principal and tenant: a school/profile/dataset change only locks.
  /// A different principal or tenant purges under the reset behaviour.
  bool sameOwner(PullPartition other) =>
      principalId == other.principalId && tenantId == other.tenantId;

  @override
  bool operator ==(Object other) => other is PullPartition && other.key == key;

  @override
  int get hashCode => key.hashCode;

  @override
  String toString() => 'PullPartition(dataset=$datasetId, v$schemaVersion)';
}

/// Builds a partition from the authenticated session, or null when any part
/// of the identity is unknown (fail closed: no partition, no offline data).
PullPartition? partitionFromSession({
  required String? principalId,
  required String? tenantId,
  required String? schoolId,
  required List<String> roles,
  required String datasetId,
  required int schemaVersion,
}) {
  bool blank(String? v) => v == null || v.trim().isEmpty;
  if (blank(principalId) || blank(tenantId) || blank(schoolId)) return null;
  if (roles.isEmpty) return null;
  final profile = ([...roles]..sort()).join(',');
  return PullPartition(
    principalId: principalId!,
    tenantId: tenantId!,
    schoolId: schoolId!,
    datasetId: datasetId,
    schemaVersion: schemaVersion,
    profile: profile,
  );
}

/// The single active partition per dataset. Every switch bumps [generation]
/// so a pull or preload that began under the old partition cannot commit
/// (FR-017: switching principal or school mid-pull fences the old partition).
class PartitionFence {
  PullPartition? _active;
  int _generation = 0;
  bool _held = false;

  PullPartition? get active => _active;
  int get generation => _generation;

  /// The session is being re-established: its school is not confirmed, so
  /// nothing is read or written until the next [activate]. The copy stays.
  void hold() => _held = true;

  /// Returns the partition that was active before, if it differs.
  PullPartition? activate(PullPartition? next) {
    _held = false;
    final previous = _active;
    if (previous == next) return null;
    _active = next;
    _generation++;
    return previous;
  }

  bool isActive(PullPartition partition, {int? atGeneration}) =>
      !_held &&
      _active == partition &&
      (atGeneration == null || atGeneration == _generation);
}
