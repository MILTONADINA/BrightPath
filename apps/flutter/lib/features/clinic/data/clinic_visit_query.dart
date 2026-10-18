Map<String, dynamic> clinicVisitQuery({
  String? startDate,
  String? endDate,
  String? studentId,
  required int page,
  required int limit,
}) =>
    <String, dynamic>{
      if (studentId != null) 'studentId': studentId,
      if (startDate != null) 'startDate': startDate,
      if (endDate != null) 'endDate': endDate,
      'page': page,
      'limit': limit,
    };

/// A calendar-day feed must be bounded at both ends. Start-only means the day
/// and every future visit under the backend's `gte` filter.
Map<String, dynamic> todayClinicVisitQuery(
  String calendarDay, {
  required int page,
  required int limit,
}) =>
    clinicVisitQuery(
      startDate: calendarDay,
      endDate: calendarDay,
      page: page,
      limit: limit,
    );
