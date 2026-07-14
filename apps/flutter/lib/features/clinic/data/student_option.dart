import '../../../shared/utils/uuid_validation.dart';

/// A student search result the clinic form can bind a visit to.
///
/// Built from GET /students rows (STUDENTS_LIST_SELECT projection:
/// id / admission_number / first_name / last_name). Only rows whose `id` is a
/// real UUID become options — clinic_visits.student_id is `@IsUUID()` on both
/// the direct POST and the offline sync replay, so anything else could never
/// save.
class StudentOption {
  final String id;
  final String firstName;
  final String lastName;
  final String admissionNumber;

  const StudentOption({
    required this.id,
    this.firstName = '',
    this.lastName = '',
    this.admissionNumber = '',
  });

  String get fullName =>
      [firstName, lastName].where((s) => s.isNotEmpty).join(' ');

  /// The display label shown in the typeahead and bound field.
  String get label =>
      admissionNumber.isEmpty ? fullName : '$fullName ($admissionNumber)';

  /// Parses an API/cache row; returns null when `id` is missing or not a
  /// UUID (such a row could never produce a valid clinic visit).
  static StudentOption? fromJson(Map<String, dynamic> json) {
    final id = json['id'];
    if (id is! String || !isUuid(id)) return null;
    return StudentOption(
      id: id,
      firstName: (json['first_name'] as String?) ?? '',
      lastName: (json['last_name'] as String?) ?? '',
      admissionNumber: (json['admission_number'] as String?) ?? '',
    );
  }

  /// Serialised in the same snake_case shape as the API row so the offline
  /// cache round-trips through [fromJson].
  Map<String, dynamic> toJson() => {
        'id': id,
        'first_name': firstName,
        'last_name': lastName,
        'admission_number': admissionNumber,
      };

  /// Case-insensitive match against name and admission number, used by the
  /// offline cache search.
  bool matches(String lowerQuery) =>
      firstName.toLowerCase().contains(lowerQuery) ||
      lastName.toLowerCase().contains(lowerQuery) ||
      fullName.toLowerCase().contains(lowerQuery) ||
      admissionNumber.toLowerCase().contains(lowerQuery);
}
