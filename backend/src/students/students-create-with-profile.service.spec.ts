import { Test } from '@nestjs/testing';
import { StudentsCreateWithProfileService } from './students-create-with-profile.service';
import { StudentsService } from './students.service';
import { GuardiansService } from '../guardians/guardians.service';

describe('StudentsCreateWithProfileService', () => {
  let svc: StudentsCreateWithProfileService;
  const students = {
    create: jest.fn().mockResolvedValue({ id: 's-1', tenant_id: 't-1' }),
  };
  const guardians = { create: jest.fn().mockResolvedValue({ id: 'g-1' }) };
  beforeEach(async () => {
    const m = await Test.createTestingModule({
      providers: [
        StudentsCreateWithProfileService,
        { provide: StudentsService, useValue: students },
        { provide: GuardiansService, useValue: guardians },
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

  it('creates the student (name split) then a linked guardian under the same tenant', async () => {
    const res = await svc.create(dto, 'u-1');
    expect(res).toEqual({ id: 's-1', tenant_id: 't-1' });
    expect(students.create).toHaveBeenCalledWith(
      expect.objectContaining({
        first_name: 'John',
        last_name: 'Doe',
        admission_number: 'ADM-1',
        gender: 'male',
      }),
      'u-1',
    );
    expect(guardians.create).toHaveBeenCalledWith(
      expect.objectContaining({
        first_name: 'Jane',
        last_name: 'Doe',
        relationship: 'mother',
      }),
      't-1',
    );
  });

  it('handles single-token names and nullish optional fields', async () => {
    students.create.mockResolvedValueOnce({ id: 's-2' }); // no tenant_id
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
    // single token -> first === last.
    expect(studentArg.first_name).toBe('Madonna');
    expect(studentArg.last_name).toBe('Madonna');
    // nullish fallbacks.
    expect(studentArg.date_of_birth).toBe('');
    expect(studentArg.email).toBeUndefined();
    expect(studentArg.phone).toBeUndefined();
    // single-token guardian name -> first === last.
    const guardianArg = guardians.create.mock.calls[0][0];
    expect(guardianArg.first_name).toBe('Guardian');
    expect(guardianArg.last_name).toBe('Guardian');
    // missing tenant_id falls back to empty string.
    expect(guardians.create.mock.calls[0][1]).toBe('');
  });
});
