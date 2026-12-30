import { ErrorCode } from '../../common/errors/error-codes';
import { roleGrantInvitationPorts } from './role-grant-invitation.ports';
import { issueRoleGrant } from './role-grant-issue.helper';
import {
  ADMIN,
  actor,
  asRoot,
  grantStoreFake,
  issueBody,
  NOW,
  SCHOOL_A,
  SCHOOL_A2,
  seedGrant,
  STAFF,
  TENANT_A,
  TENANT_B,
} from './role-grants.spec-helper';

/** Feature 82 FR-019 on the role path: a published rule refuses a role grant. */

// teacher and finance_approver are a pair the constant role list allows.
const TEACHING = 'BP-GRADE-DRAFT-001';
const APPROVING = 'BP-FIN-CORRECTION-001:APPROVE';
const PAIR = { operation_a: TEACHING, operation_b: APPROVING };

/** STAFF already holds the approving duty at `school` of `tenant`. */
function seeded(held: Record<string, unknown> = {}) {
  const db = grantStoreFake();
  seedGrant(db, {});
  const row = seedGrant(db, {
    principal_id: STAFF,
    role: 'finance_approver',
    operations: [APPROVING],
    ...held,
  });
  return { db, row };
}

type Seeded = ReturnType<typeof seeded>['db'];

const written = (db: Seeded) => [
  db.access_grants.rows.length,
  db.access_grant_events.rows.length,
  db.audit_logs.rows.length,
];

const issue = (db: Seeded) =>
  issueRoleGrant(asRoot(db), actor(ADMIN), issueBody(), NOW);

const accept = (db: Seeded) =>
  asRoot(db).$transaction((tx) =>
    roleGrantInvitationPorts(asRoot(db), () => NOW).grantOnAcceptance!(tx, {
      tenantId: TENANT_A,
      organizationId: SCHOOL_A,
      subjectId: STAFF,
      capabilityCeilingRef: 'ceiling:teacher',
      inviterId: ADMIN,
      invitationId: '3a000000-0000-4000-8000-00000000003a',
    }),
  );

const CONFLICT = { code: ErrorCode.ACCESS_GRANT_DUTY_CONFLICT };

describe('wave d: a role grant obeys the published duty rules (FR-019)', () => {
  it('refuses a role that would give one person both duties of a platform rule', async () => {
    const { db } = seeded();
    db.dutyRules.platform = [PAIR];
    const before = written(db);
    await expect(issue(db)).rejects.toMatchObject(CONFLICT);
    expect(written(db)).toEqual(before);
  });

  it('refuses under a rule of the school the role applies at', async () => {
    const { db } = seeded();
    db.dutyRules.schools[SCHOOL_A] = [PAIR];
    await expect(issue(db)).rejects.toMatchObject(CONFLICT);
  });

  it('refuses when the other duty is held tenant-wide', async () => {
    const { db } = seeded({ scope_kind: 'TENANT', organization_id: null });
    db.dutyRules.platform = [PAIR];
    await expect(issue(db)).rejects.toMatchObject(CONFLICT);
  });

  it('refuses under a pair recorded in access_duty_conflicts', async () => {
    const { db } = seeded();
    db.access_duty_conflicts.rows.push({
      ...PAIR,
      tenant_id: TENANT_A,
      organization_id: null,
    });
    await expect(issue(db)).rejects.toMatchObject(CONFLICT);
  });

  it('refuses the same grant on invitation acceptance', async () => {
    const { db } = seeded();
    db.dutyRules.platform = [PAIR];
    const before = written(db);
    await expect(accept(db)).resolves.toBeNull();
    expect(written(db)).toEqual(before);
  });

  it('grants when no rule is published', async () => {
    const { db } = seeded();
    await expect(issue(db)).resolves.toMatchObject({ role: 'teacher' });
  });

  it("is not bound by another school's rule, duty or recorded pair", async () => {
    const { db } = seeded({ organization_id: SCHOOL_A2 });
    db.dutyRules.schools[SCHOOL_A2] = [PAIR];
    db.dutyRules.platform = [PAIR];
    db.access_duty_conflicts.rows.push({
      ...PAIR,
      tenant_id: TENANT_B,
      organization_id: null,
    });
    await expect(issue(db)).resolves.toMatchObject({ role: 'teacher' });
  });

  it('grants again once the earlier role is revoked', async () => {
    const { db, row } = seeded();
    db.dutyRules.platform = [PAIR];
    db.access_grant_revocations.rows.push({
      tenant_id: TENANT_A,
      grant_id: row.id,
      revoked_at: NOW,
    });
    await expect(issue(db)).resolves.toMatchObject({ role: 'teacher' });
  });

  it('refuses the role when a rule version cannot be read', async () => {
    const { db } = seeded();
    db.dutyRules.platform = 'unreadable';
    const before = written(db);
    await expect(issue(db)).rejects.toThrow('duty rule version is unreadable');
    expect(written(db)).toEqual(before);
  });
});
