import { randomUUID } from 'crypto';

/**
 * Independently built isolation fixture (feature 15 FR-004,
 * BP-BLUEPRINT-0074-001; Background of feature-15 acceptance criteria):
 *   tenant A — one standalone school S1;
 *   tenant B — a group root G with two sibling leaf schools S2 and S3 (ADR-006).
 * Every id is freshly random per build: nothing is shared with seed data or
 * with another fixture, so a case cannot pass by matching a constant.
 */
export interface AdverseSchool {
  tenantId: string;
  organizationId: string;
  label: 'S1' | 'S2' | 'S3';
}

export interface AdversePrincipal {
  userId: string;
  role: string;
  tenantId: string | null;
  organizationId: string | null;
}

export interface AdversePersistenceFixture {
  tenantA: { tenantId: string; s1: AdverseSchool };
  tenantB: {
    tenantId: string;
    groupRootId: string;
    s2: AdverseSchool;
    s3: AdverseSchool;
  };
  principals: {
    schoolAdminS1: AdversePrincipal;
    schoolAdminS2: AdversePrincipal;
    teacherS3: AdversePrincipal;
    operator: AdversePrincipal;
  };
  /** Every (own, foreign) pair a scoped read or write must keep apart. */
  isolationPairs: ReadonlyArray<{
    name: string;
    own: AdverseSchool;
    foreign: AdverseSchool;
  }>;
  /** Rows for the tenants / organizations tables of an in-memory store. */
  tenantRows: Array<{ id: string; is_active: boolean | null }>;
  organizationRows: Array<{
    id: string;
    tenant_id: string;
    parent_organization_id: string | null;
    is_active: boolean | null;
  }>;
}

export function buildAdversePersistenceFixture(
  newId: () => string = randomUUID,
): AdversePersistenceFixture {
  const tenantA = newId();
  const tenantB = newId();
  const groupRootId = newId();
  const s1: AdverseSchool = {
    tenantId: tenantA,
    organizationId: newId(),
    label: 'S1',
  };
  const s2: AdverseSchool = {
    tenantId: tenantB,
    organizationId: newId(),
    label: 'S2',
  };
  const s3: AdverseSchool = {
    tenantId: tenantB,
    organizationId: newId(),
    label: 'S3',
  };
  const principal = (
    role: string,
    school: AdverseSchool | null,
  ): AdversePrincipal => ({
    userId: newId(),
    role,
    tenantId: school?.tenantId ?? null,
    organizationId: school?.organizationId ?? null,
  });
  return {
    tenantA: { tenantId: tenantA, s1 },
    tenantB: { tenantId: tenantB, groupRootId, s2, s3 },
    principals: {
      schoolAdminS1: principal('school_admin', s1),
      schoolAdminS2: principal('school_admin', s2),
      teacherS3: principal('teacher', s3),
      operator: principal('platform_admin', null),
    },
    isolationPairs: [
      { name: 'cross-tenant A->B', own: s1, foreign: s2 },
      { name: 'cross-tenant B->A', own: s2, foreign: s1 },
      { name: 'sibling-school S2->S3', own: s2, foreign: s3 },
      { name: 'sibling-school S3->S2', own: s3, foreign: s2 },
    ],
    tenantRows: [
      { id: tenantA, is_active: true },
      { id: tenantB, is_active: true },
    ],
    organizationRows: [
      {
        id: s1.organizationId,
        tenant_id: tenantA,
        parent_organization_id: null,
        is_active: true,
      },
      {
        id: groupRootId,
        tenant_id: tenantB,
        parent_organization_id: null,
        is_active: true,
      },
      {
        id: s2.organizationId,
        tenant_id: tenantB,
        parent_organization_id: groupRootId,
        is_active: true,
      },
      {
        id: s3.organizationId,
        tenant_id: tenantB,
        parent_organization_id: groupRootId,
        is_active: true,
      },
    ],
  };
}
