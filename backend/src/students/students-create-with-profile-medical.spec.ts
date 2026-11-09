import type { CreateStudentDto } from './dto/create-student.dto';
import type { CreateStudentWithProfileDto } from './dto/create-student-with-profile.dto';
import { StudentsCreateWithProfileService } from './students-create-with-profile.service';
import type { StudentsService } from './students.service';

/**
 * Regression spec, module students (INV-SEC-063). The CSV create must send
 * medical text to the encrypted medical record path, as the legacy import does,
 * and never to the plaintext students.special_needs column.
 */

describe('students: CSV create routes medical text to the encrypted record (INV-SEC-063)', () => {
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
});
