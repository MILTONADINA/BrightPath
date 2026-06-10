/// Data model for a campus security patrol round, returned by
/// GET /security-ops/rounds.
///
/// Fields mirror the backend security_rounds row exactly (snake_case keys in
/// the JSON envelope). `tenant_id` and `officer_id` are server-derived;
/// `officerId` is surfaced for display but is never sent on create.
class SecurityRound {
  final String id;
  final String checkpoint;
  final String? roundTime;
  final String? status;
  final String? notes;
  final String? officerId;

  const SecurityRound({
    required this.id,
    required this.checkpoint,
    this.roundTime,
    this.status,
    this.notes,
    this.officerId,
  });

  factory SecurityRound.fromJson(Map<String, dynamic> json) {
    return SecurityRound(
      id: json['id']?.toString() ?? '',
      checkpoint: json['checkpoint']?.toString() ?? '',
      roundTime: json['round_time']?.toString(),
      status: json['status']?.toString(),
      notes: json['notes']?.toString(),
      officerId: json['officer_id']?.toString(),
    );
  }
}

/// Allowed patrol-round statuses (matches the backend create DTO).
const securityRoundStatuses = <String>['clear', 'issue'];

/// Common patrol checkpoints offered in the round form. The field still accepts
/// free text, but these speed up the most frequent entries.
const securityCheckpoints = <String>[
  'Main Gate',
  'Reception',
  'Parking Lot',
  'Perimeter Fence',
  'Sports Field',
  'Dormitory Block',
  'Classroom Block',
  'Admin Block',
];

/// Human-readable label for a patrol-round [status] value.
String securityRoundStatusLabel(String? status) {
  switch (status) {
    case 'clear':
      return 'All clear';
    case 'issue':
      return 'Issue found';
    default:
      return status ?? '';
  }
}
