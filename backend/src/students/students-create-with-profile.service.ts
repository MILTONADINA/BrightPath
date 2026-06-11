import { Injectable } from '@nestjs/common';
import { StudentsService } from './students.service';
import { GuardiansService } from '../guardians/guardians.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { CreateStudentWithProfileDto } from './dto/create-student-with-profile.dto';

/** Splits "First Middle Last" into first + last (last token is the surname). */
function splitName(full: string): { first: string; last: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1)
    return { first: parts[0] ?? full, last: parts[0] ?? '' };
  return { first: parts[0], last: parts[parts.length - 1] };
}

/**
 * Backs the portal's CSV bulk-import (createStudentWithProfile): creates a
 * student from the flat RPC-style payload, then a linked guardian. tenant_id is
 * resolved from the caller's JWT inside StudentsService — never from the body.
 */
@Injectable()
export class StudentsCreateWithProfileService {
  constructor(
    private readonly students: StudentsService,
    private readonly guardians: GuardiansService,
  ) {}

  async create(dto: CreateStudentWithProfileDto, userId: string) {
    const name = splitName(dto.p_full_name);
    const studentDto: CreateStudentDto = {
      first_name: name.first,
      last_name: name.last,
      admission_number: dto.p_admission_number,
      date_of_birth: dto.p_date_of_birth ?? '',
      gender: dto.p_gender,
      email: dto.p_email || undefined,
      phone: dto.p_phone || undefined,
      admission_date: dto.p_admission_date,
      medical_info: dto.p_medical_info ?? undefined,
    } as unknown as CreateStudentDto;

    const student = await this.students.create(studentDto, userId);
    const tenantId = (student as { tenant_id?: string }).tenant_id ?? '';
    const g = splitName(dto.p_guardian_name);
    await this.guardians.create(
      {
        first_name: g.first,
        last_name: g.last,
        phone: dto.p_guardian_phone,
        email: dto.p_guardian_email,
        relationship: dto.p_guardian_relationship,
      } as never,
      tenantId,
    );
    return student;
  }
}
