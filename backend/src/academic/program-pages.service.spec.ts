import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ProgramPagesService } from './program-pages.service';
import { resolveProgramOrganization } from './program-organization-scope.helper';

jest.mock('./program-organization-scope.helper', () => ({
  resolveProgramOrganization: jest.fn(),
}));

describe('ProgramPagesService', () => {
  const profiles = { findUnique: jest.fn() };
  const programs = { findMany: jest.fn(), count: jest.fn() };
  const service = new ProgramPagesService({ profiles, programs } as never);
  const resolveOrganization = resolveProgramOrganization as jest.MockedFunction<
    typeof resolveProgramOrganization
  >;

  beforeEach(() => {
    jest.clearAllMocks();
    profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-a' });
    resolveOrganization.mockResolvedValue('org-a');
    programs.findMany.mockResolvedValue([
      { id: 'p101', program_name: 'Zoology' },
    ]);
    programs.count.mockResolvedValue(101);
  });

  it('returns page two from the authorized organization catalog', async () => {
    const page = await service.findPage('user-a', {
      organizationId: 'org-a',
      page: 2,
      limit: 100,
    });

    expect(page.data[0].id).toBe('p101');
    expect(page.meta).toEqual({
      total: 101,
      page: 2,
      limit: 100,
      hasMore: false,
    });
    expect(programs.findMany).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-a', organization_id: 'org-a' },
      orderBy: [{ program_name: 'asc' }, { id: 'asc' }],
      skip: 100,
      take: 100,
    });
  });

  it('rejects contradictory organization aliases', async () => {
    await expect(
      service.findPage('user-a', {
        organizationId: 'org-a',
        schoolId: 'org-b',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(programs.findMany).not.toHaveBeenCalled();
  });

  it('fails closed when the actor has no tenant', async () => {
    profiles.findUnique.mockResolvedValue(null);
    await expect(service.findPage('user-a', {})).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
