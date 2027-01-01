import { ForbiddenException } from '@nestjs/common';
import { ConductPolicyVersionService } from './conduct-policy-version.service';
import type { CreateConductPolicyVersionDto } from '../dto/conduct-appeal.dto';

/**
 * AUTHFIELD-CONDUCT-001 (FR-004, ADR-006): a caller-supplied organization_id on
 * a conduct policy version must be a school the caller's discipline-manage
 * role rows cover. Same tenant is not enough: Prisma bypasses RLS, so a
 * school-A principal must not publish the policy school B is judged under.
 */
describe('AUTHFIELD-CONDUCT-001 conduct policy version school scope', () => {
  const TENANT = '10000000-0000-4000-8000-000000000001';
  const ACTOR = '10000000-0000-4000-8000-0000000000a1';
  const SCHOOL_A = '10000000-0000-4000-8000-00000000000a';
  const SCHOOL_B = '10000000-0000-4000-8000-00000000000b';

  function make(
    roleRows: Array<{ role: string; organization_id: string | null }>,
  ) {
    const prisma = {
      organizations: {
        findFirst: jest.fn(async ({ where }: { where: { id: string } }) => ({
          id: where.id,
        })),
      },
      user_roles: { findMany: jest.fn(async () => roleRows) },
      conduct_policy_versions: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(
          async ({ data }: { data: Record<string, unknown> }) => ({
            id: 'policy-1',
            ...data,
          }),
        ),
      },
    };
    return {
      prisma,
      service: new ConductPolicyVersionService(prisma as never),
    };
  }

  const dto = (organization_id: string): CreateConductPolicyVersionDto =>
    ({
      intent_id: '30000000-0000-4000-8000-00000000000c',
      organization_id,
      jurisdiction: 'KE',
      effective_from: '2026-01-01T00:00:00Z',
      appeal_window_days: 14,
      allowed_outcome_types: ['warning'],
    }) as CreateConductPolicyVersionDto;

  it('AUTHFIELD-CONDUCT-001: a school-A principal cannot publish a policy for school B of the same tenant', async () => {
    const { prisma, service } = make([
      { role: 'principal', organization_id: SCHOOL_A },
    ]);
    await expect(
      service.create(TENANT, ACTOR, dto(SCHOOL_B)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.conduct_policy_versions.create).not.toHaveBeenCalled();
  });

  it('AUTHFIELD-CONDUCT-001: a role that does not manage discipline at school B does not authorize it', async () => {
    const { prisma, service } = make([
      { role: 'principal', organization_id: SCHOOL_A },
      { role: 'teacher', organization_id: SCHOOL_B },
    ]);
    await expect(
      service.create(TENANT, ACTOR, dto(SCHOOL_B)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.conduct_policy_versions.create).not.toHaveBeenCalled();
  });

  it('AUTHFIELD-CONDUCT-001: the covered school is recorded with the server-derived tenant and actor', async () => {
    const { prisma, service } = make([
      { role: 'principal', organization_id: SCHOOL_A },
    ]);
    const view = await service.create(TENANT, ACTOR, dto(SCHOOL_A));
    expect(view.organization_id).toBe(SCHOOL_A);
    expect(prisma.conduct_policy_versions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          created_by: ACTOR,
        }),
      }),
    );
  });
});
