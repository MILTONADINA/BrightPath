import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';

/** Legitimate authority rows for existing service doubles; no fence is mocked. */
export function financeFenceFixture(p: FinanceAdjustmentsPrincipal) {
  const rows = [
    { subject_kind: 'tenant', subject_id: p.tenantId, generation: 1n },
    { subject_kind: 'principal', subject_id: p.actorId, generation: 1n },
  ];
  return {
    $executeRaw: jest.fn().mockResolvedValue(0),
    $queryRaw: jest.fn((q: unknown) => {
      if (
        typeof q !== 'object' ||
        q === null ||
        !('sql' in q) ||
        typeof q.sql !== 'string'
      )
        return [];
      if (q.sql.includes('FROM public.tenants'))
        return [{ status: 'active', is_active: true }];
      if (q.sql.includes('SELECT subject_kind')) return rows;
      if (q.sql.includes('FROM public.access_grants'))
        return [{ id: 'current-grant' }];
      if (q.sql.includes('FROM public.organizations'))
        return [{ id: p.organizationId }];
      return [];
    }),
    tenant_restrictions: { findMany: jest.fn().mockResolvedValue([]) },
    entitlement_suspensions: { findMany: jest.fn().mockResolvedValue([]) },
    tenant_cancellations: { findFirst: jest.fn().mockResolvedValue(null) },
    access_grants: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'current-grant',
          organization_id: p.organizationId,
          role: 'finance_preparer',
        },
      ]),
    },
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    organizations: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: p.organizationId,
          type: 'school',
          is_active: true,
          archived_at: null,
        },
      ]),
    },
  };
}

export function financeAdmissionSnapshot(p: {
  tenantId: string;
  actorId: string;
}) {
  return {
    tenantId: p.tenantId,
    principalId: p.actorId,
    tenantGeneration: 1n,
    principalGeneration: 1n,
  };
}
