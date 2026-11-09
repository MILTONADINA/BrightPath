import type { CreateStudentDto } from './dto/create-student.dto';
import type { CreateStudentWithProfileDto } from './dto/create-student-with-profile.dto';
import { StudentsCreateWithProfileService } from './students-create-with-profile.service';
import { STUDENTS_LIST_SELECT } from './students-list-select';
import type { StudentsService } from './students.service';

/**
 * Convergence repro, module students (cycles 1-2). The CSV create must send
 * medical text to the encrypted record path, as the legacy import does, and
 * the student list must project only the primary guardian.
 */

type Row = Record<string, unknown>;

describe('students repro: medical text and list projection (INV-TENANCY-013 / INV-TRUTH-004 / NEW-CLAUSE PII)', () => {
  it('CSV create does not write p_medical_info into plaintext students.special_needs', async () => {
    const medical = 'severe penicillin allergy';
    let captured: CreateStudentDto | undefined;
    const students = {
      create: async (dto: CreateStudentDto) => {
        captured = dto;
        return { id: 'stu-csv' };
      },
    };
    const service = new StudentsCreateWithProfileService(
      students as never as StudentsService,
    );
    const dto: CreateStudentWithProfileDto = {
      p_full_name: 'Asha Mwangi',
      p_email: '',
      p_phone: '',
      p_date_of_birth: '2012-03-04',
      p_gender: 'female',
      p_admission_number: 'ADM-300',
      p_admission_date: '2026-08-17',
      p_guardian_name: 'Grace Mwangi',
      p_guardian_phone: '+254700000001',
      p_guardian_email: '',
      p_guardian_relationship: 'mother',
      p_medical_info: medical,
    };

    await service.create(dto, 'admin-a');

    // Plaintext student column is not the medical store; the legacy import
    // routes the same text to medical_conditions (encrypted record).
    expect(captured?.special_needs).toBeUndefined();
    expect(captured?.medical_conditions).toBe(medical);
  });

  it('student list projects only the primary guardian contact (header contract: primary-guardian line)', () => {
    const guardians = STUDENTS_LIST_SELECT.student_guardians as Row;
    const where = guardians.where as Row | undefined;
    const narrowed = where?.is_primary_contact === true || guardians.take === 1;
    expect(narrowed).toBe(true);
  });
});
