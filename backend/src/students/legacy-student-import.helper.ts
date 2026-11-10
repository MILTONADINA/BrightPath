import { CreateStudentDto } from './dto/create-student.dto';
import { ImportStudentRecordDto } from './dto/import-student-record.dto';

export function buildLegacyStudentCreateDto(
  dto: ImportStudentRecordDto,
  profileName: string | null,
  admissionNumber: string,
  enrollmentDate: string,
): CreateStudentDto {
  const nameParts = (profileName ?? '').trim().split(/\s+/).filter(Boolean);
  const guardianParts = (dto.guardian_name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  return {
    first_name: nameParts[0] || 'Student',
    // FR-016: a single-part name has no surname. Never invent one (the admission
    // number was used as a placeholder surname); store null.
    last_name: nameParts.length > 1 ? nameParts.slice(1).join(' ') : null,
    admission_number: admissionNumber,
    date_of_birth: dto.date_of_birth,
    gender: dto.gender,
    enrollment_date: enrollmentDate,
    guardian_first_name: guardianParts[0],
    guardian_last_name:
      guardianParts.length > 1 ? guardianParts.slice(1).join(' ') : undefined,
    guardian_phone: dto.guardian_phone,
    guardian_email: dto.guardian_email,
    guardian_relationship: dto.guardian_relationship,
    guardian_id: dto.guardian_id,
    // The canonical creation path encrypts medical_conditions before writing
    // student_medical_records. It never stores this value in students.notes.
    medical_conditions: dto.medical_info,
  };
}
