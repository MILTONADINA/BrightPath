import { roleGrantInvitationPorts } from './role-grant-invitation.ports';
import {
  ADMIN,
  ADMIN_2,
  grantStoreFake,
  NOW,
  OUTSIDER,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  seedGrant,
  STAFF,
  TENANT_A,
  TENANT_B,
} from './role-grants.spec-helper';

/** BP-INVITATION-ISSUE-001 / BP-INVITATION-ACCEPT-001 grant template. */
const INVITATION = '3a000000-0000-4000-8000-00000000003a';

function setup() {
  const db = grantStoreFake();
  seedGrant(db, {});
  return { db, ports: roleGrantInvitationPorts(db as never, () => NOW) };
}

const accept = (over: Record<string, string> = {}) => ({
  tenantId: TENANT_A,
  organizationId: SCHOOL_A,
  subjectId: STAFF,
  capabilityCeilingRef: 'ceiling:teacher',
  inviterId: ADMIN,
  invitationId: INVITATION,
  ...over,
});

describe('OWNER-GRANT-001 invitation grant template', () => {
  it('the inviter ceiling follows the grantor rules', async () => {
    const { ports } = setup();
    const base = {
      tenantId: TENANT_A,
      inviterId: ADMIN,
      organizationId: SCHOOL_A,
    };
    expect(
      await ports.withinInviterCeiling({
        ...base,
        capabilityCeilingRef: 'ceiling:teacher',
      }),
    ).toBe(true);
    expect(
      await ports.withinInviterCeiling({
        ...base,
        capabilityCeilingRef: 'ceiling:school_administrator',
      }),
    ).toBe(false);
    expect(
      await ports.withinInviterCeiling({
        ...base,
        capabilityCeilingRef: 'ceiling:librarian',
      }),
    ).toBe(false);
    expect(
      await ports.withinInviterCeiling({
        ...base,
        organizationId: SCHOOL_A2,
        capabilityCeilingRef: 'ceiling:teacher',
      }),
    ).toBe(false);
    expect(
      await ports.withinInviterCeiling({
        ...base,
        inviterId: ADMIN_2,
        capabilityCeilingRef: 'ceiling:teacher',
      }),
    ).toBe(false);
  });

  it('acceptance writes exactly the invited role grant through the grant store', async () => {
    const { db, ports } = setup();
    const id = await ports.grantOnAcceptance(db as never, accept());
    const row = db.access_grants.rows.find((r) => r.id === id);
    expect(row).toMatchObject({
      role: 'teacher',
      principal_id: STAFF,
      granted_by: ADMIN,
      tenant_id: TENANT_A,
      organization_id: SCHOOL_A,
      intent_id: INVITATION,
    });
    expect(db.audit_logs.rows.at(-1)).toMatchObject({
      action: 'access.role_grant.issued_on_invitation',
    });
  });

  it.each([
    ['an unknown role', accept({ capabilityCeilingRef: 'ceiling:librarian' })],
    [
      'a school administrator from a school administrator',
      accept({ capabilityCeilingRef: 'ceiling:school_administrator' }),
    ],
    ['an inviter who lost authority', accept({ inviterId: ADMIN_2 })],
    [
      'the inviter accepting their own invitation',
      accept({ subjectId: ADMIN }),
    ],
  ])(
    'acceptance of %s writes no grant (the caller rolls back)',
    async (_label, args) => {
      const { db, ports } = setup();
      const before = db.access_grants.rows.length;
      expect(await ports.grantOnAcceptance(db as never, args)).toBeNull();
      expect(db.access_grants.rows.length).toBe(before);
    },
  );

  it('G6.3: a grantee of another tenant, or a school outside the invitation tenant, is never granted (the caller rolls back)', async () => {
    const { db, ports } = setup();
    const before = db.access_grants.rows.length;
    expect(
      await ports.grantOnAcceptance(
        db as never,
        accept({ subjectId: OUTSIDER }),
      ),
    ).toBeNull();
    expect(
      await ports.grantOnAcceptance(
        db as never,
        accept({ tenantId: TENANT_B }),
      ),
    ).toBeNull();
    expect(
      await ports.grantOnAcceptance(
        db as never,
        accept({ organizationId: SCHOOL_B }),
      ),
    ).toBeNull();
    expect(db.access_grants.rows.length).toBe(before);
    expect(db.access_grant_events.rows).toHaveLength(0);
  });

  it('a duty conflict on acceptance writes no grant', async () => {
    const { db, ports } = setup();
    seedGrant(db, {
      principal_id: STAFF,
      role: 'finance_approver',
      granted_by: ADMIN,
    });
    const before = db.access_grants.rows.length;
    expect(
      await ports.grantOnAcceptance(
        db as never,
        accept({ capabilityCeilingRef: 'ceiling:finance_preparer' }),
      ),
    ).toBeNull();
    expect(db.access_grants.rows.length).toBe(before);
  });

  it('delivery stays unconfigured', async () => {
    const { ports } = setup();
    expect(
      await ports.deliver({
        tenantId: TENANT_A,
        invitationId: INVITATION,
        contactEmail: 'x@example.org',
        token: 't',
        expiresAt: NOW,
      }),
    ).toBe('failed');
  });
});
