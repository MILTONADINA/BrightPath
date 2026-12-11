/**
 * Branch coverage for finance-effect-fence-helper.ts refusal lines: the
 * snapshot-less principal, the suspended/restricted tenant, the lifecycle
 * boundary denial, the generation fence (missing row, stale snapshot, own
 * inserted baseline read as observed zero) and the grant fence (empty set,
 * overflow, non-leaf school, foreign-school capability grant).
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { asTx } from '../common/testing/prisma-double.spec-helper';
import type { AuthorityGenerationRow } from '../tenancy-lifecycle/authority-generation.helper';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import { fenceFinanceEffect } from './finance-effect-fence-helper';

const TENANT = 'ten-1';
const ORG = 'org-1';
const ACTOR = 'recorder';

const SNAPSHOT = {
  tenantId: TENANT,
  principalId: ACTOR,
  tenantGeneration: 1n,
  principalGeneration: 1n,
};

const NO_SNAPSHOT: FinanceAdjustmentsPrincipal = {
  tenantId: TENANT,
  organizationId: ORG,
  actorId: ACTOR,
  operationId: 'finance.settlement.record_manual',
};

const PRINCIPAL: FinanceAdjustmentsPrincipal = {
  ...NO_SNAPSHOT,
  authoritySnapshot: SNAPSHOT,
};

const GENERATIONS: AuthorityGenerationRow[] = [
  { subject_kind: 'tenant', subject_id: TENANT, generation: 1n },
  { subject_kind: 'principal', subject_id: ACTOR, generation: 1n },
];

interface FenceTxOptions {
  tenant?: Array<{ status: string | null; is_active: boolean | null }>;
  inserts?: AuthorityGenerationRow[][];
  locked?: AuthorityGenerationRow[];
  grants?: Array<{ id: string }>;
  school?: Array<{ id: string }>;
  capabilityGrants?: Array<{
    id: string;
    organization_id: string;
    role: string;
  }>;
  leafSchools?: Array<{
    id: string;
    type: string;
    is_active: boolean;
    archived_at: Date | null;
  }>;
  restrictions?: Array<{
    id: string;
    state: string;
    effective_at: Date;
    lift_effective_at: Date | null;
  }>;
}

function fenceTx(options: FenceTxOptions = {}) {
  const tenantRows = options.tenant ?? [{ status: 'active', is_active: true }];
  const insertQueue = [...(options.inserts ?? [[], []])];
  const lockedRows = options.locked ?? GENERATIONS;
  const grantRows = options.grants ?? [{ id: 'grant-1' }];
  const schoolRows = options.school ?? [{ id: ORG }];
  const capabilityGrants = options.capabilityGrants ?? [
    { id: 'grant-1', organization_id: ORG, role: 'finance_preparer' },
  ];
  const leafSchools = options.leafSchools ?? [
    { id: ORG, type: 'school', is_active: true, archived_at: null },
  ];
  const restrictions = options.restrictions ?? [];
  const $queryRaw = jest.fn((query: { sql: string }) => {
    if (query.sql.includes('FROM public.tenants'))
      return Promise.resolve(tenantRows);
    if (query.sql.includes('INSERT INTO public.authority_generations'))
      return Promise.resolve(insertQueue.shift() ?? []);
    if (query.sql.includes('SELECT subject_kind'))
      return Promise.resolve(lockedRows);
    if (query.sql.includes('FROM public.access_grants'))
      return Promise.resolve(grantRows);
    if (query.sql.includes('FROM public.organizations'))
      return Promise.resolve(schoolRows);
    return Promise.resolve([]);
  });
  return {
    $queryRaw,
    $executeRaw: jest.fn().mockResolvedValue(0),
    tenant_restrictions: {
      findMany: jest.fn().mockResolvedValue(restrictions),
    },
    entitlement_suspensions: { findMany: jest.fn().mockResolvedValue([]) },
    tenant_cancellations: { findFirst: jest.fn().mockResolvedValue(null) },
    access_grants: { findMany: jest.fn().mockResolvedValue(capabilityGrants) },
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    organizations: { findMany: jest.fn().mockResolvedValue(leafSchools) },
  };
}

const refusal = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return error as DomainException;
  }
  return null;
};

describe('fenceFinanceEffect refusal and edge branches', () => {
  it('refuses a principal without an authority snapshot before any lock', async () => {
    const tx = fenceTx();
    const error = await refusal(fenceFinanceEffect(asTx(tx), NO_SNAPSHOT));
    expect(error?.code).toBe(ErrorCode.AUTHORITY_GENERATION_STALE);
    expect(error?.getStatus()).toBe(403);
    expect(error?.getResponse()).toMatchObject({
      message: 'Authority for this money operation is no longer current',
    });
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });

  it('refuses a suspended tenant before the generation locks', async () => {
    const tx = fenceTx({ tenant: [{ status: 'suspended', is_active: false }] });
    const error = await refusal(fenceFinanceEffect(asTx(tx), PRINCIPAL));
    expect(error?.code).toBe(ErrorCode.TENANT_SUSPENDED);
    expect(error?.getStatus()).toBe(403);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });

  it('refuses a restricted tenant before the generation locks', async () => {
    const tx = fenceTx({ tenant: [{ status: 'restricted', is_active: true }] });
    const error = await refusal(fenceFinanceEffect(asTx(tx), PRINCIPAL));
    expect(error?.code).toBe(ErrorCode.TENANT_RESTRICTED);
    expect(error?.getStatus()).toBe(403);
  });

  it('refuses an in-force tenant restriction at the lifecycle boundary', async () => {
    const tx = fenceTx({
      restrictions: [
        {
          id: 'res-1',
          state: 'in_force',
          effective_at: new Date('2026-01-01T00:00:00.000Z'),
          lift_effective_at: null,
        },
      ],
    });
    const error = await refusal(fenceFinanceEffect(asTx(tx), PRINCIPAL));
    expect(error?.code).toBe(ErrorCode.TENANT_RESTRICTED);
    expect(error?.getStatus()).toBe(403);
    expect(tx.tenant_restrictions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, state: { in: ['in_force', 'lifted'] } },
      }),
    );
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('refuses when a generation row is missing at the share lock', async () => {
    const tx = fenceTx({ inserts: [[], []], locked: [GENERATIONS[0]] });
    const error = await refusal(fenceFinanceEffect(asTx(tx), PRINCIPAL));
    expect(error?.code).toBe(ErrorCode.AUTHORITY_GENERATION_STALE);
    expect(tx.$executeRaw).not.toHaveBeenCalled();
    expect(tx.$queryRaw).toHaveBeenCalledTimes(4);
  });

  it('refuses a snapshot whose generation no longer matches', async () => {
    const tx = fenceTx({
      inserts: [[], []],
      locked: [
        { subject_kind: 'tenant', subject_id: TENANT, generation: 2n },
        { subject_kind: 'principal', subject_id: ACTOR, generation: 2n },
      ],
    });
    const error = await refusal(fenceFinanceEffect(asTx(tx), PRINCIPAL));
    expect(error?.code).toBe(ErrorCode.AUTHORITY_GENERATION_STALE);
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });

  it('reads its own inserted baseline as observed zero and fences the school grant', async () => {
    const tx = fenceTx({
      inserts: [
        [],
        [{ subject_kind: 'principal', subject_id: ACTOR, generation: 1n }],
      ],
      locked: GENERATIONS,
    });
    const baselinePrincipal: FinanceAdjustmentsPrincipal = {
      ...NO_SNAPSHOT,
      authoritySnapshot: {
        tenantId: TENANT,
        principalId: ACTOR,
        tenantGeneration: 1n,
        principalGeneration: 0n,
      },
    };
    await expect(
      fenceFinanceEffect(asTx(tx), baselinePrincipal),
    ).resolves.toBeUndefined();
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    expect(tx.$executeRaw.mock.calls[0][0].values).toContain(
      `access-role-grants:${TENANT}:${ORG}`,
    );
    expect(tx.$queryRaw).toHaveBeenCalledTimes(6);
    expect(tx.organizations.findMany).toHaveBeenCalledTimes(1);
  });

  it('refuses when the principal holds no current school grant', async () => {
    const tx = fenceTx({ grants: [] });
    const error = await refusal(fenceFinanceEffect(asTx(tx), PRINCIPAL));
    expect(error?.code).toBe(ErrorCode.FINANCE_CAPABILITY_DENIED);
    expect(error?.getStatus()).toBe(403);
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(5);
    expect(tx.organizations.findMany).not.toHaveBeenCalled();
  });

  it('refuses an overflowed grant set beyond the row cap', async () => {
    const tx = fenceTx({
      grants: Array.from({ length: 201 }, (_unused, index) => ({
        id: `grant-${index}`,
      })),
    });
    const error = await refusal(fenceFinanceEffect(asTx(tx), PRINCIPAL));
    expect(error?.code).toBe(ErrorCode.FINANCE_CAPABILITY_DENIED);
  });

  it('refuses when the organization row is not an active leaf school', async () => {
    const tx = fenceTx({ school: [] });
    const error = await refusal(fenceFinanceEffect(asTx(tx), PRINCIPAL));
    expect(error?.code).toBe(ErrorCode.FINANCE_CAPABILITY_DENIED);
    expect(error?.getStatus()).toBe(403);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(6);
  });

  it('refuses when the capability grant names a different school', async () => {
    const tx = fenceTx({
      capabilityGrants: [
        { id: 'grant-1', organization_id: 'org-2', role: 'finance_preparer' },
      ],
      leafSchools: [
        { id: 'org-2', type: 'school', is_active: true, archived_at: null },
      ],
    });
    const error = await refusal(fenceFinanceEffect(asTx(tx), PRINCIPAL));
    expect(error?.code).toBe(ErrorCode.FINANCE_CAPABILITY_DENIED);
    expect(error?.getStatus()).toBe(403);
  });

  it('refuses an operation whose catalogue entry names no list A capability', async () => {
    const tx = fenceTx();
    const error = await refusal(
      fenceFinanceEffect(asTx(tx), {
        ...NO_SNAPSHOT,
        operationId: 'finance.unknown.operation',
        authoritySnapshot: SNAPSHOT,
      }),
    );
    expect(error?.code).toBe(ErrorCode.FINANCE_CAPABILITY_DENIED);
    expect(tx.access_grants.findMany).not.toHaveBeenCalled();
  });
});
