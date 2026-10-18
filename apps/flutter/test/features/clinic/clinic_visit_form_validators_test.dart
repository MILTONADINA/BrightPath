// Regression for R18-09: the offline clinic-visit temperature had no
// client-side range guard, so an out-of-range value (e.g. a Fahrenheit 98.6 or
// a 370 typo for 37.0) became a poison offline sync op that 400s forever
// against the backend `@Min(25) @Max(45)` DTO bound and silently lost the
// medical record after the nurse was told the visit saved.
//
// validateClinicTemperature must reject non-numeric and out-of-range input
// (and accept empty/in-range) so the form blocks save before such a value can
// be queued.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/clinic/screens/clinic_visit_form_validators.dart';

void main() {
  group('validateClinicTemperature', () {
    test('empty / null is valid (temperature is optional)', () {
      expect(validateClinicTemperature(null), isNull);
      expect(validateClinicTemperature(''), isNull);
      expect(validateClinicTemperature('   '), isNull);
    });

    test('in-range values are accepted', () {
      expect(validateClinicTemperature('37'), isNull);
      expect(validateClinicTemperature('37.0'), isNull);
      expect(validateClinicTemperature('38.2'), isNull);
      // Boundaries (inclusive) mirror the backend @Min(25) @Max(45).
      expect(validateClinicTemperature('25'), isNull);
      expect(validateClinicTemperature('45'), isNull);
    });

    test('comma-locale and Arabic decimal notation are accepted', () {
      expect(validateClinicTemperature('37,5'), isNull);
      expect(validateClinicTemperature('٣٧٫٥'), isNull);
    });

    test('non-numeric input is rejected', () {
      expect(validateClinicTemperature('abc'), isNotNull);
      expect(validateClinicTemperature('3x'), isNotNull);
    });

    test('Fahrenheit-style reading 98.6 is rejected (would 400 forever)', () {
      // The exact poison value called out in the finding: a nurse entering a
      // Fahrenheit reading exceeds the backend @Max(45) and must be blocked.
      expect(validateClinicTemperature('98.6'), isNotNull);
    });

    test('typo 370 for 37.0 is rejected', () {
      expect(validateClinicTemperature('370'), isNotNull);
    });

    test('below-min and absurd-high values are rejected', () {
      expect(validateClinicTemperature('24.9'), isNotNull);
      expect(validateClinicTemperature('-5'), isNotNull);
      expect(validateClinicTemperature('45.1'), isNotNull);
      expect(validateClinicTemperature('1000'), isNotNull);
    });

    test('range constants stay in lock-step with the backend DTO bounds', () {
      // backend/src/sync/dto/sync-push-clinic.dto.ts: @Min(25) @Max(45).
      expect(kMinClinicTemperatureC, 25.0);
      expect(kMaxClinicTemperatureC, 45.0);
    });
  });
}
