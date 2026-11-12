/// One of the guard's OWN round assignments (GET /security-ops/round-assignments,
/// US-33.2). The server scopes the list to the session officer in the leaf
/// school; the client never asks for another officer's assignment.
class RoundAssignment {
  final String id;
  final String roundId;
  final DateTime windowStart;
  final DateTime windowEnd;
  final List<String> requiredCheckpoints;

  const RoundAssignment({
    required this.id,
    required this.roundId,
    required this.windowStart,
    required this.windowEnd,
    required this.requiredCheckpoints,
  });

  /// Strict decode: a row missing an identity, window or checkpoint list is a
  /// malformed response, never a silently empty round.
  factory RoundAssignment.fromJson(Map<String, dynamic> json) {
    final id = json['id'];
    final roundId = json['round_id'];
    final start = DateTime.tryParse('${json['window_start']}');
    final end = DateTime.tryParse('${json['window_end']}');
    final checkpoints = json['required_checkpoints'];
    if (id is! String ||
        roundId is! String ||
        start == null ||
        end == null ||
        checkpoints is! List) {
      throw const FormatException('Round assignment row is invalid');
    }
    return RoundAssignment(
      id: id,
      roundId: roundId,
      windowStart: start,
      windowEnd: end,
      requiredCheckpoints: [for (final c in checkpoints) '$c'],
    );
  }

  /// True when [now] falls inside the assignment window (today's rounds).
  bool isActiveAt(DateTime now) =>
      !now.isBefore(windowStart) && !now.isAfter(windowEnd);
}

/// A keyset page of assignments (`{data, has_more, next_cursor}`).
class RoundAssignmentPage {
  final List<RoundAssignment> rows;
  final bool hasMore;
  final String? nextCursor;

  const RoundAssignmentPage({
    required this.rows,
    required this.hasMore,
    this.nextCursor,
  });

  factory RoundAssignmentPage.fromJson(Object? body) {
    if (body is! Map) {
      throw const FormatException('Round assignment page is invalid');
    }
    final data = body['data'];
    final hasMore = body['has_more'];
    final cursor = body['next_cursor'];
    if (data is! List ||
        hasMore is! bool ||
        (cursor != null && cursor is! String)) {
      throw const FormatException('Round assignment page is invalid');
    }
    return RoundAssignmentPage(
      rows: [
        for (final row in data)
          if (row is Map)
            RoundAssignment.fromJson(Map<String, dynamic>.from(row))
          else
            throw const FormatException('Round assignment row is invalid'),
      ],
      hasMore: hasMore,
      nextCursor: cursor as String?,
    );
  }
}
