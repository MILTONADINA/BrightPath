import { validate } from 'class-validator';
import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { EmploymentTransitionService } from './employment-transition.service';
import { CreateEmploymentTransitionDto } from './dto/employment-transition.dto';
import { ActorOrganizationScope } from '../common/organization-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const POLICY_ID = '55555555-5555-4555-8555-555555555555';
const INTENT = '66666666-6666-4666-8666-666666666666';
const EVIDENCE = 'hr-file-ref-XYZ-42';
const SCOPE: ActorOrganizationScope = { tenantWide: true, organizationIds: [] };

function dto(over: Record<string, unknown> = {}) {
  return Object.assign(new CreateEmploymentTransitionDto(), {
    transition_type: 'resignation',
    intent_id: INTENT,
    effective_date: '2026-12-31',
    jurisdiction: 'KE',
    evidence_ref: EVIDENCE,
    verified_intent: true,
    ...over,
  });
}

function build(opts: { policy?: boolean; replay?: unknown } = {}) {
  const tx = {
    staff: {
      findFirst: jest.fn().mockResolvedValue({
        id: STAFF,
        organization_id: ORG,
        contract_end_date: null,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    employment_transitions: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'fact-1', ...data }),
        ),
    },
    employment_policy_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.policy === false ? null : { id: POLICY_ID, rules: {} },
        ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  const fence = { fromTransition: jest.fn().mockResolvedValue(null) };
  return {
    service: new EmploymentTransitionService(prisma, fence),
    tx,
    prisma,
    fence,
  };
}

describe('feature-16 employment transition service', () => {
  describe('FR-023 audit fact', () => {
    it('appends the transition fact and a value-free audit row in one transaction', async () => {
      const { service, tx, prisma } = build();
      await service.record(STAFF, TENANT, SCOPE, dto(), ACTOR);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(tx.employment_transitions.create).toHaveBeenCalledTimes(1);
      expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
      const audit = tx.audit_logs.create.mock.calls[0][0].data;
      expect(audit.changes).toEqual({
        transition_type: 'resignation',
        effective_date: '2026-12-31',
        policy_version_id: POLICY_ID,
      });
    });

    it('never copies the evidence reference or any evidence text into the audit row', async () => {
      const { service, tx } = build();
      await service.record(STAFF, TENANT, SCOPE, dto(), ACTOR);
      const audit = JSON.stringify(tx.audit_logs.create.mock.calls[0][0]);
      expect(audit).not.toContain(EVIDENCE);
      expect(audit).not.toContain('evidence');
    });
  });

  describe('FR-013 attributable resignation', () => {
    it('writes resignation_date and no compensation or wage field', async () => {
      const { service, tx } = build();
      await service.record(STAFF, TENANT, SCOPE, dto(), ACTOR);
      const data = tx.staff.updateMany.mock.calls[0][0].data;
      expect(Object.keys(data).sort()).toEqual([
        'resignation_date',
        'updated_at',
      ]);
    });

    it('replays the same intent and returns the stored fact without writing again', async () => {
      const stored = {
        staff_id: STAFF,
        transition_type: 'resignation',
        effective_date: new Date('2026-12-31T00:00:00.000Z'),
      };
      const { service, tx, fence } = build({
        replay: { id: 'fact-1', ...stored },
      });
      const result = await service.record(STAFF, TENANT, SCOPE, dto(), ACTOR);
      expect(result).toMatchObject({ id: 'fact-1' });
      expect(tx.employment_transitions.create).not.toHaveBeenCalled();
      // FR-008: a replay re-drives the fence by the same intent, so a fence
      // interrupted after the fact committed resumes on retry.
      expect(fence.fromTransition).toHaveBeenCalledTimes(1);
      expect(fence.fromTransition.mock.calls[0][0]).toMatchObject({
        intentId: INTENT,
      });
    });

    it('refuses reuse of an intent id for a different staff member or exit', async () => {
      const { service } = build({
        replay: {
          id: 'fact-1',
          staff_id: '77777777-7777-4777-8777-777777777777',
          transition_type: 'resignation',
          effective_date: new Date('2026-12-31T00:00:00.000Z'),
        },
      });
      await expect(
        service.record(STAFF, TENANT, SCOPE, dto(), ACTOR),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('FR-008: a recorded exit drives the access fence after the fact commits, with the exact transition inputs', async () => {
      const { service, tx, fence } = build();
      await service.record(STAFF, TENANT, SCOPE, dto(), ACTOR);
      expect(fence.fromTransition).toHaveBeenCalledTimes(1);
      expect(fence.fromTransition).toHaveBeenCalledWith({
        tenantId: TENANT,
        actorUserId: ACTOR,
        staffId: STAFF,
        scope: SCOPE,
        intentId: INTENT,
        transitionType: 'resignation',
        effectiveDate: '2026-12-31',
      });
      expect(tx.audit_logs.create.mock.invocationCallOrder[0]).toBeLessThan(
        fence.fromTransition.mock.invocationCallOrder[0],
      );
    });

    it('FR-008: a fence refusal propagates instead of reporting the exit as done', async () => {
      const { service, fence } = build();
      fence.fromTransition.mockRejectedValueOnce(
        new Error('EXIT_EMPLOYMENT_REQUIRED'),
      );
      await expect(
        service.record(STAFF, TENANT, SCOPE, dto(), ACTOR),
      ).rejects.toThrow('EXIT_EMPLOYMENT_REQUIRED');
    });

    it('refuses a resignation without verified intent, before any write', async () => {
      const { service, tx } = build();
      await expect(
        service.record(
          STAFF,
          TENANT,
          SCOPE,
          dto({ verified_intent: false }),
          ACTOR,
        ),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      expect(tx.employment_transitions.create).not.toHaveBeenCalled();
      expect(tx.audit_logs.create).not.toHaveBeenCalled();
    });

    it('FR-008: a refused exit fences nothing', async () => {
      const { service, fence } = build({ policy: false });
      await expect(
        service.record(STAFF, TENANT, SCOPE, dto(), ACTOR),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      expect(fence.fromTransition).not.toHaveBeenCalled();
    });
  });

  describe('FR-022 policy input', () => {
    it('refuses when no policy version is configured, with a coded error and no writes', async () => {
      const { service, tx } = build({ policy: false });
      await expect(
        service.record(STAFF, TENANT, SCOPE, dto(), ACTOR),
      ).rejects.toMatchObject({
        response: { code: 'EMPLOYMENT_POLICY_NOT_CONFIGURED' },
      });
      expect(tx.employment_transitions.create).not.toHaveBeenCalled();
      expect(tx.staff.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('FR-017 exit-type distinction', () => {
    it.each(['dismissal', 'redundancy', 'transfer', 'probation'])(
      'the endpoint does not admit the %s exit type',
      async (transition_type) => {
        const errors = await validate(dto({ transition_type }));
        expect(errors.map((e) => e.property)).toContain('transition_type');
      },
    );

    it('admits the four supported exit types', async () => {
      for (const t of [
        'resignation',
        'contract_end',
        'retirement',
        'death_closure',
      ]) {
        const errors = await validate(dto({ transition_type: t }));
        expect(errors.map((e) => e.property)).not.toContain('transition_type');
      }
    });
  });
});
