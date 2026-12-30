import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SlugClaimService } from './tenant-lifecycle/slug-claim.service';
import { assignPlatformHod } from './platform-hod-audit-assignment.helper';
import {
  assertDepartmentInScope,
  requireHodAuditScope,
} from './platform-hod-audit-scope.helper';
import { PlatformSettingsJsonService } from './platform-settings-json.service';
import { PlatformTenantsService } from './platform-tenants.service';

const TENANT = '00000000-0000-4000-8000-000000000010';
const SCHOOL = '00000000-0000-4000-8000-00000000000a';

describe('platform HOD audit scope edges', () => {
  it('requires an immutable route scope and a concrete department school', () => {
    expect(() => requireHodAuditScope(undefined)).toThrow(ForbiddenException);
    expect(() =>
      assertDepartmentInScope(
        { tenantWide: true, organizationIds: [] },
        { organization_id: null, school_id: null },
      ),
    ).toThrow('Department organization scope is unavailable');
  });

  it('rejects a tenant member who lacks both an HOD role and staff row in the school', async () => {
    const userRolesFind = jest
      .fn()
      .mockResolvedValueOnce({ id: 'membership-role' })
      .mockResolvedValueOnce(null);
    const staffFind = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    const tx = {
      departments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'department-1',
          organization_id: SCHOOL,
          school_id: null,
        }),
      },
      user_roles: { findFirst: userRolesFind },
      staff: { findFirst: staffFind },
      profiles: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      $transaction: jest.fn((run: (client: typeof tx) => Promise<unknown>) =>
        run(tx),
      ),
    } as unknown as PrismaService;

    await expect(
      assignPlatformHod(
        prisma,
        TENANT,
        { hodId: 'user-1', departmentId: 'department-1' },
        { tenantWide: false, organizationIds: [SCHOOL] },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(userRolesFind).toHaveBeenCalledTimes(2);
  });
});

describe('platform JSON settings concurrency edges', () => {
  it('updates an existing global key under the advisory lock', async () => {
    const tx = {
      $executeRaw: jest.fn(),
      system_settings: {
        findFirst: jest.fn().mockResolvedValue({ id: 'setting-1' }),
        update: jest.fn().mockResolvedValue({ id: 'setting-1' }),
        create: jest.fn(),
      },
    };
    const prisma = {
      $transaction: jest.fn((run: (client: typeof tx) => Promise<unknown>) =>
        run(tx),
      ),
    } as unknown as PrismaService;
    await expect(
      new PlatformSettingsJsonService(prisma).setValue(null, 'backup-policy', {
        enabled: true,
      }),
    ).resolves.toEqual({ success: true });
    expect(tx.system_settings.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'setting-1', tenant_id: null } }),
    );
    expect(tx.system_settings.create).not.toHaveBeenCalled();
  });

  it('rejects a non-array setting and an array containing scalar items', async () => {
    const tenantSettings = {
      findUnique: jest
        .fn()
        .mockResolvedValueOnce({ value: { not: 'an array' } })
        .mockResolvedValueOnce({ value: [null] }),
      upsert: jest.fn(),
    };
    const tx = {
      $executeRaw: jest.fn(),
      tenant_admin_settings: tenantSettings,
      system_settings: { findFirst: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn((run: (client: typeof tx) => Promise<unknown>) =>
        run(tx),
      ),
    } as unknown as PrismaService;
    const service = new PlatformSettingsJsonService(prisma);

    await expect(
      service.deleteArrayItem(TENANT, 'records', 'item-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.upsertArrayItem(TENANT, 'records', 'item-1', { name: 'One' }),
    ).rejects.toThrow('Stored array contains an invalid item');
    expect(tenantSettings.upsert).not.toHaveBeenCalled();
  });

  it('creates the first global array setting atomically', async () => {
    const tx = {
      $executeRaw: jest.fn(),
      tenant_admin_settings: { findUnique: jest.fn(), upsert: jest.fn() },
      system_settings: {
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
        create: jest.fn().mockResolvedValue({ id: 'setting-1' }),
      },
    };
    const prisma = {
      $transaction: jest.fn((run: (client: typeof tx) => Promise<unknown>) =>
        run(tx),
      ),
    } as unknown as PrismaService;
    await expect(
      new PlatformSettingsJsonService(prisma).upsertArrayItem(
        undefined,
        'licenses',
        'license-1',
        { name: 'Regional license' },
      ),
    ).resolves.toEqual({ success: true });
    expect(tx.system_settings.create).toHaveBeenCalledWith({
      data: {
        tenant_id: null,
        category: 'platform_json',
        key: 'licenses',
        value: [{ id: 'license-1', name: 'Regional license' }],
      },
    });
  });
});

describe('platform tenant update allowlist edges', () => {
  const makeService = (update: jest.Mock) =>
    new PlatformTenantsService(
      { tenants: { update } } as unknown as PrismaService,
      {} as SlugClaimService,
    );

  it('forwards only name and country fields, never phantom columns', async () => {
    const update = jest.fn().mockResolvedValue({ id: 'tenant-1' });
    await expect(
      makeService(update).updateTenant('tenant-1', {
        name: 'Renamed',
        country_code: 'KE',
        phantom: 'x',
      } as unknown as { name?: string; country_code?: string }),
    ).resolves.toEqual({ id: 'tenant-1' });
    expect(update).toHaveBeenCalledWith({
      where: { id: 'tenant-1' },
      data: { name: 'Renamed', country_code: 'KE' },
    });
  });

  it.each([
    [{ domain: 'school.example.org' }],
    [{ subscription_tier: 'growth' }],
  ])(
    'feature 36 FR-021/FR-006: refuses a direct %j write and writes nothing',
    async (field) => {
      const update = jest.fn();
      await expect(
        makeService(update).updateTenant('tenant-1', {
          ...field,
          country_code: 'KE',
        } as unknown as { country_code?: string }),
      ).rejects.toMatchObject({ code: 'PLATFORM.OPERATION.RETIRED' });
      expect(update).not.toHaveBeenCalled();
    },
  );
});
