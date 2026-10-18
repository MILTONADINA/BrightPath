import { Test, TestingModule } from '@nestjs/testing';
import { UsersOrganizationService } from './users-organization.service';
import { PrismaService } from '../prisma/prisma.service';

describe('UsersOrganizationService', () => {
  let service: UsersOrganizationService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersOrganizationService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<UsersOrganizationService>(UsersOrganizationService);
  });

  afterEach(() => jest.clearAllMocks());

  it('queries the profile by the caller id only', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({
      organization_id: 'org-1',
    });

    await service.myOrganizationId('user-1');

    expect(mockPrisma.profiles.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      select: { organization_id: true },
    });
  });

  it('prefers organization_id when present', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({
      organization_id: 'org-1',
    });

    await expect(service.myOrganizationId('user-1')).resolves.toEqual({
      organizationId: 'org-1',
    });
  });

  it('does not query the dropped school_id compatibility column', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({
      organization_id: null,
    });

    await expect(service.myOrganizationId('user-1')).resolves.toEqual({
      organizationId: null,
    });
  });

  it('returns null when neither column is set', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({
      organization_id: null,
    });

    await expect(service.myOrganizationId('user-1')).resolves.toEqual({
      organizationId: null,
    });
  });

  it('returns null when the profile does not exist', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(null);

    await expect(service.myOrganizationId('ghost')).resolves.toEqual({
      organizationId: null,
    });
  });
});
