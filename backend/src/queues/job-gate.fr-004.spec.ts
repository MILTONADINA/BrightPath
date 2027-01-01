import {
  gatherGateFacts,
  isProfileAdmitted,
  isProviderAdmitted,
  recheckGateOrBlock,
} from './job-gate.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { LeasedJob } from './job-lease.helper';

const job: LeasedJob = {
  id: 'j1',
  queue: 'email',
  name: 'send-email',
  payload: {},
  attempts: 0,
  max_attempts: 3,
  tenant_id: 't1',
  organization_id: 'o1',
  actor_user_id: 'u1',
  effect_id: 'e1',
  schedule_run_id: null,
  lease_token: 'L',
  lease_expires_at: new Date(Date.now() + 60_000),
};

function prismaWith(
  over: {
    org?: unknown;
    role?: unknown;
    sub?: unknown;
    trial?: unknown;
  } = {},
) {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'j1' }]),
    job_queue: { update: jest.fn() },
    job_gate_decisions: { create: jest.fn() },
  };
  return {
    tx,
    prisma: {
      tenants: { findFirst: jest.fn().mockResolvedValue({ id: 't1' }) },
      organizations: {
        findFirst: jest
          .fn()
          .mockResolvedValue('org' in over ? over.org : { id: 'o1' }),
      },
      user_roles: {
        findFirst: jest
          .fn()
          .mockResolvedValue('role' in over ? over.role : { id: 'r1' }),
      },
      tenant_subscription: {
        findUnique: jest
          .fn()
          .mockResolvedValue(
            'sub' in over
              ? over.sub
              : { status: 'active', current_period_end: null },
          ),
      },
      tenant_trials: {
        findFirst: jest.fn().mockResolvedValue(over.trial ?? null),
      },
      $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) =>
        fn(tx),
      ),
    } as unknown as PrismaService,
  };
}

describe('FR-004 pre-effect gate recheck', () => {
  it('FR-004 predicates the school on its tenant when rechecking scope', async () => {
    const { prisma } = prismaWith();
    await gatherGateFacts(prisma, job);
    expect(
      (prisma.organizations.findFirst as unknown as jest.Mock).mock.calls[0][0]
        .where,
    ).toEqual({ id: 'o1', tenant_id: 't1' });
  });

  it('FR-004 revoked authority blocks the effect, records the decision and keeps the row', async () => {
    const { prisma, tx } = prismaWith({ role: null });
    const decision = await recheckGateOrBlock(prisma, job);
    expect(decision).toEqual({
      open: false,
      gate: 'authorization',
      reasonClass: 'authority_revoked',
    });
    expect(tx.job_queue.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'blocked',
          last_error: 'JOB.GATE.BLOCKED',
        }),
      }),
    );
    expect(tx.job_gate_decisions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          gate: 'authorization',
          tenant_id: 't1',
        }),
      }),
    );
  });

  it('FR-004 a lapsed entitlement blocks, it does not fail', async () => {
    const { prisma } = prismaWith({
      sub: { status: 'suspended', current_period_end: null },
    });
    await expect(recheckGateOrBlock(prisma, job)).resolves.toMatchObject({
      gate: 'entitlement',
    });
  });

  it.each([
    ['no subscription row', null],
    ['an expired row', { status: 'expired', current_period_end: null }],
    [
      'a trial past its date',
      {
        status: 'trialing',
        current_period_end: null,
        trial_ends_at: new Date(Date.now() - 1000),
      },
    ],
  ])('J135 %s runs a job only inside a running trial', async (_name, sub) => {
    await expect(
      recheckGateOrBlock(prismaWith({ sub }).prisma, job),
    ).resolves.toMatchObject({ open: false, gate: 'entitlement' });
    await expect(
      recheckGateOrBlock(prismaWith({ sub, trial: { id: 'tr1' } }).prisma, job),
    ).resolves.toEqual({ open: true });
  });

  it('FR-004 an open gate lets the effect run', async () => {
    const { prisma, tx } = prismaWith();
    await expect(recheckGateOrBlock(prisma, job)).resolves.toEqual({
      open: true,
    });
    expect(tx.job_queue.update).not.toHaveBeenCalled();
  });

  it('FR-004 a restricted runtime admits only the profile list-A operations and provider', () => {
    const prod = { NODE_ENV: 'production' };
    expect(isProfileAdmitted('email', prod)).toBe(true);
    expect(isProfileAdmitted('sms', prod)).toBe(false);
    expect(isProfileAdmitted('not-catalogued', {})).toBe(false);
    expect(isProviderAdmitted('sms', prod)).toBe(false);
    expect(isProviderAdmitted('email', prod)).toBe(true);
  });
});
