import { NamedApproverService } from './named-approver.service';
import { approverOperation } from './approver-families';
import {
  world,
  TENANT,
  FOREIGN,
  SCHOOL,
  PERSON,
  ADMIN,
  NOW,
} from './approver-grants.spec-helper';

const FAMILY = 'lms.guardian_access';

describe('Named approver effect-time transaction and invitation recovery', () => {
  it('transaction mutation sentinel: never substitutes a positive pool lookup for the effect connection', async () => {
    const pool = world();
    pool.nominated({ operations: [approverOperation(FAMILY)] });
    const effect = world();
    const named = new NamedApproverService(pool.prisma, {
      user: { tenant_id: TENANT },
    });
    await expect(
      named.requireNamedApprover(SCHOOL, FAMILY, PERSON, NOW, effect.tx),
    ).rejects.toMatchObject({
      response: {
        code: 'APPROVER_NOT_NAMED_YET',
        recovery: {
          action: 'INVITE_AND_NAME_APPROVER',
          family: FAMILY,
        },
      },
    });
    expect(pool.db.organizations.findFirst).not.toHaveBeenCalled();
    expect(pool.db.access_grants.findMany).not.toHaveBeenCalled();
    expect(effect.db.$executeRaw).toHaveBeenCalledTimes(1);
    expect(effect.db.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      effect.db.organizations.findFirst.mock.invocationCallOrder[0],
    );
    expect(effect.db.access_grants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          operations: { equals: [approverOperation(FAMILY)] },
        }),
      }),
    );
    expect(effect.db.$executeRaw).toHaveBeenCalledWith(
      expect.objectContaining({
        values: [`access-role-grants:${TENANT}:${SCHOOL}`],
      }),
    );
  });

  it('lock mutation sentinel: rechecks a nomination revoked while the effect waits for the school lock', async () => {
    const w = world();
    const grant = w.nominated({ operations: [approverOperation(FAMILY)] });
    w.db.$executeRaw.mockImplementationOnce(() => {
      w.db.access_grant_revocations.rows.push({
        grant_id: grant.id,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        revoked_at: NOW,
      });
      return Promise.resolve(1);
    });
    const named = new NamedApproverService(w.prisma, {
      user: { tenant_id: TENANT },
    });
    await expect(
      named.requireNamedApprover(SCHOOL, FAMILY, PERSON, NOW, w.tx),
    ).rejects.toMatchObject({
      response: { code: 'APPROVER_NOT_NAMED_YET' },
    });
    expect(w.db.access_grant_revocations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          grant_id: { in: [grant.id] },
          revoked_at: { lte: NOW },
        },
      }),
    );
  });

  it('does not confuse an absent approver with the wrong person, and emits only constant denial data', async () => {
    const w = world();
    const named = new NamedApproverService(w.prisma, {
      user: { tenant_id: TENANT },
    });
    await expect(
      named.requireNamedApprover(SCHOOL, FAMILY, ADMIN, NOW),
    ).rejects.toMatchObject({
      response: {
        code: 'APPROVER_NOT_NAMED_YET',
        message: 'No approver named yet',
        recovery: { action: 'INVITE_AND_NAME_APPROVER', family: FAMILY },
      },
    });
    w.nominated({ operations: [approverOperation(FAMILY)] });
    await expect(
      named.requireNamedApprover(SCHOOL, FAMILY, ADMIN, NOW),
    ).rejects.toMatchObject({
      response: {
        code: 'APPROVER_NOT_NAMED',
        recovery: { action: 'CONTACT_NAMED_APPROVER', family: FAMILY },
      },
    });
    await expect(
      named.requireNamedApprover(SCHOOL, FAMILY, PERSON, NOW),
    ).resolves.toBeUndefined();
  });

  it('refuses a claimed tenant before locking or reading it', async () => {
    const w = world();
    const named = new NamedApproverService(w.prisma, {
      user: { tenant_id: TENANT },
    });
    await expect(
      named.requireNamedApproverInTransaction(
        w.tx,
        FOREIGN,
        SCHOOL,
        FAMILY,
        PERSON,
      ),
    ).rejects.toMatchObject({
      response: { code: 'APPROVER_NOT_NAMED' },
    });
    expect(w.db.$executeRaw).not.toHaveBeenCalled();
    expect(w.db.organizations.findFirst).not.toHaveBeenCalled();
  });
});
