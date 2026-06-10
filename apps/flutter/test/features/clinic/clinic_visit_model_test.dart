// test/features/clinic/clinic_visit_model_test.dart
//
// Unit tests for the ClinicVisit model: fromJson (full + minimal payloads),
// the DB-backed status list, and clinicVisitStatusLabel for every status.

import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/features/clinic/models/clinic_visit.dart';

void main() {
  group('ClinicVisit.fromJson', () {
    test('parses a full snake_case payload', () {
      final visit = ClinicVisit.fromJson(<String, dynamic>{
        'id': 'visit-1',
        'student_id': 'stu-1',
        'visit_date': '2026-06-10',
        'visit_time': '09:30:00',
        'complaint': 'Headache',
        'diagnosis': 'Migraine',
        'treatment': 'Paracetamol',
        'temperature': 37.5,
        'status': 'observation',
        'attended_by': 'nurse-1',
        'notes': 'Rested 20 min',
        'return_to_class': true,
        'created_at': '2026-06-10T09:31:00Z',
      });

      expect(visit.id, 'visit-1');
      expect(visit.studentId, 'stu-1');
      expect(visit.visitDate, '2026-06-10');
      expect(visit.visitTime, '09:30:00');
      expect(visit.complaint, 'Headache');
      expect(visit.diagnosis, 'Migraine');
      expect(visit.treatment, 'Paracetamol');
      expect(visit.temperature, 37.5);
      expect(visit.status, 'observation');
      expect(visit.attendedBy, 'nurse-1');
      expect(visit.notes, 'Rested 20 min');
      expect(visit.returnToClass, isTrue);
      expect(visit.createdAt, '2026-06-10T09:31:00Z');
    });

    test('parses a minimal/empty payload with safe defaults', () {
      final visit = ClinicVisit.fromJson(<String, dynamic>{});

      expect(visit.id, '');
      expect(visit.studentId, '');
      expect(visit.complaint, '');
      expect(visit.visitDate, isNull);
      expect(visit.visitTime, isNull);
      expect(visit.diagnosis, isNull);
      expect(visit.treatment, isNull);
      expect(visit.temperature, isNull);
      expect(visit.status, isNull);
      expect(visit.attendedBy, isNull);
      expect(visit.notes, isNull);
      expect(visit.returnToClass, isNull);
      expect(visit.createdAt, isNull);
    });

    test('coerces non-string ids via toString and keeps int temperatures', () {
      final visit = ClinicVisit.fromJson(<String, dynamic>{
        'id': 42,
        'student_id': 7,
        'complaint': 'Fever',
        'temperature': 38,
        'return_to_class': false,
      });

      expect(visit.id, '42');
      expect(visit.studentId, '7');
      expect(visit.temperature, 38);
      expect(visit.returnToClass, isFalse);
    });
  });

  group('clinicVisitStatuses', () {
    test('contains exactly the four DB-backed statuses, in order', () {
      expect(
        clinicVisitStatuses,
        ['observation', 'discharged', 'admitted', 'referred'],
      );
    });
  });

  group('clinicVisitStatusLabel', () {
    test('labels all four DB-backed statuses', () {
      expect(clinicVisitStatusLabel('observation'), 'Under observation');
      expect(clinicVisitStatusLabel('discharged'), 'Discharged');
      expect(clinicVisitStatusLabel('admitted'), 'Admitted');
      expect(clinicVisitStatusLabel('referred'), 'Referred');
    });

    test('passes unknown statuses through unchanged', () {
      expect(clinicVisitStatusLabel('triage'), 'triage');
    });

    test('returns empty string for null', () {
      expect(clinicVisitStatusLabel(null), '');
    });
  });
}
