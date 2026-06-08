import { Test, TestingModule } from '@nestjs/testing';
import { OwnerContextService } from './owner-context.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OwnerContextService', () => {
  let service: OwnerContextService;
  const mockPrisma = {
    org_users: { findFirst: jest.fn() },
    profiles: { findUnique: jest.fn() },
    organizations: { findUnique: jest.fn() },
    schools: { findFirst: jest.fn() },
  };

  const tenantId = 'tenant-uuid-1';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OwnerContextService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<OwnerContextService>(OwnerContextService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns all-null defaults when userId is empty (no DB calls)', async () => {
    const result = await service.getOwnerContext('');
    expect(result).toEqual({
      organization_id: null,
      organization_name: null,
      tenant_id: null,
      school_id: null,
    });
    expect(mockPrisma.org_users.findFirst).not.toHaveBeenCalled();
  });

  it('resolves context via org_users link (with school)', async () => {
    mockPrisma.org_users.findFirst.mockResolvedValue({
      organization_id: 'org-1',
    });
    mockPrisma.organizations.findUnique.mockResolvedValue({
      id: 'org-1',
      name: 'Linked Org',
      tenant_id: tenantId,
    });
    mockPrisma.schools.findFirst.mockResolvedValue({ id: 'school-1' });

    const result = await service.getOwnerContext('user-1');

    expect(mockPrisma.org_users.findFirst).toHaveBeenCalledWith({
      where: { user_id: 'user-1' },
      select: { organization_id: true },
    });
    // profile fallback should NOT run when org_users resolves the org
    expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(result).toEqual({
      organization_id: 'org-1',
      organization_name: 'Linked Org',
      tenant_id: tenantId,
      school_id: 'school-1',
    });
  });

  it('returns null school_id when no school exists for the org', async () => {
    mockPrisma.org_users.findFirst.mockResolvedValue({
      organization_id: 'org-1',
    });
    mockPrisma.organizations.findUnique.mockResolvedValue({
      id: 'org-1',
      name: 'Linked Org',
      tenant_id: tenantId,
    });
    mockPrisma.schools.findFirst.mockResolvedValue(null);

    const result = await service.getOwnerContext('user-1');

    expect(result.school_id).toBeNull();
  });

  it('falls back to profile org/tenant when no org_users link', async () => {
    mockPrisma.org_users.findFirst.mockResolvedValue(null);
    mockPrisma.profiles.findUnique.mockResolvedValue({
      organization_id: 'org-2',
      tenant_id: tenantId,
    });
    mockPrisma.organizations.findUnique.mockResolvedValue({
      id: 'org-2',
      name: 'Profile Org',
      tenant_id: tenantId,
    });
    mockPrisma.schools.findFirst.mockResolvedValue({ id: 'school-9' });

    const result = await service.getOwnerContext('user-1');

    expect(mockPrisma.profiles.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      select: { organization_id: true, tenant_id: true },
    });
    expect(result).toEqual({
      organization_id: 'org-2',
      organization_name: 'Profile Org',
      tenant_id: tenantId,
      school_id: 'school-9',
    });
  });

  it('returns defaults with profile tenant when profile has no organization_id', async () => {
    mockPrisma.org_users.findFirst.mockResolvedValue(null);
    mockPrisma.profiles.findUnique.mockResolvedValue({
      organization_id: null,
      tenant_id: tenantId,
    });

    const result = await service.getOwnerContext('user-1');

    expect(result).toEqual({
      organization_id: null,
      organization_name: null,
      tenant_id: tenantId,
      school_id: null,
    });
    expect(mockPrisma.organizations.findUnique).not.toHaveBeenCalled();
  });

  it('returns all-null defaults when neither org_users nor profile resolve', async () => {
    mockPrisma.org_users.findFirst.mockResolvedValue(null);
    mockPrisma.profiles.findUnique.mockResolvedValue(null);

    const result = await service.getOwnerContext('user-1');

    expect(result).toEqual({
      organization_id: null,
      organization_name: null,
      tenant_id: null,
      school_id: null,
    });
  });

  it('returns defaults (profile tenant) when resolved org row is missing', async () => {
    mockPrisma.org_users.findFirst.mockResolvedValue(null);
    mockPrisma.profiles.findUnique.mockResolvedValue({
      organization_id: 'org-3',
      tenant_id: tenantId,
    });
    mockPrisma.organizations.findUnique.mockResolvedValue(null);

    const result = await service.getOwnerContext('user-1');

    expect(result).toEqual({
      organization_id: null,
      organization_name: null,
      tenant_id: tenantId,
      school_id: null,
    });
  });

  it('returns all-null defaults when org_user org row is missing (no profile tenant)', async () => {
    mockPrisma.org_users.findFirst.mockResolvedValue({
      organization_id: 'org-1',
    });
    mockPrisma.organizations.findUnique.mockResolvedValue(null);

    const result = await service.getOwnerContext('user-1');

    expect(result).toEqual({
      organization_id: null,
      organization_name: null,
      tenant_id: null,
      school_id: null,
    });
    // profile fallback not consulted because org_users provided an org id
    expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
  });
});
