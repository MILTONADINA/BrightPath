/**
 * Effect-time approval of the LMS approver ports over the real school-named
 * adapter (feature-30 FR-026). The four cases were written for an older copy of
 * the adapter; they now drive the LMS bindings over the adapter that ships.
 */
import { approverOperation } from '../approver-grants/approver-families';
import {
  ADMIN,
  FOREIGN,
  NOW,
  PERSON,
  SCHOOL,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import {
  LmsLifecycleApprovers,
  LmsLifecycleEvidenceAuthority,
} from './lms-lifecycle-approvers';

const PORT_FAMILY = 'lms_guardian_material';
const FAMILY = 'lms.guardian_access';
const request = { user: { tenant_id: TENANT } };

function adapters(w: ReturnType<typeof world>) {
  const named = new NamedApproverService(w.prisma, request);
  return {
    named,
    check: new LmsLifecycleApprovers(named),
    evidence: new LmsLifecycleEvidenceAuthority(named, request),
  };
}

describe('LMS approver effect-time transaction and invitation recovery', () => {
  it('transaction mutation sentinel: never substitutes a positive pool lookup for the effect connection', async () => {
    const pool = world();
    pool.nominated({ operations: [approverOperation(FAMILY)] });
    const effect = world();
    const { check } = adapters(pool);
    await expect(
      check.isNamedApprover(SCHOOL, PORT_FAMILY, PERSON, effect.tx),
    ).rejects.toMatchObject({
      response: {
        code: 'APPROVER_NOT_NAMED_YET',
        recovery: { action: 'INVITE_AND_NAME_APPROVER', family: FAMILY },
      },
    });
    expect(pool.db.organizations.findFirst).not.toHaveBeenCalled();
    expect(pool.db.access_grants.findMany).not.toHaveBeenCalled();
    // The school lock, then the person's duty lock (FR-026, FR-037).
    expect(effect.db.$executeRaw).toHaveBeenCalledTimes(2);
    expect(effect.db.$executeRaw).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ values: [`access-duty:${TENANT}:${PERSON}`] }),
    );
    expect(effect.db.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      effect.db.organizations.findFirst.mock.invocationCallOrder[0],
    );
    expect(effect.db.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      effect.db.$queryRaw.mock.invocationCallOrder[0],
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
    expect(effect.db.$executeRaw).toHaveBeenNthCalledWith(
      1,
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
    await expect(
      adapters(w).check.isNamedApprover(SCHOOL, PORT_FAMILY, PERSON, w.tx),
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
    const { named, check } = adapters(w);
    await expect(
      check.isNamedApprover(SCHOOL, PORT_FAMILY, ADMIN),
    ).rejects.toMatchObject({
      response: {
        code: 'APPROVER_NOT_NAMED_YET',
        message: 'No approver named yet',
        recovery: { action: 'INVITE_AND_NAME_APPROVER', family: FAMILY },
      },
    });
    w.nominated({ operations: [approverOperation(FAMILY)] });
    await expect(
      check.isNamedApprover(SCHOOL, PORT_FAMILY, ADMIN),
    ).rejects.toMatchObject({
      response: {
        code: 'APPROVER_NOT_NAMED',
        message: 'Named approver required',
        recovery: { action: 'CONTACT_NAMED_APPROVER', family: FAMILY },
      },
    });
    await expect(
      named.requireNamedApprover(SCHOOL, FAMILY, PERSON),
    ).resolves.toBeUndefined();
    await expect(
      check.isNamedApprover(SCHOOL, PORT_FAMILY, PERSON),
    ).resolves.toBe(true);
  });

  it('refuses a claimed tenant before locking or reading it', async () => {
    const w = world();
    await expect(
      adapters(w).evidence.isNamedApprover(
        SCHOOL,
        'discussion',
        PERSON,
        FOREIGN,
        w.tx,
      ),
    ).rejects.toMatchObject({
      response: { code: 'APPROVER_NOT_NAMED' },
    });
    expect(w.db.$executeRaw).not.toHaveBeenCalled();
    expect(w.db.organizations.findFirst).not.toHaveBeenCalled();
  });
});
