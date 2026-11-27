import 'package:brightpath/features/timetable/providers/timetable_view_provider.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('canonical academic deputies use the administrative timetable feed', () {
    expect(hasAdministrativeTimetableRole(['deputy_academics']), isTrue);
    expect(hasAdministrativeTimetableRole(['director_of_studies']), isTrue);
  });

  test('student and parent roles do not gain tenant-wide timetable access', () {
    expect(hasAdministrativeTimetableRole(['student']), isFalse);
    expect(hasAdministrativeTimetableRole(['parent']), isFalse);
  });
}
