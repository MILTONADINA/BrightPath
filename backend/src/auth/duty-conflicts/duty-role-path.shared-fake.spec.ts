import {
  A1,
  fakePrisma,
  type Row,
  TENANT_A,
  TENANT_B,
  USER_A1,
} from '../../common/tenancy/g6-3-fake-prisma.spec-helper';
import { roleGrantInvitationPorts } from '../role-grants/role-grant-invitation.ports';
import { pairWithin } from './duty-reads.spec-helper';

/**
 * Feature 82 FR-019 over the shared two-tenant fake: the double answers the
 * duty-rule reads of the role path, and a pair it holds still refuses.
 */
const NOW = new Date('2026-11-28T12:00:00Z');
const TEACHER = 'user-teacher-a';

function tables(pairTenant: string): Record<string, Row[]> {
  return {
    access_grants: [
      {
        id: 'admin-a1',
        tenant_id: TENANT_A,
        organization_id: A1,
        scope_kind: 'SCHOOL',
        principal_id: USER_A1,
        role: 'school_administrator',
        status: 'ACTIVE',
        effective_from: new Date('2026-01-01T00:00:00Z'),
        effective_to: null,
      },
    ],
    access_grant_revocations: [],
    access_grant_events: [],
    audit_logs: [],
    organizations: [
      { id: A1, tenant_id: TENANT_A, type: 'school', is_active: true },
    ],
    profiles: [{ id: TEACHER, tenant_id: TENANT_A }],
    access_duty_conflicts: [
      {
        ...pairWithin('teacher'),
        tenant_id: pairTenant,
        organization_id: null,
      },
    ],
  };
}

async function accept(pairTenant: string) {
  const data = tables(pairTenant);
  const { prisma } = fakePrisma(data);
  const grantId = await roleGrantInvitationPorts(prisma, () => NOW)
    .grantOnAcceptance!(prisma, {
    tenantId: TENANT_A,
    organizationId: A1,
    subjectId: TEACHER,
    capabilityCeilingRef: 'ceiling:teacher',
    inviterId: USER_A1,
    invitationId: 'invitation-1',
  });
  const granted = data.access_grants.filter((g) => g.principal_id === TEACHER);
  return { grantId, granted };
}

describe('feature 82 FR-019: the shared tenancy fake refuses a duty conflict', () => {
  it("refuses under the tenant's recorded pair and writes no grant", async () => {
    await expect(accept(TENANT_A)).resolves.toEqual({
      grantId: null,
      granted: [],
    });
  });

  it("grants when the recorded pair is another tenant's", async () => {
    const { grantId, granted } = await accept(TENANT_B);
    expect(grantId).not.toBeNull();
    expect(granted).toHaveLength(1);
  });
});
