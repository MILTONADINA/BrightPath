import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS,
  type AlumniOecFlagReader,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import { AlumniOecReleaseGuard } from './alumni-oec-release.guard';
import {
  AlumniInvitationExpiryCronController,
  AlumniInvitationExpiryJob,
  INVITATION_EXPIRY_BATCH,
} from './alumni-invitation-expiry.job';

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const NOW = new Date('2026-11-12T12:00:00Z');
const ON: AlumniOecFlagReader = {
  isEnabled: (flag) => flag === 'alumni.onboarding.enabled',
};

function makeDeps(
  opts: {
    scopes?: unknown[];
    due?: { id: string }[];
    eligibilityState?: string;
  } = {},
) {
  const prisma = {
    alumni: { create: jest.fn(), update: jest.fn(), upsert: jest.fn() },
    students: { update: jest.fn() },
    alumni_invitations: {
      findMany: jest.fn(async (args: { distinct?: unknown }) =>
        args.distinct
          ? (opts.scopes ?? [{ tenant_id: T, organization_id: ORG }])
          : (opts.due ?? [{ id: 'inv-1' }]),
      ),
      findFirst: jest.fn(async ({ where }) => ({
        id: where.id,
        eligibility_id: 'elig-1',
        state: 'ISSUED',
      })),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    alumni_eligibility: {
      findFirst: jest.fn(async () => ({
        id: 'elig-1',
        version: 2,
        state: opts.eligibilityState ?? 'INVITED',
      })),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  return { prisma, audit };
}

const job = (
  deps: ReturnType<typeof makeDeps>,
  flags: AlumniOecFlagReader = ON,
) =>
  new AlumniInvitationExpiryJob(
    deps.prisma as never,
    deps.audit as never,
    flags,
  );

describe('FR-002 US-48.1 invitation expiry settles without a searchable profile', () => {
  it('is disabled (no read, no write) while alumni.onboarding.enabled is off', async () => {
    const deps = makeDeps();
    const result = await job(deps, UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS).run(NOW);
    expect(result).toMatchObject({ disabled: true, expired: 0 });
    expect(deps.prisma.alumni_invitations.findMany).not.toHaveBeenCalled();
  });

  it('the cron route answers RELEASE.OPERATION.DISABLED before the job runs', () => {
    const guard = new AlumniOecReleaseGuard(
      new Reflector(),
      UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS,
    );
    const context = {
      getHandler: () => AlumniInvitationExpiryCronController.prototype.run,
      getClass: () => AlumniInvitationExpiryCronController,
    } as unknown as ExecutionContext;
    try {
      guard.canActivate(context);
      throw new Error('expected a refusal');
    } catch (error) {
      expect(
        (error as { getResponse(): { code: string } }).getResponse().code,
      ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    }
  });

  it('settles a due ISSUED invitation as EXPIRED with tenant AND school predicates', async () => {
    const deps = makeDeps();
    const result = await job(deps).run(NOW);
    expect(result).toMatchObject({
      disabled: false,
      scopes: 1,
      expired: 1,
      failed: 0,
    });
    const dueQuery = deps.prisma.alumni_invitations.findMany.mock
      .calls[1][0] as never as {
      where: Record<string, unknown>;
      take: number;
    };
    expect(dueQuery.where).toEqual({
      tenant_id: T,
      organization_id: ORG,
      state: 'ISSUED',
      expires_at: { lte: NOW },
    });
    expect(dueQuery.take).toBeLessThanOrEqual(100);
    expect(deps.prisma.alumni_eligibility.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: T, organization_id: ORG }),
        data: expect.objectContaining({ state: 'EXPIRED' }),
      }),
    );
    expect(deps.prisma.alumni_invitations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: T,
          organization_id: ORG,
          state: 'ISSUED',
        }),
        data: expect.objectContaining({ state: 'EXPIRED' }),
      }),
    );
    // No searchable profile, no academic record.
    expect(deps.prisma.alumni.create).not.toHaveBeenCalled();
    expect(deps.prisma.alumni.update).not.toHaveBeenCalled();
    expect(deps.prisma.alumni.upsert).not.toHaveBeenCalled();
    expect(deps.prisma.students.update).not.toHaveBeenCalled();
  });

  it('bounds each run to at most INVITATION_EXPIRY_BATCH (100) invitations', async () => {
    const due = Array.from({ length: 100 }, (_, i) => ({ id: `inv-${i}` }));
    const deps = makeDeps({
      scopes: [
        { tenant_id: T, organization_id: ORG },
        {
          tenant_id: T,
          organization_id: '33333333-3333-4333-8333-333333333333',
        },
      ],
      due,
    });
    const result = await job(deps).run(NOW);
    expect(INVITATION_EXPIRY_BATCH).toBe(100);
    expect(result.expired).toBe(100);
    expect(result.scopes).toBe(1);
    const scopeQuery = deps.prisma.alumni_invitations.findMany.mock
      .calls[0][0] as never as { take: number };
    expect(scopeQuery.take).toBe(100);
  });

  it('a withdrawn eligibility keeps its state; only the stale invitation is retired', async () => {
    const deps = makeDeps({ eligibilityState: 'WITHDRAWN' });
    const result = await job(deps).run(NOW);
    expect(result).toMatchObject({ expired: 0, retired: 1, failed: 0 });
    expect(deps.prisma.alumni_eligibility.updateMany).not.toHaveBeenCalled();
    expect(deps.prisma.alumni_invitations.updateMany).toHaveBeenCalledWith({
      where: {
        tenant_id: T,
        organization_id: ORG,
        id: 'inv-1',
        state: 'ISSUED',
        expires_at: { lte: NOW },
      },
      data: { state: 'EXPIRED', updated_at: NOW },
    });
    expect(deps.prisma.alumni.create).not.toHaveBeenCalled();
  });

  it('counts a failure and continues without leaking identifiers', async () => {
    const deps = makeDeps({ due: [{ id: 'inv-1' }, { id: 'inv-2' }] });
    deps.prisma.alumni_invitations.findFirst.mockResolvedValueOnce(
      null as never,
    );
    const result = await job(deps).run(NOW);
    expect(result).toMatchObject({ expired: 1, failed: 1 });
  });

  it('counts a failure when the stale invitation was already settled by a concurrent run', async () => {
    const deps = makeDeps({ eligibilityState: 'WITHDRAWN' });
    deps.prisma.alumni_invitations.updateMany.mockResolvedValue({
      count: 0,
    } as never);
    const result = await job(deps).run(NOW);
    expect(result).toMatchObject({ expired: 0, retired: 0, failed: 1 });
    expect(deps.audit.logAwait).not.toHaveBeenCalled();
  });

  it('the cron controller reports ok with the job result', async () => {
    const run = jest.fn(async () => ({
      disabled: false,
      scopes: 1,
      expired: 2,
      retired: 0,
      failed: 0,
    }));
    const controller = new AlumniInvitationExpiryCronController({
      run,
    } as never);
    expect(await controller.run()).toEqual({
      ok: true,
      disabled: false,
      scopes: 1,
      expired: 2,
      retired: 0,
      failed: 0,
    });
  });
});
