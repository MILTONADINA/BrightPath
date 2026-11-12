import { NotFoundException } from '@nestjs/common';
import { assertOrganizationInTenant } from './organization-tenant-guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  decideAtBoundary,
  evaluateParticipation,
  projectNavigation,
  redactContactRow,
  resolveAudience,
} from './graph-ux-journeys-policy-helper';

describe('assertOrganizationInTenant (R42-02)', () => {
  const findFirst = jest.fn();
  const prisma = {
    organizations: { findFirst },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'owner', organization_id: null }]),
    },
  } as unknown as PrismaService;

  afterEach(() => jest.clearAllMocks());

  it('returns early (no query) when organizationId is undefined', async () => {
    await expect(
      assertOrganizationInTenant(prisma, 'tenant-1', undefined, 'actor-1', [
        'owner',
      ]),
    ).resolves.toBeUndefined();
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('returns early (no query) when organizationId is null', async () => {
    await expect(
      assertOrganizationInTenant(prisma, 'tenant-1', null, 'actor-1', [
        'owner',
      ]),
    ).resolves.toBeUndefined();
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('returns early (no query) when organizationId is empty string', async () => {
    await expect(
      assertOrganizationInTenant(prisma, 'tenant-1', '', 'actor-1', ['owner']),
    ).resolves.toBeUndefined();
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('resolves when the organization belongs to the caller tenant', async () => {
    findFirst.mockResolvedValue({
      id: '11111111-1111-4111-8111-111111111111',
    });

    await expect(
      assertOrganizationInTenant(
        prisma,
        'tenant-1',
        '11111111-1111-4111-8111-111111111111',
        'actor-1',
        ['owner'],
      ),
    ).resolves.toBeUndefined();

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: '11111111-1111-4111-8111-111111111111',
        tenant_id: 'tenant-1',
      },
      select: { id: true },
    });
  });

  it('throws NotFoundException for a foreign-tenant organization', async () => {
    findFirst.mockResolvedValue(null);

    await expect(
      assertOrganizationInTenant(
        prisma,
        'tenant-1',
        '22222222-2222-4222-8222-222222222222',
        'actor-1',
        ['owner'],
      ),
    ).rejects.toThrow(NotFoundException);
  });
});

// ---------------------------------------------------------------------------
// Feature 41 Test Coverage Map anchors (graph-ux-journeys D4).
// ---------------------------------------------------------------------------
describe('graph-ux-journeys D4 behaviour', () => {
  const NOW = Date.UTC(2026, 10, 12, 9, 0, 0);
  const tenantScopedPrisma = () => {
    const findFirst = jest.fn(
      async ({ where }: { where: { id: string; tenant_id: string } }) =>
        where.tenant_id === 'tenant-1' && where.id === 'school-a'
          ? { id: 'school-a' }
          : null,
    );
    const prisma = {
      organizations: { findFirst },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: 'school-a' }]),
      },
    } as unknown as PrismaService;
    return { prisma, findFirst };
  };

  it('BP-COMMUNITY-CAPABILITY-AC-001 Graduation or guardianship enrols nobody in a directory', async () => {
    // A directory of another tenant's school is not addressable at all.
    const { prisma, findFirst } = tenantScopedPrisma();
    await expect(
      assertOrganizationInTenant(prisma, 'tenant-1', 'school-z', 'admin-1', [
        'admin',
      ]),
    ).rejects.toThrow(NotFoundException);
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'school-z', tenant_id: 'tenant-1' },
      select: { id: true },
    });

    const graduate = { personId: 'alum-1', graduated: true };
    const guardian = { personId: 'parent-1', guardianOf: ['student-9'] };
    // Status facts never substitute for a directory consent.
    expect(evaluateParticipation(graduate, 'directory', [], true, NOW)).toEqual(
      {
        allowed: false,
        refusal: 'no_current_consent',
      },
    );
    const consents = [
      {
        personId: 'parent-1',
        purpose: 'recognition' as const,
        lawfulBasis: 'consent',
        grantedAtMs: NOW - 10,
      },
      {
        personId: 'alum-1',
        purpose: 'directory' as const,
        lawfulBasis: 'consent',
        grantedAtMs: NOW - 10,
        withdrawnAtMs: NOW - 1,
      },
    ];
    expect(
      resolveAudience([graduate, guardian], 'directory', consents, true, NOW)
        .personIds,
    ).toEqual([]);
    // Consent alone without resource authority still enrols nobody.
    expect(
      evaluateParticipation(guardian, 'recognition', consents, false, NOW),
    ).toEqual({ allowed: false, refusal: 'no_resource_authority' });
    expect(
      redactContactRow({
        personId: 'alum-1',
        name: 'A',
        phone: '+254700000001',
        whatsapp_number: 'x',
      }),
    ).toEqual({ personId: 'alum-1', name: 'A' });
  });

  it('BP-UX-WORKFLOW-SURFACE-AC-001 Only admitted workflows appear and prototypes stay disabled', async () => {
    const input = {
      releaseState: 'ADMITTED' as const,
      published: [
        { operationId: 'TIMETABLE_VIEW', surfaces: ['native' as const] },
        {
          operationId: 'CLINIC_VISIT',
          surfaces: ['native' as const],
          module: 'health',
        },
        {
          operationId: 'GUARD_ROUND',
          surfaces: ['native' as const],
          module: 'security',
        },
        {
          operationId: 'PAYROLL_RUN',
          surfaces: ['portal' as const],
          module: 'hr',
        },
      ],
      grantedOperations: new Set([
        'TIMETABLE_VIEW',
        'CLINIC_VISIT',
        'GUARD_ROUND',
        'PAYROLL_RUN',
      ]),
      surface: 'native' as const,
    };
    expect(projectNavigation(input)).toEqual(['TIMETABLE_VIEW']);
    // No hidden-but-callable path: every boundary answers the same.
    for (const op of ['CLINIC_VISIT', 'GUARD_ROUND', 'PAYROLL_RUN']) {
      const answers = (['navigation', 'api', 'job', 'deep_link'] as const).map(
        (b) => decideAtBoundary(op, input, b).admitted,
      );
      expect(answers).toEqual([false, false, false, false]);
    }
    // The admitted workflow still binds to the caller's own school only.
    const { prisma } = tenantScopedPrisma();
    await expect(
      assertOrganizationInTenant(prisma, 'tenant-1', 'school-a', 'admin-1', [
        'admin',
      ]),
    ).resolves.toBeUndefined();
  });
});
