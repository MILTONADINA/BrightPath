import { Test } from '@nestjs/testing';
import { StudentsCreateWithProfileService } from './students-create-with-profile.service';
import { StudentsService } from './students.service';

describe('StudentsCreateWithProfileService', () => {
  let svc: StudentsCreateWithProfileService;
  const students = {
    create: jest.fn().mockResolvedValue({ id: 's-1', tenant_id: 't-1' }),
  };
  beforeEach(async () => {
    const m = await Test.createTestingModule({
      providers: [
        StudentsCreateWithProfileService,
        { provide: StudentsService, useValue: students },
      ],
    }).compile();
    svc = m.get(StudentsCreateWithProfileService);
  });
  afterEach(() => jest.clearAllMocks());

  const dto: any = {
    p_full_name: 'John Otieno Doe',
    p_email: 'j@x.com',
    p_phone: '+254700',
    p_date_of_birth: '2012-01-01',
    p_gender: 'male',
    p_admission_number: 'ADM-1',
    p_admission_date: '2026-01-01',
    p_guardian_name: 'Jane Doe',
    p_guardian_phone: '+254711',
    p_guardian_email: 'jane@x.com',
    p_guardian_relationship: 'mother',
    p_medical_info: null,
  };

  // F-004: the guardian must be LINKED, which now happens atomically inside
  // students.create() via its $transaction (attachGuardian writes both the
  // guardian row AND the student_guardians link). The flat guardian fields
  // therefore have to be mapped onto the structured guardian_* fields and
  // handed to students.create — NOT written through a separate, unlinked
  // guardians.create call.
  it('maps guardian fields into the student DTO so they are linked atomically', async () => {
    const res = await svc.create(dto, 'u-1');
    expect(res).toEqual({ id: 's-1', tenant_id: 't-1' });
    expect(students.create).toHaveBeenCalledWith(
      expect.objectContaining({
        first_name: 'John',
        last_name: 'Doe',
        admission_number: 'ADM-1',
        gender: 'male',
        // Guardian threaded through the structured fields that attachGuardian
        // consumes to create the guardian + student_guardians link in one tx.
        guardian_first_name: 'Jane',
        guardian_last_name: 'Doe',
        guardian_phone: '+254711',
        guardian_email: 'jane@x.com',
        guardian_relationship: 'mother',
      }),
      'u-1',
    );
  });

  it('does exactly one create call (no separate unlinked guardian write)', async () => {
    await svc.create(dto, 'u-1');
    expect(students.create).toHaveBeenCalledTimes(1);
  });

  it('propagates a student.create failure (atomic — no orphan guardian)', async () => {
    students.create.mockRejectedValueOnce(new Error('db down'));
    await expect(svc.create(dto, 'u-1')).rejects.toThrow('db down');
  });

  // A single >100-char CSV token would overflow the VarChar(100) name columns
  // and surface as a raw Postgres 22001 → 500, because the in-code
  // CreateStudentDto is never re-run through the global ValidationPipe. The
  // service must reject it up front with a clean 400 and never reach create().
  it('rejects a student name token over 100 chars with a 400 (no create call)', async () => {
    const longDto = { ...dto, p_full_name: 'A'.repeat(101) };
    await expect(svc.create(longDto, 'u-1')).rejects.toThrow(
      'First name exceeds 100 characters',
    );
    expect(students.create).not.toHaveBeenCalled();
  });

  it('rejects a guardian name token over 100 chars with a 400 (no create call)', async () => {
    const longDto = { ...dto, p_guardian_name: 'B'.repeat(101) };
    await expect(svc.create(longDto, 'u-1')).rejects.toThrow(
      'Guardian first name exceeds 100 characters',
    );
    expect(students.create).not.toHaveBeenCalled();
  });

  it('allows a name token of exactly 100 chars', async () => {
    const okDto = { ...dto, p_full_name: 'C'.repeat(100) };
    await expect(svc.create(okDto, 'u-1')).resolves.toBeDefined();
    expect(students.create).toHaveBeenCalledTimes(1);
  });

  it('handles single-token names and nullish optional fields', async () => {
    students.create.mockResolvedValueOnce({ id: 's-2' });
    const singleNameDto: any = {
      p_full_name: 'Madonna',
      p_gender: 'female',
      p_admission_number: 'ADM-2',
      p_admission_date: '2026-01-01',
      p_guardian_name: 'Guardian',
      p_guardian_phone: '+254722',
      p_guardian_email: 'g@x.com',
      p_guardian_relationship: 'aunt',
      // p_email / p_phone / p_date_of_birth / p_medical_info omitted
    };

    const res = await svc.create(singleNameDto, 'u-2');

    expect(res).toEqual({ id: 's-2' });
    const studentArg = students.create.mock.calls[0][0];
    // FR-016 (BP-UX-PLAIN-CONTENT-001): a single token is a valid mononym. It is
    // the first name only; the surname is NULL, never a copy of the first name.
    expect(studentArg.first_name).toBe('Madonna');
    expect(studentArg.last_name).toBeNull();
    // nullish fallbacks.
    expect(studentArg.date_of_birth).toBe('');
    expect(studentArg.email).toBeUndefined();
    expect(studentArg.phone).toBeUndefined();
    // single-token guardian name -> first === last (last falls back to first).
    expect(studentArg.guardian_first_name).toBe('Guardian');
    expect(studentArg.guardian_last_name).toBe('Guardian');
  });
});
