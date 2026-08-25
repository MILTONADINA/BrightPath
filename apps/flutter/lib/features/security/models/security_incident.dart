/// Data model for a campus security incident, returned by
/// GET /security-ops/incidents.
///
/// Fields mirror the backend security_incidents row exactly (snake_case keys
/// in the JSON envelope). `tenant_id` and `officer_id` are server-derived.
class SecurityIncident {
  final String id;
  final String incidentType;
  final String severity;
  final String title;
  final String? description;
  final String? location;
  final String? occurredAt;
  final String? status;
  final String? localSyncStatus;

  const SecurityIncident({
    required this.id,
    required this.incidentType,
    required this.severity,
    required this.title,
    this.description,
    this.location,
    this.occurredAt,
    this.status,
    this.localSyncStatus,
  });

  factory SecurityIncident.fromJson(Map<String, dynamic> json) {
    return SecurityIncident(
      id: json['id']?.toString() ?? '',
      incidentType: json['incident_type']?.toString() ?? '',
      severity: json['severity']?.toString() ?? '',
      title: json['title']?.toString() ?? '',
      description: json['description']?.toString(),
      location: json['location']?.toString(),
      occurredAt: json['occurred_at']?.toString(),
      status: json['status']?.toString(),
    );
  }

  SecurityIncident copyWithLocalSyncStatus(String value) => SecurityIncident(
        id: id,
        incidentType: incidentType,
        severity: severity,
        title: title,
        description: description,
        location: location,
        occurredAt: occurredAt,
        status: status,
        localSyncStatus: value,
      );
}

/// Allowed incident severities (matches the backend create DTO).
const securityIncidentSeverities = <String>[
  'low',
  'medium',
  'high',
  'critical',
];

/// Human-readable label for an incident [severity] value.
String securityIncidentSeverityLabel(String? severity) {
  switch (severity) {
    case 'low':
      return 'Low';
    case 'medium':
      return 'Medium';
    case 'high':
      return 'High';
    case 'critical':
      return 'Critical';
    default:
      return severity ?? '';
  }
}

String securityIncidentLocalSyncLabel(String? status) => switch (status) {
      'committed' => 'Saved — confirming',
      'failed' => 'Sync failed',
      'conflicted' => 'Needs review',
      String() => 'Pending sync',
      null => '',
    };
