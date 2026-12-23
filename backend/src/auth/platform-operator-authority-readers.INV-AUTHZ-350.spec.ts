/**
 * INV-AUTHZ-350 (feature 30 FR-021): every direct reader of role rows that can
 * admit on the platform label applies the snapshot's rule. Each case drives the
 * real reader over the in-memory callers of the platform-authority world.
 */
import { Test } from '@nestjs/testing';
import { announcementDepartmentScope } from '../communication/announcement-department-scope.helper';
import { resolveActorRoleRows } from '../common/organization-scope.helper';
import { assertCustodyOperator } from '../common/session-custody/session-custody-operator.helper';
import { SESSION_CUSTODY_CAPABILITIES } from '../common/capabilities/session-custody.capabilities';
import { JOBS_CAPABILITIES } from '../common/capabilities/workflow-files-offline-jobs.capabilities';
import * as countryCapabilities from '../common/capabilities/country-profiles.capabilities';
import { assertPlatformAdminCaller } from '../finance/credit-note-apply.helper';
import { PlatformHodAuditService } from '../platform/platform-hod-audit.service';
import { resolvePrincipalApprovalScope } from '../principal/principal-approval-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { holdsGlobalJobsCapability } from '../queues/job-read-capability.helper';
import { assertMfaSelfOrAdmin } from '../security/security-mfa-self-scope';
import { SecurityService } from '../security/security.service';
import { isCatalogueOperator } from '../settings/country-profiles.helper';
import { AuthController } from './auth.controller';
import { readCurrentUserAuthority } from './current-user-authority.helper';
import { resolveImpersonationAuthority } from './impersonation-authority.helper';
import { resolveEffectiveImpersonation } from './impersonation-context.helper';
import {
  CALLER,
  REFUSED_CALLERS,
  SCHOOL_TENANT,
  platformAuthorityWorld,
  type CallerName,
} from './platform-operator-authority.world.spec-helper';
import { RolesPermissionsController } from './roles-permissions.controller';

type World = ReturnType<typeof platformAuthorityWorld>;
const EVERY = [...REFUSED_CALLERS, 'live'] as const;

/** 'yes' when the reader honoured the platform label, 'no' when it did not. */
async function honoured(run: () => Promise<boolean>): Promise<string> {
  try {
    return (await run()) ? 'yes' : 'no';
  } catch (error) {
    const status = (error as { getStatus?: () => number }).getStatus?.();
    if (status === undefined && !(error as { code?: string }).code)
      throw error;
    return 'no';
  }
}

async function acrossCallers(
  run: (world: World, caller: CallerName) => Promise<boolean>,
) {
  const answers: Record<string, string> = {};
  for (const caller of EVERY)
    answers[caller] = await honoured(() =>
      run(platformAuthorityWorld(), caller),
    );
  return answers;
}

const ONLY_LIVE = {
  noGrant: 'no',
  revoked: 'no',
  expired: 'no',
  tenantRow: 'no',
  live: 'yes',
};
const NOBODY = { ...ONLY_LIVE, live: 'no' };

describe('INV-AUTHZ-350 direct readers of role rows', () => {
  it('role-mutation ceilings never see a tenant-scoped platform label', async () => {
    const world = platformAuthorityWorld();
    await expect(
      resolveActorRoleRows(world.prisma, SCHOOL_TENANT, CALLER.tenantRow),
    ).resolves.toEqual([]);
  });

  it('platform billing writes (finance assertPlatformAdminCaller)', async () => {
    await expect(
      acrossCallers(async (world, caller) => {
        await assertPlatformAdminCaller(world.prisma, CALLER[caller]);
        return true;
      }),
    ).resolves.toEqual(ONLY_LIVE);
  });

  it('session custody operator steps', async () => {
    await expect(
      acrossCallers(async (world, caller) => {
        await assertCustodyOperator(
          world.prisma,
          CALLER[caller],
          SESSION_CUSTODY_CAPABILITIES.LEGACY_INVENTORY_RUN,
          'probe',
        );
        return true;
      }),
    ).resolves.toEqual(ONLY_LIVE);
  });

  it('the control-plane job counts capability', async () => {
    await expect(
      acrossCallers((world, caller) =>
        holdsGlobalJobsCapability(
          world.prisma,
          JOBS_CAPABILITIES.SCHEDULE_READ,
          CALLER[caller],
        ),
      ),
    ).resolves.toEqual(ONLY_LIVE);
  });

  it('the country catalogue publisher, once a grant names the platform role', async () => {
    // The approved grant table is empty today, so nobody may publish. This
    // stands in for an approved grant and shows which rows reach the check.
    const check = jest
      .spyOn(countryCapabilities, 'holdsCountryProfileCapability')
      .mockImplementation((query) =>
        query.roleRows.some((row) => row.role === 'platform_admin'),
      );
    try {
      await expect(
        acrossCallers((world, caller) =>
          isCatalogueOperator(world.prisma, CALLER[caller]),
        ),
      ).resolves.toEqual({ ...ONLY_LIVE, tenantRow: 'no' });
    } finally {
      check.mockRestore();
    }
  });

  it('the platform-admin self check', async () => {
    await expect(
      acrossCallers(
        async (world, caller) =>
          (
            await new PlatformHodAuditService(world.prisma).isPlatformAdmin(
              CALLER[caller],
            )
          ).isPlatformAdmin,
      ),
    ).resolves.toEqual(ONLY_LIVE);
  });

  it('the current-authority projection the portal reads', async () => {
    await expect(
      acrossCallers(async (world, caller) => {
        const tenant = caller === 'tenantRow' ? SCHOOL_TENANT : null;
        world.$queryRaw.mockImplementation(() =>
          Promise.resolve([
            {
              role_rows: [
                {
                  role: 'platform_admin',
                  tenant_id: tenant,
                  organization_id: null,
                  department: null,
                  title: null,
                },
              ],
              profile_rows: [],
              family_rows: [],
            },
          ] as never[]),
        );
        const read = await readCurrentUserAuthority(
          world.prisma,
          CALLER[caller],
          tenant,
        );
        return read.roles.includes('platform_admin');
      }),
    ).resolves.toEqual(ONLY_LIVE);
  });

  it('the global impersonation authority', async () => {
    const target = '20000000-0000-4000-8000-000000000001';
    const school = '30000000-0000-4000-8000-000000000001';
    await expect(
      acrossCallers(async (world, caller) => {
        world.profiles.rows.push({
          id: target,
          tenant_id: SCHOOL_TENANT,
          organization_id: school,
          school_id: null,
          status: 'active',
        });
        world.organizations.rows.push({
          id: school,
          tenant_id: SCHOOL_TENANT,
        });
        const rows = [
          [{ role: 'platform_admin', organization_id: null }],
          [],
        ] as never[][];
        world.$queryRaw.mockImplementation(() =>
          Promise.resolve(rows.shift() ?? []),
        );
        await resolveImpersonationAuthority(
          world.prisma,
          CALLER[caller],
          target,
          undefined,
          true,
        );
        return true;
      }),
    ).resolves.toEqual(ONLY_LIVE);
  });

  it('the per-request impersonation recheck', async () => {
    const session = '40000000-0000-4000-8000-000000000001';
    await expect(
      acrossCallers(async (world, caller) => {
        const rows = [
          [
            {
              target_user_id: CALLER.noGrant,
              tenant_id: SCHOOL_TENANT,
              email: null,
              status: 'active',
              target_organization_id: null,
              started_at: new Date(Date.now() - 1000),
              expires_at: new Date(Date.now() + 60_000),
            },
          ],
          [
            {
              role: 'platform_admin',
              tenant_id: caller === 'tenantRow' ? SCHOOL_TENANT : null,
              organization_id: null,
            },
          ],
        ] as never[][];
        world.$queryRaw.mockImplementation(() =>
          Promise.resolve(rows.shift() ?? []),
        );
        const prisma = Object.assign(world.prisma, {
          $executeRaw: () => Promise.resolve(1),
        });
        await resolveEffectiveImpersonation(
          prisma,
          CALLER[caller],
          `impersonation_${session}`,
        );
        return true;
      }),
    ).resolves.toEqual(ONLY_LIVE);
  });

  it('the permission check answered to the caller (auth/permissions/check)', async () => {
    await expect(
      acrossCallers(async (world, caller) => {
        const tenant = caller === 'tenantRow' ? SCHOOL_TENANT : null;
        world.$queryRaw.mockImplementation(() =>
          Promise.resolve([
            {
              role: 'platform_admin',
              tenant_id: tenant,
              organization_id: null,
            },
          ] as never[]),
        );
        const module = await Test.createTestingModule({
          controllers: [AuthController],
          providers: [
            { provide: PrismaService, useValue: world.prisma },
            { provide: SecurityService, useValue: {} },
          ],
        }).compile();
        const answer = await module
          .get(AuthController)
          .checkPermission(
            { user: { sub: CALLER[caller], tenant_id: tenant } } as never,
            { action: 'read', entityType: 'students' } as never,
          );
        return answer.roles.includes('platform_admin');
      }),
    ).resolves.toEqual(ONLY_LIVE);
  });

  it('the advisory permission check never answers from a platform label in a school', async () => {
    await expect(
      acrossCallers(async (world, caller) => {
        const controller = new RolesPermissionsController(world.prisma);
        const answer = await controller.checkPermission(
          {
            user: { sub: CALLER[caller], tenant_id: SCHOOL_TENANT },
          } as never,
          {
            userId: CALLER.tenantRow,
            action: 'read',
            entityType: 'students',
          } as never,
        );
        return answer.allowed;
      }),
    ).resolves.toEqual(NOBODY);
  });

  it('school approval scope never counts a platform label', async () => {
    const world = platformAuthorityWorld();
    await expect(
      resolvePrincipalApprovalScope(world.prisma, CALLER.tenantRow),
    ).resolves.toEqual({
      tenantId: SCHOOL_TENANT,
      organizationIds: [],
      tenantWide: false,
    });
  });

  it('school-wide announcement reach never comes from a platform label', async () => {
    const world = platformAuthorityWorld();
    await expect(
      announcementDepartmentScope(
        world.prisma,
        SCHOOL_TENANT,
        CALLER.tenantRow,
      ),
    ).resolves.not.toEqual({});
  });

  it('MFA recovery for another user is not opened by a platform label in a school', async () => {
    const world = platformAuthorityWorld();
    world.$queryRaw.mockImplementation(() =>
      Promise.resolve([
        {
          user_id: CALLER.tenantRow,
          role: 'platform_admin',
          tenant_id: SCHOOL_TENANT,
          organization_id: null,
        },
        {
          user_id: CALLER.noGrant,
          role: 'teacher',
          tenant_id: SCHOOL_TENANT,
          organization_id: null,
        },
      ] as never[]),
    );
    await expect(
      assertMfaSelfOrAdmin(
        world.prisma,
        { user: { sub: CALLER.tenantRow, tenant_id: SCHOOL_TENANT } } as never,
        CALLER.noGrant,
      ),
    ).rejects.toThrow('Cannot verify MFA for another user');
  });
});
