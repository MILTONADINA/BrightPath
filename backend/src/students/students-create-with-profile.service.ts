import { BadRequestException, Injectable } from '@nestjs/common';
import { StudentsService } from './students.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { CreateStudentWithProfileDto } from './dto/create-student-with-profile.dto';

/** Splits "First Middle Last" into first + last (last token is the surname). */
function splitName(full: string): { first: string; last: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  // FR-016: a single-part name keeps an empty family part; it is never
  // duplicated into the family column.
  if (parts.length <= 1) return { first: parts[0] ?? full, last: '' };
  return { first: parts[0], last: parts[parts.length - 1] };
}

/**
 * The in-code CreateStudentDto built below is handed straight to
 * StudentsService.create and is NEVER re-run through the global ValidationPipe,
 * so CreateStudentDto's own @MaxLength(100) on the name columns does not fire.
 * students.first_name/last_name (and the guardian name columns) are
 * @db.VarChar(100); a single >100-char CSV token would otherwise overflow and
 * surface as a raw Postgres 22001 → 500 instead of a clean 400. Guard here.
 */
function assertNameFits(value: string, label: string): void {
  if (value.length > 100)
    throw new BadRequestException(`${label} exceeds 100 characters`);
}

/**
 * Backs the portal's CSV bulk-import (createStudentWithProfile): creates a
 * student from the flat RPC-style payload together with a guardian that is
 * actually LINKED to the student.
 *
 * F-004 fix: the guardian fields are mapped onto the structured guardian_*
 * fields of CreateStudentDto and handed to StudentsService.create, whose
 * internal $transaction (StudentsCreateHelpersService.attachGuardian) creates
 * the guardian, de-duplicates by phone/email, AND writes the student_guardians
 * link row — atomically. A guardian write failure now rolls the student back,
 * and no orphan (unlinked) guardian rows are produced. tenant_id is resolved
 * from the caller's JWT inside StudentsService — never from the body.
 */
@Injectable()
export class StudentsCreateWithProfileService {
  constructor(private readonly students: StudentsService) {}

  async create(dto: CreateStudentWithProfileDto, userId: string) {
    const name = splitName(dto.p_full_name);
    const g = splitName(dto.p_guardian_name);
    assertNameFits(name.first, 'First name');
    assertNameFits(name.last, 'Last name');
    assertNameFits(g.first, 'Guardian first name');
    assertNameFits(g.last, 'Guardian last name');
    const studentDto: CreateStudentDto = {
      first_name: name.first,
      last_name: name.last,
      admission_number: dto.p_admission_number,
      // A blank/null CSV cell stays blank ('') and is rejected with a clean 400
      // by StudentsMutationsService.parseRequiredDate (the shared sink) — never
      // written as new Date('') = Invalid Date into students.date_of_birth. A
      // blank cell is refused here rather than stored as an unrecorded date.
      date_of_birth: dto.p_date_of_birth ?? '',
      gender: dto.p_gender,
      email: dto.p_email || undefined,
      phone: dto.p_phone || undefined,
      enrollment_date: dto.p_admission_date,
      // INV-SEC-063: CSV medical text goes to the encrypted medical record
      // (as legacy-student-import does), never the plaintext students row.
      medical_conditions: dto.p_medical_info ?? undefined,
      // Guardian → resolved + linked atomically inside students.create().
      guardian_first_name: g.first,
      guardian_last_name: g.last,
      guardian_phone: dto.p_guardian_phone || undefined,
      guardian_email: dto.p_guardian_email || undefined,
      guardian_relationship: dto.p_guardian_relationship || 'guardian',
      guardian_id: dto.p_guardian_id || undefined,
    };

    return this.students.create(studentDto, userId);
  }
}
