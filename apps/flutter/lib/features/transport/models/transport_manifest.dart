/// Minimum manifest projection (GET /transport/trips/:tripId/manifest): name
/// and identifier only, never another trip's learners (spec PII classes).
class TransportManifestLearner {
  final String studentId;
  final String name;
  final String admissionNumber;

  /// Server state: assigned, boarded, alighted or uncertain. Assignment is
  /// never boarding (FR-005).
  final String state;

  const TransportManifestLearner({
    required this.studentId,
    required this.name,
    required this.admissionNumber,
    required this.state,
  });

  bool get isUncertain => state == 'uncertain';

  factory TransportManifestLearner.fromJson(Map<String, dynamic> json) =>
      TransportManifestLearner(
        studentId: _str(json, 'studentId'),
        name: _str(json, 'name'),
        admissionNumber: _str(json, 'admissionNumber'),
        state: _str(json, 'state'),
      );
}

class TransportManifest {
  final String tripId;
  final List<TransportManifestLearner> learners;

  /// "N of M learners recorded", never an "all aboard" claim.
  final String progressText;
  final bool physicalHeadcountRequired;
  final String headcountPrompt;
  final bool overCapacity;
  final int uncertainCount;

  const TransportManifest({
    required this.tripId,
    required this.learners,
    required this.progressText,
    required this.physicalHeadcountRequired,
    required this.headcountPrompt,
    required this.overCapacity,
    required this.uncertainCount,
  });

  factory TransportManifest.fromJson(Map<String, dynamic> json) {
    final rows = json['learners'];
    if (rows is! List) {
      throw const FormatException('Manifest has no learner list');
    }
    final counts = json['counts'];
    return TransportManifest(
      tripId: _str(json, 'tripId'),
      learners: [
        for (final row in rows)
          TransportManifestLearner.fromJson(
            Map<String, dynamic>.from(row as Map),
          ),
      ],
      progressText: _str(json, 'progressText'),
      // Fail safe: the headcount prompt stays unless the server says otherwise.
      physicalHeadcountRequired: json['physicalHeadcountRequired'] != false,
      headcountPrompt: _str(json, 'headcountPrompt'),
      overCapacity: json['overCapacity'] == true,
      uncertainCount: counts is Map && counts['uncertain'] is int
          ? counts['uncertain'] as int
          : 0,
    );
  }
}

/// One of today's trips for the operator (GET /transport/trips/today).
class TransportTodayTrip {
  final String id;
  final String? departureTime;
  final String? purpose;
  final String status;

  const TransportTodayTrip({
    required this.id,
    required this.status,
    this.departureTime,
    this.purpose,
  });

  factory TransportTodayTrip.fromJson(Map<String, dynamic> json) =>
      TransportTodayTrip(
        id: _str(json, 'id'),
        status: (json['status'] as String?) ?? '',
        departureTime: json['departure_time'] as String?,
        purpose: json['purpose'] as String?,
      );
}

String _str(Map<String, dynamic> json, String key) {
  final value = json[key];
  if (value is! String) throw FormatException('Manifest field $key missing');
  return value;
}
