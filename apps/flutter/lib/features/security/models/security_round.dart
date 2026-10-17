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
  final String? localSyncStatus;

  const SecurityRound({
    required this.id,
    required this.checkpoint,
    this.roundTime,
    this.status,
    this.notes,
    this.officerId,
    this.localSyncStatus,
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

  SecurityRound copyWithLocalSyncStatus(String value) => SecurityRound(
        id: id,
        checkpoint: checkpoint,
        roundTime: roundTime,
        status: status,
        notes: notes,
        officerId: officerId,
        localSyncStatus: value,
      );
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

/// Formats a round's `round_time` (an ISO8601 timestamptz string like
/// "2026-07-10T15:30:00.000Z") as the LOCAL wall-clock HH:mm for display.
/// The log tile previously rendered the raw ISO string in the trailing slot.
/// Unparseable values pass through verbatim; null/empty yields ''.
String formatRoundTime(String? iso) {
  final s = iso?.trim() ?? '';
  if (s.isEmpty) return '';
  final dt = DateTime.tryParse(s);
  if (dt == null) return s;
  final local = dt.toLocal();
  String two(int v) => v.toString().padLeft(2, '0');
  return '${two(local.hour)}:${two(local.minute)}';
}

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

String securityRoundLocalSyncLabel(String? status) => switch (status) {
      'committed' => 'Saved — confirming',
      'failed' => 'Sync failed',
      'conflicted' => 'Needs review',
      String() => 'Pending sync',
      null => '',
    };
