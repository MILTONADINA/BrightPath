/// Data model for a school clinic visit, returned by GET /clinic-visits.
///
/// Fields mirror the backend ClinicVisit row exactly (snake_case keys in the
/// JSON envelope). `tenant_id` and `attended_by` are server-derived; the model
/// surfaces `attendedBy` for display but it is never sent on create.
class ClinicVisit {
  final String id;
  final String studentId;
  final String? visitDate;
  final String? visitTime;
  final String complaint;
  final String? diagnosis;
  final String? treatment;
  final num? temperature;
  final String? status;
  final String? attendedBy;
  final String? notes;
  final bool? returnToClass;
  final String? createdAt;

  const ClinicVisit({
    required this.id,
    required this.studentId,
    required this.complaint,
    this.visitDate,
    this.visitTime,
    this.diagnosis,
    this.treatment,
    this.temperature,
    this.status,
    this.attendedBy,
    this.notes,
    this.returnToClass,
    this.createdAt,
  });

  factory ClinicVisit.fromJson(Map<String, dynamic> json) {
    return ClinicVisit(
      id: json['id']?.toString() ?? '',
      studentId: json['student_id']?.toString() ?? '',
      complaint: json['complaint']?.toString() ?? '',
      visitDate: json['visit_date']?.toString(),
      visitTime: json['visit_time']?.toString(),
      diagnosis: json['diagnosis']?.toString(),
      treatment: json['treatment']?.toString(),
      temperature: json['temperature'] as num?,
      status: json['status']?.toString(),
      attendedBy: json['attended_by']?.toString(),
      notes: json['notes']?.toString(),
      returnToClass: json['return_to_class'] as bool?,
      createdAt: json['created_at']?.toString(),
    );
  }
}

/// Allowed clinic-visit statuses (matches the backend create DTO).
const clinicVisitStatuses = <String>[
  'observation',
  'treated',
  'referred',
  'sent_home',
];

/// Human-readable label for a clinic-visit [status] value.
String clinicVisitStatusLabel(String? status) {
  switch (status) {
    case 'observation':
      return 'Under observation';
    case 'treated':
      return 'Treated';
    case 'referred':
      return 'Referred';
    case 'sent_home':
      return 'Sent home';
    default:
      return status ?? '';
  }
}
