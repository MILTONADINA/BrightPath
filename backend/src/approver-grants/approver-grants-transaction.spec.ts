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
      named.requireNamedApprover(SCHOOL, FAMILY, PERSON, effect.tx),
    ).rejects.toMatchObject({
      response: {
        code: 'APPROVER_NOT_NAMED_YET',
        message:
          'No approver named yet. Invite a person and name them as an approver.',
      },
    });
    expect(pool.db.organizations.findFirst).not.toHaveBeenCalled();
    expect(pool.db.access_grants.findMany).not.toHaveBeenCalled();
    // Two locks: the school, then the person (their duties).
    expect(effect.db.$executeRaw).toHaveBeenCalledTimes(2);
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
      named.requireNamedApprover(SCHOOL, FAMILY, PERSON, w.tx),
    ).rejects.toMatchObject({
      response: { code: 'APPROVER_NOT_NAMED_YET' },
    });
    expect(w.db.access_grant_revocations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          grant_id: { in: [grant.id] },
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
      named.requireNamedApprover(SCHOOL, FAMILY, ADMIN),
    ).rejects.toMatchObject({
      response: {
        code: 'APPROVER_NOT_NAMED_YET',
        message:
          'No approver named yet. Invite a person and name them as an approver.',
      },
    });
    w.nominated({ operations: [approverOperation(FAMILY)] });
    await expect(
      named.requireNamedApprover(SCHOOL, FAMILY, ADMIN),
    ).rejects.toMatchObject({
      response: {
        code: 'APPROVER_NOT_NAMED',
        message: 'Named approver required',
      },
    });
    await expect(
      named.requireNamedApprover(SCHOOL, FAMILY, PERSON),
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
