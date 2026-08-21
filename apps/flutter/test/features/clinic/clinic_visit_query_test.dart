import 'package:brightpath/features/clinic/data/clinic_visit_query.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('today query bounds the tenant calendar day at both ends', () {
    expect(
      todayClinicVisitQuery('2026-08-22', page: 1, limit: 100),
      {
        'startDate': '2026-08-22',
        'endDate': '2026-08-22',
        'page': 1,
        'limit': 100,
      },
    );
  });
}
