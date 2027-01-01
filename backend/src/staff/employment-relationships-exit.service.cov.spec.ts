import { Prisma } from '@prisma/client';
import { EmploymentRelationshipsExitService } from './employment-relationships-exit.service';
// The live grant and own-record reads are proved at the routes
// (employment-ruled-acts.spec.ts); this file is about the exit's own rules.
jest.mock('./employment-write-fence.helper', () => ({
  ...jest.requireActual('./employment-write-fence.helper'),
  fenceEmploymentWrite: jest.fn().mockResolvedValue(undefined),
  isOwnStaffRecord: jest.fn().mockResolvedValue(false),
  ownCaseRefused: jest.fn(),
}));

const TENANT = 'tenant-1';
const ORG = 'org-1';
const NOW = new Date('2026-11-12T10:00:00.000Z');
const FUTURE = new Date('2026-12-01T00:00:00.000Z');
const SCOPE = { tenantWide: true, organizationIds: [] } as never;
const employment = {
  id: 'emp-1',
  organization_id: ORG,
  status: 'active',
  staff_id: 'staff-1',
};

function build() {
  const tx: any = {
    hr_exit_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'exit-1', ...data }),
        ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    hr_employment_versions: { findFirst: jest.fn().mockResolvedValue(null) },
    hr_employments: { findFirst: jest.fn().mockResolvedValue(employment) },
    staff: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'staff-1', organization_id: ORG }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return {
    service: new EmploymentRelationshipsExitService(prisma),
    tx,
    prisma,
  };
}

const sched = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'idem-test-1',
    effective_at: FUTURE.toISOString(),
    reason: 'Resigned',
    ...over,
  }) as never;

describe('EmploymentRelationshipsExitService coverage', () => {
  describe('schedule', () => {
    it('creates a scheduled exit and audits it', async () => {
      const { service, tx } = build();
      const out: any = await service.schedule(
        TENANT,
        SCOPE,
        'emp-1',
        sched(),
        'actor-1',
        NOW,
      );
      expect(out).toMatchObject({
        state: 'scheduled',
        employment_id: 'emp-1',
        actor_id: 'actor-1',
      });
      expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
        action: 'employment.exit.schedule',
        changes: {
          effective_at: FUTURE.toISOString(),
          transition_ref: 'exit-1',
          scope: 'tenant',
        },
      });
      expect(
        JSON.stringify(tx.audit_logs.create.mock.calls[0][0].data.changes),
      ).not.toContain('Resigned');
    });

    it('replays the stored transition for the same intent, employment and instant', async () => {
      const { service, tx } = build();
      const stored = {
        id: 'exit-1',
        employment_id: 'emp-1',
        effective_at: FUTURE,
      };
      tx.hr_exit_transitions.findFirst.mockResolvedValue(stored);
      await expect(
        service.schedule(TENANT, SCOPE, 'emp-1', sched(), 'actor-1', NOW),
      ).resolves.toBe(stored);
      expect(tx.hr_exit_transitions.create).not.toHaveBeenCalled();
    });

    it('refuses an intent reused for a different employment or instant', async () => {
      const { service, tx } = build();
      tx.hr_exit_transitions.findFirst.mockResolvedValue({
        id: 'exit-1',
        employment_id: 'emp-other',
        effective_at: FUTURE,
      });
      await expect(
        service.schedule(TENANT, SCOPE, 'emp-1', sched(), 'actor-1', NOW),
      ).rejects.toMatchObject({
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      });
    });

    it('refuses an employment that is not active', async () => {
      const { service, tx } = build();
      tx.hr_employments.findFirst.mockResolvedValue({
        ...employment,
        status: 'ended',
      });
      await expect(
        service.schedule(TENANT, SCOPE, 'emp-1', sched(), 'actor-1', NOW),
      ).rejects.toThrow(
        'An exit is already scheduled or the employment is not active',
      );
    });

    it('refuses an unparseable or past exit instant', async () => {
      const { service } = build();
      await expect(
        service.schedule(
          TENANT,
          SCOPE,
          'emp-1',
          sched({ effective_at: 'not-a-date' }),
          'actor-1',
          NOW,
        ),
      ).rejects.toThrow('The exit instant must be now or in the future');
      await expect(
        service.schedule(
          TENANT,
          SCOPE,
          'emp-1',
          sched({ effective_at: '2026-11-01T00:00:00.000Z' }),
          'actor-1',
          NOW,
        ),
      ).rejects.toThrow('The exit instant must be now or in the future');
    });

    it('refuses when another exit is already scheduled for the employment', async () => {
      const { service, tx } = build();
      tx.hr_exit_transitions.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'exit-0' });
      await expect(
        service.schedule(TENANT, SCOPE, 'emp-1', sched(), 'actor-1', NOW),
      ).rejects.toThrow(
        'An exit is already scheduled or the employment is not active',
      );
      expect(tx.hr_exit_transitions.create).not.toHaveBeenCalled();
    });

    it('maps a serialization conflict to a version conflict and rethrows other errors', async () => {
      const { service, prisma } = build();
      prisma.$transaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('x', {
          code: 'P2034',
          clientVersion: 'test',
        }),
      );
      await expect(
        service.schedule(TENANT, SCOPE, 'emp-1', sched(), 'actor-1', NOW),
      ).rejects.toThrow(
        'The record changed while you were editing; reload and try again',
      );
      const boom = new Error('boom');
      prisma.$transaction.mockRejectedValueOnce(boom);
      await expect(
        service.schedule(TENANT, SCOPE, 'emp-1', sched(), 'actor-1', NOW),
      ).rejects.toBe(boom);
    });
  });

  describe('cancel', () => {
    const dto = { intent_id: 'idem-test-2', reason: 'Withdrawn' } as never;
    const scheduled = {
      id: 'exit-1',
      employment_id: 'emp-1',
      state: 'scheduled',
      effective_at: FUTURE,
    };

    it('cancels a scheduled exit before its instant and audits it', async () => {
      const { service, tx } = build();
      tx.hr_exit_transitions.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(scheduled);
      const out: any = await service.cancel(
        TENANT,
        SCOPE,
        'emp-1',
        dto,
        'actor-1',
        NOW,
      );
      expect(out).toMatchObject({
        state: 'cancelled',
        cancelled_by: 'actor-1',
        cancelled_at: NOW,
      });
      expect(
        tx.hr_exit_transitions.updateMany.mock.calls[0][0].data,
      ).toMatchObject({
        state: 'cancelled',
        cancel_intent_id: 'idem-test-2',
        cancel_reason: 'Withdrawn',
      });
      expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
        'employment.exit.cancel',
      );
    });

    it('replays a prior cancellation of the same employment and refuses another', async () => {
      const { service, tx } = build();
      const replay = {
        id: 'exit-1',
        employment_id: 'emp-1',
        state: 'cancelled',
        cancelled_by: 'actor-1',
        cancel_reason: dto.reason,
      };
      tx.hr_exit_transitions.findFirst.mockResolvedValue(replay);
      await expect(
        service.cancel(TENANT, SCOPE, 'emp-1', dto, 'actor-1', NOW),
      ).resolves.toEqual({ ...replay, acted_by: 'actor-1' });
      await expect(
        service.cancel(TENANT, SCOPE, 'emp-other', dto, 'actor-1', NOW),
      ).rejects.toMatchObject({
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      });
    });

    it('refuses when nothing is scheduled or the instant has already passed', async () => {
      const { service, tx } = build();
      tx.hr_exit_transitions.findFirst.mockResolvedValue(null);
      await expect(
        service.cancel(TENANT, SCOPE, 'emp-1', dto, 'actor-1', NOW),
      ).rejects.toThrow(
        'There is no scheduled exit that can still be cancelled',
      );
      tx.hr_exit_transitions.findFirst
        .mockReset()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          ...scheduled,
          effective_at: new Date('2026-11-01T00:00:00.000Z'),
        });
      await expect(
        service.cancel(TENANT, SCOPE, 'emp-1', dto, 'actor-1', NOW),
      ).rejects.toThrow(
        'There is no scheduled exit that can still be cancelled',
      );
      expect(tx.hr_exit_transitions.updateMany).not.toHaveBeenCalled();
    });

    it('refuses when the exit changed between the read and the update', async () => {
      const { service, tx } = build();
      tx.hr_exit_transitions.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(scheduled);
      tx.hr_exit_transitions.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.cancel(TENANT, SCOPE, 'emp-1', dto, 'actor-1', NOW),
      ).rejects.toThrow('The exit changed; reload and try again');
      expect(tx.audit_logs.create).not.toHaveBeenCalled();
    });
  });
});
