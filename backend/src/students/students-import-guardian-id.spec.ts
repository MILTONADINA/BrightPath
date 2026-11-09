import { Test } from '@nestjs/testing';
import { StudentsCreateWithProfileService } from './students-create-with-profile.service';
import { StudentsService } from './students.service';
import { buildLegacyStudentCreateDto } from './legacy-student-import.helper';

// INV-TENANCY-025: a matched guardian is reused only by an explicit id, so every
// import path must carry that id through to students.create (sibling rows).
describe('import paths forward an explicit guardian_id (INV-TENANCY-025)', () => {
  const GUARDIAN = '7d3f0a8e-2b1c-4c55-9a1e-0f4b6c2d9e11';

  it('create-with-profile forwards p_guardian_id as guardian_id', async () => {
    const students = { create: jest.fn().mockResolvedValue({ id: 's-2' }) };
    const m = await Test.createTestingModule({
      providers: [
        StudentsCreateWithProfileService,
        { provide: StudentsService, useValue: students },
      ],
    }).compile();
    const svc = m.get(StudentsCreateWithProfileService);
    await svc.create(
      {
        p_full_name: 'Amani Doe',
        p_date_of_birth: '2014-02-02',
        p_gender: 'female',
        p_admission_number: 'ADM-2',
        p_admission_date: '2026-01-01',
        p_guardian_name: 'Jane Doe',
        p_guardian_phone: '+254711',
        p_guardian_email: 'jane@x.com',
        p_guardian_relationship: 'mother',
        p_guardian_id: GUARDIAN,
      } as never,
      'u-1',
    );
    expect(students.create).toHaveBeenCalledWith(
      expect.objectContaining({ guardian_id: GUARDIAN }),
      'u-1',
    );
  });

  it('legacy record import forwards guardian_id', () => {
    const out = buildLegacyStudentCreateDto(
      { guardian_name: 'Jane Doe', guardian_id: GUARDIAN } as never,
      'Amani Doe',
      'ADM-2',
      '2026-01-01',
    );
    expect(out.guardian_id).toBe(GUARDIAN);
  });
});
