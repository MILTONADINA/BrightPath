import 'dart:io';

// This contract-only check deliberately runs on the Dart VM. The provider's
// behavioral test remains the primary CI coverage for parsing the response.
// ignore: depend_on_referenced_packages
import 'package:test/test.dart';

void main() {
  test('grade entry requests the subject-enriched assessment list', () {
    final provider =
        File('lib/features/grades/providers/grade_entry_provider.dart')
            .readAsStringSync();

    // The raw catalog has no subject relation, so reverting this path makes
    // same-named assessments indistinguishable in the mobile picker.
    expect(
      provider,
      contains("_api.get<dynamic>('/grades/assessments/list')"),
    );
    expect(
      provider,
      isNot(contains("_api.get<dynamic>('/grades/assessments');")),
    );
  });
}
