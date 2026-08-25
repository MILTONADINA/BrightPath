import { StudentsService } from './students.service';

describe('StudentsService canonical creation adapters', () => {
  const core: any = {};
  const mutations: any = { create: jest.fn() };
  const profiles: any = {};
  const service = new StudentsService(core, mutations, profiles);
  const dto: any = {
    first_name: 'Amina',
    last_name: 'Diallo',
    admission_number: 'ADM-1',
    date_of_birth: '2012-01-01',
    gender: 'female',
    enrollment_date: '2026-08-24',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mutations.create.mockResolvedValue({ id: 'student-1' });
  });

  it('preserves the authorized import organization at the canonical sink', async () => {
    await expect(
      service.createInOrganization(dto, 'admin-1', 'org-1'),
    ).resolves.toEqual({ id: 'student-1' });
    expect(mutations.create).toHaveBeenCalledWith(dto, 'admin-1', {
      organizationId: 'org-1',
    });
  });

  it('binds a provisioned identity and organization into canonical creation', async () => {
    await expect(
      service.createProvisioned(dto, 'admin-1', 'profile-1', 'org-1'),
    ).resolves.toEqual({ id: 'student-1' });
    expect(mutations.create).toHaveBeenCalledWith(dto, 'admin-1', {
      profileId: 'profile-1',
      organizationId: 'org-1',
    });
  });
});
