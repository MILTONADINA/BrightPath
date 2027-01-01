import { lockingTx } from '../auth/role-grants/platform-account-lock.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { OrganizationInitService } from './organization-init.service';
import { OrganizationOnboardingService } from './organization-onboarding.service';
import { PrismaService } from '../prisma/prisma.service';
import { InitializeOrgDto, SetupType } from './dto/initialize-org.dto';

// The founding classification has its own spec and whole-way test.
jest.mock('./organization-institution-founding.helper', () => ({
  recordFoundingClassification: jest.fn(),
}));

type RoleRow = { tenant_id: string | null; role?: string } | null;

const dto = (over: Partial<InitializeOrgDto> = {}): InitializeOrgDto =>
  ({
    setupType: SetupType.STANDALONE,
    orgName: 'Attacker School',
    slug: 'attacker-school',
    countryPresetId: 'KE',
    currency: 'KES',
    timezone: 'Africa/Nairobi',
    locale: 'en',
    ...over,
  }) as InitializeOrgDto;

describe('OrganizationInitService — /organization/initialize authorization', () => {
  let service: OrganizationInitService;
  let prisma: {
    country_presets: { findUnique: jest.Mock };
    user_roles: { findFirst: jest.Mock; create: jest.Mock };
    organizations: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
      create: jest.Mock;
    };
    tenants: { update: jest.Mock };
    profiles: {
      upsert: jest.Mock;
      findUnique: jest.Mock;
      findFirst: jest.Mock;
    };
    public_users: { findFirst: jest.Mock; createMany: jest.Mock };
    onboarding_state: { findFirst: jest.Mock; create: jest.Mock };
    access_grants: { findMany: jest.Mock };
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
  };

  /** owning = answer to the tenant-owning-role query, membership = any tenant role */
  const setRoles = (owning: RoleRow, membership: RoleRow) =>
    prisma.user_roles.findFirst.mockImplementation(
      (args: { where: { role?: { in: string[] } } }) =>
        Promise.resolve(args.where.role ? owning : membership),
    );

  beforeEach(async () => {
    prisma = {
      access_grants: { findMany: jest.fn(() => Promise.resolve([])) },
      country_presets: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'KE',
          currency: 'KES',
          timezone: 'Africa/Nairobi',
        }),
      },
      user_roles: { findFirst: jest.fn(), create: jest.fn() },
      organizations: {
        findFirst: jest
          .fn()
          .mockImplementation((args: { where?: { id?: string } }) =>
            Promise.resolve({ id: args.where?.id ?? 'org-existing' }),
          ),
        findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn(),
        count: jest.fn().mockResolvedValue(1),
        create: jest.fn(),
      },
      tenants: { update: jest.fn() },
      // findUnique: the init authz guard reads profiles.tenant_id — a profile
      // can be tenant-bound with every user_roles row deleted (offboarding).
      // null here = genuine first-time signup.
      profiles: {
        upsert: jest.fn(),
        findUnique: jest.fn().mockResolvedValue({ tenant_id: null }),
        findFirst: jest.fn(),
      },
      // FR-075: the founder's actor row, read before it is written.
      public_users: { findFirst: jest.fn(), createMany: jest.fn() },
      onboarding_state: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'onb-1' }),
      },
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { tenant_id: 'tenant-new', organization_id: 'org-new' },
        ]),
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn((cb: (tx: unknown) => unknown) =>
        cb(lockingTx(prisma)),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrganizationInitService,
        OrganizationOnboardingService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(OrganizationInitService);
  });

  it('DENIES a student of an existing tenant: no tenant minted, no profile re-point, no self-granted admin role', async () => {
    setRoles(null, { tenant_id: 'tenant-victim', role: 'student' });

    await expect(
      service.initializeOrganization(
        dto(),
        'student-1',
        'student@school.test',
        'Student One',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    // The signup RPC (which mints the tenant + grants 'admin') never runs…
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    // …the caller profile is never re-pointed at another tenant…
    expect(prisma.profiles.upsert).not.toHaveBeenCalled();
    // …and no school_admin/owner row is created for the caller.
    expect(prisma.user_roles.create).not.toHaveBeenCalled();
  });

  it('DENIES a teacher of an existing tenant', async () => {
    setRoles(null, { tenant_id: 'tenant-victim', role: 'teacher' });

    await expect(
      service.initializeOrganization(
        dto({ setupType: SetupType.GROUP }),
        'teacher-1',
        'teacher@school.test',
        'Teacher One',
      ),
    ).rejects.toThrow(/already belongs to an organization/i);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('ALLOWS genuine first-time signup (no tenant, no roles) — the flow portal auth-helpers/setupService drives', async () => {
    setRoles(null, null);

    const result = await service.initializeOrganization(
      dto(),
      'fresh-user',
      'founder@school.test',
      'Founder',
    );

    expect(result).toEqual({
      success: true,
      tenant_id: 'tenant-new',
      organization_id: 'org-new',
    });
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(prisma.profiles.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'fresh-user' },
      }),
    );
    expect(prisma.user_roles.create).toHaveBeenCalledWith({
      data: {
        user_id: 'fresh-user',
        tenant_id: 'tenant-new',
        role: 'school_admin',
      },
    });
  });

  it('never logs signup PII or returns the RPC diagnostic text', async () => {
    setRoles(null, null);
    const log = jest
      .spyOn((service as any).logger, 'log')
      .mockImplementation(() => undefined);
    prisma.$queryRaw.mockResolvedValueOnce([
      {
        tenant_id: null,
        organization_id: null,
        message: 'internal relation tenant_bootstrap_state is inconsistent',
      },
    ]);

    await expect(
      service.initializeOrganization(
        dto({ orgName: 'Private Academy Name' }),
        'fresh-private-user',
        'principal.private@example.test',
        'Private Principal',
      ),
    ).rejects.toThrow('Failed to initialize tenant');

    const retained = log.mock.calls
      .flat()
      .map((arg: unknown) =>
        arg instanceof Error
          ? `${arg.name}: ${arg.message}`
          : JSON.stringify(arg),
      )
      .join('\n');
    expect(retained).not.toContain('principal.private@example.test');
    expect(retained).not.toContain('Private Principal');
    expect(retained).not.toContain('Private Academy Name');
    expect(retained).not.toContain('tenant_bootstrap_state');
  });

  it('redacts rejected RPC diagnostics before logging them', async () => {
    setRoles(null, null);
    const log = jest
      .spyOn((service as any).logger, 'error')
      .mockImplementation(() => undefined);
    const failure = Object.assign(
      new Error(
        'insert failed for principal.private@example.test / Private Principal',
      ),
      { code: 'P2010' },
    );
    prisma.$queryRaw.mockRejectedValueOnce(failure);

    await expect(
      service.initializeOrganization(
        dto({ orgName: 'Private Academy Name' }),
        'fresh-private-user',
        'principal.private@example.test',
        'Private Principal',
      ),
    ).rejects.toBe(failure);

    const retained = log.mock.calls
      .flat()
      .map((arg: unknown) =>
        arg instanceof Error
          ? `${arg.name}: ${arg.message}`
          : JSON.stringify(arg),
      )
      .join('\n');
    expect(retained).toContain('P2010');
    expect(retained).not.toContain('principal.private@example.test');
    expect(retained).not.toContain('Private Principal');
    expect(retained).not.toContain('Private Academy Name');
  });

  it('keeps the RPC-allocated slug while preserving legitimate tenant configuration', async () => {
    setRoles(null, null);

    await service.initializeOrganization(
      dto({ orgName: 'Same Name W012', slug: 'colliding-client-slug-W012' }),
      'fresh-user-W012',
      'founder-W012@school.test',
      'Founder W012',
    );

    expect(prisma.tenants.update).toHaveBeenCalledWith({
      where: { id: 'tenant-new' },
      data: {
        name: 'Same Name W012',
        country_code: 'KE',
        country_preset_id: 'KE',
        currency: 'KES',
        timezone: 'Africa/Nairobi',
      },
    });
    const updateData = prisma.tenants.update.mock.calls[0][0].data;
    expect(updateData).not.toHaveProperty('slug');
  });

  it('RESUMES the caller own tenant when it already holds owner (group signup retry)', async () => {
    setRoles({ tenant_id: 'tenant-mine', role: 'owner' }, null);

    const result = await service.initializeOrganization(
      dto({ setupType: SetupType.GROUP }),
      'founder',
      'founder@school.test',
      'Founder',
    );

    expect(result).toEqual({
      success: true,
      tenant_id: 'tenant-mine',
      organization_id: 'org-existing',
    });
    // No second orphan tenant is minted on the retry.
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-mine',
        parent_organization_id: null,
        type: 'group',
      },
      select: { id: true },
    });
  });

  it("RESUMES for the raw 'admin' role the standalone signup RPC actually grants (retry after a post-RPC crash)", async () => {
    setRoles({ tenant_id: 'tenant-mine', role: 'admin' }, null);

    const result = await service.initializeOrganization(
      dto(),
      'founder',
      'founder@school.test',
      'Founder',
    );

    expect(result).toEqual({
      success: true,
      tenant_id: 'tenant-mine',
      organization_id: 'org-existing',
    });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('treats only governance-owner roles as resumable tenant ownership', async () => {
    setRoles(null, null);

    await service.initializeOrganization(
      dto(),
      'fresh-user',
      'founder@school.test',
      'Founder',
    );

    const owningQuery = prisma.user_roles.findFirst.mock.calls[0][0] as {
      where: { role: { in: string[] } };
    };
    expect(owningQuery.where.role.in).toEqual(['owner', 'school_owner']);
    expect(owningQuery.where.role.in).not.toContain('school_admin');
    expect(owningQuery.where.role.in).not.toContain('admin');
    expect(owningQuery.where.role.in).not.toContain('org_admin');
  });

  it('uses the canonical country currency and timezone rather than crafted client values', async () => {
    setRoles(null, null);
    prisma.country_presets.findUnique.mockResolvedValueOnce({
      id: 'NG',
      currency: 'NGN',
      timezone: 'Africa/Lagos',
    });

    await service.initializeOrganization(
      dto({
        countryPresetId: 'NG',
        currency: 'USD',
        timezone: 'America/Chicago',
        setupType: SetupType.GROUP,
      }),
      'fresh-user',
      'founder@group.test',
      'Founder',
    );

    expect(prisma.tenants.update).toHaveBeenCalledWith({
      where: { id: 'tenant-new' },
      data: expect.objectContaining({
        country_code: 'NG',
        country_preset_id: 'NG',
        currency: 'NGN',
        timezone: 'Africa/Lagos',
      }),
    });
    expect(prisma.$queryRaw.mock.calls[0]).toContain('NGN');
    expect(prisma.$queryRaw.mock.calls[0]).not.toContain('USD');
  });

  it('does not create the historical phantom secondary organization for a group', async () => {
    setRoles(null, null);

    await service.initializeOrganization(
      dto({ setupType: SetupType.GROUP }),
      'fresh-owner',
      'owner@group.test',
      'Owner',
    );

    expect(prisma.organizations.create).not.toHaveBeenCalled();
    expect(prisma.organizations.count).not.toHaveBeenCalled();
    expect(prisma.organizations.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'org-new' } }),
    );
  });
});
