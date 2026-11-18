/// Server-computed completion state of a round (FR-011). The client NEVER
/// derives this; an unknown value is treated as incomplete.
enum RoundServerState { completed, incomplete, flagged }

RoundServerState _parseState(Object? raw) => switch (raw) {
  'completed' => RoundServerState.completed,
  'flagged' => RoundServerState.flagged,
  _ => RoundServerState.incomplete,
};

/// One stored observation with its capture provenance (FR-010).
class RoundObservation {
  final String id;
  final String roundId;
  final String checkpoint;
  final DateTime capturedAt;
  final DateTime? syncedAt;
  final bool locationPresent;
  final bool late;
  final String status;

  /// True only for an observation still in this device's outbox: it was
  /// captured without a confirmed server write ("captured offline").
  final bool capturedOffline;

  const RoundObservation({
    required this.id,
    required this.roundId,
    required this.checkpoint,
    required this.capturedAt,
    required this.locationPresent,
    required this.late,
    required this.status,
    this.syncedAt,
    this.capturedOffline = false,
  });

  factory RoundObservation.fromJson(Map<String, dynamic> json) {
    final captured = DateTime.tryParse('${json['captured_at']}');
    if (json['id'] is! String ||
        json['checkpoint'] is! String ||
        captured == null) {
      throw const FormatException('Round observation is invalid');
    }
    return RoundObservation(
      id: json['id'] as String,
      roundId: '${json['round_id'] ?? ''}',
      checkpoint: json['checkpoint'] as String,
      capturedAt: captured,
      syncedAt: DateTime.tryParse('${json['synced_at']}'),
      locationPresent: json['location_present'] == true,
      late: json['late'] == true,
      status: json['status'] == 'issue' ? 'issue' : 'clear',
    );
  }
}

/// GET /security-ops/rounds/:roundId — the officer's own view of one assigned
/// round with the server's progress text ("N of M checkpoints observed").
class RoundView {
  final String roundId;
  final DateTime windowStart;
  final DateTime windowEnd;
  final List<String> requiredCheckpoints;
  final RoundServerState state;
  final String progress;
  final int observed;
  final int required;
  final List<String> missing;
  final List<RoundObservation> observations;

  const RoundView({
    required this.roundId,
    required this.windowStart,
    required this.windowEnd,
    required this.requiredCheckpoints,
    required this.state,
    required this.progress,
    required this.observed,
    required this.required,
    required this.missing,
    required this.observations,
  });

  factory RoundView.fromJson(Object? body) {
    if (body is! Map) throw const FormatException('Round view is invalid');
    final json = Map<String, dynamic>.from(body);
    final start = DateTime.tryParse('${json['window_start']}');
    final end = DateTime.tryParse('${json['window_end']}');
    final required = json['required_checkpoints'];
    final rows = json['observations'];
    if (json['round_id'] is! String ||
        start == null ||
        end == null ||
        required is! List ||
        rows is! List ||
        json['observed'] is! int ||
        json['required'] is! int ||
        json['progress'] is! String) {
      throw const FormatException('Round view is invalid');
    }
    final missing = json['missing'];
    return RoundView(
      roundId: json['round_id'] as String,
      windowStart: start,
      windowEnd: end,
      requiredCheckpoints: [for (final c in required) '$c'],
      state: _parseState(json['state']),
      progress: json['progress'] as String,
      observed: json['observed'] as int,
      required: json['required'] as int,
      missing: missing is List ? [for (final m in missing) '$m'] : const [],
      observations: [
        for (final row in rows)
          if (row is Map)
            RoundObservation.fromJson(Map<String, dynamic>.from(row))
          else
            throw const FormatException('Round observation is invalid'),
      ],
    );
  }
}
