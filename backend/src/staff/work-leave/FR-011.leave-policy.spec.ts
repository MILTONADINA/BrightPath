import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { createLeaveRequest } from './work-leave-leave-request.helper';
import { decideLeave } from './work-leave-leave-decision.helper';
import { publishLeavePolicy } from './work-leave-leave-policy.helper';
import { WorkLeaveCreateLeaveRequestDto } from './dto/work-leave-leave.dto';
import {
  actingRequest,
  actor,
  fakeDeps,
  ORG,
  uuid,
} from './work-leave-fixture.spec-helper';
import { LeaveController } from '../leave/leave.controller';
import type { WorkLeaveDepsProvider } from './work-leave-deps.provider';

const policyRow = {
  id: uuid(50),
  leave_types: [
    {
      code: 'ANNUAL',
      category: 'ANNUAL',
      accrual_days: '21',
      half_days_allowed: true,
      notice_days: 7,
    },
  ],
};

describe('FR-011 leave rules come only from the effective policy version', () => {
  it('with no signed policy version no leave type exists and the request refuses', async () => {
    const f = fakeDeps();
    await expect(
      createLeaveRequest(f.deps, actor, {
        intent_id: uuid(1),
        leave_type_code: 'ANNUAL',
        start_date: '2026-04-06',
        end_date: '2026-04-07',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.POLICY.NOT_CONFIGURED' });
    expect(f.prisma.leave_requests.create).not.toHaveBeenCalled();
  });

  it('derives the days server-side from the dates', async () => {
    const f = fakeDeps();
    f.prisma.leave_policy_versions.findFirst.mockResolvedValue(policyRow);
    const out = await createLeaveRequest(f.deps, actor, {
      intent_id: uuid(1),
      leave_type_code: 'ANNUAL',
      start_date: '2026-04-06',
      end_date: '2026-04-08',
    });
    expect(out.days).toBe('3');
    expect(
      f.prisma.leave_requests.create.mock.calls[0][0].data.policy_version_id,
    ).toBe(uuid(50));
  });

  it('a legacy supporting_document_url or a client total_days is rejected by the DTO', async () => {
    const dto = plainToInstance(WorkLeaveCreateLeaveRequestDto, {
      intent_id: uuid(1),
      leave_type_code: 'ANNUAL',
      start_date: '2026-04-06',
      end_date: '2026-04-08',
      supporting_document_url: 'https://x/y.pdf',
      total_days: 99,
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual([
      'supporting_document_url',
      'total_days',
    ]);
  });

  it('a decision needs the decide capability, never a role label', async () => {
    const f = fakeDeps({ granted: false });
    await expect(
      decideLeave(f.deps, actor, uuid(9), {
        intent_id: uuid(2),
        expected_version: 1,
        outcome: 'REJECTED',
        reason: 'Cover unavailable',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPABILITY.NOT_GRANTED' });
  });

  it('publishing a policy appends a version with no code defaults', async () => {
    const f = fakeDeps();
    await publishLeavePolicy(f.deps, actor, {
      intent_id: uuid(3),
      organization_id: ORG,
      effective_from: '2026-01-01',
      source_ref: 'SIGNED-POLICY-2026',
      leave_types: [
        {
          code: 'ANNUAL',
          category: 'ANNUAL',
          accrual_days: '18',
          half_days_allowed: false,
          notice_days: 14,
        },
      ],
    });
    const data = f.prisma.leave_policy_versions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      version: 1,
      source_ref: 'SIGNED-POLICY-2026',
    });
    expect(JSON.stringify(data.leave_types)).not.toMatch(/SICK|MATERNITY/);
  });

  describe('re-pointed legacy routes (POST /staff/leave/requests, /decisions)', () => {
    // One request object per call: a guard takes one snapshot per request.
    const req = actingRequest({
      tenant_id: actor.tenantId,
      sub: actor.actorUserId,
    });

    it('POST /staff/leave/requests with no signed policy refuses: no leave type, accrual or balance exists', async () => {
      const f = fakeDeps();
      const ctl = new LeaveController({
        deps: f.deps,
      } as unknown as WorkLeaveDepsProvider);
      await expect(
        ctl.createRequest(
          {
            intent_id: uuid(1),
            leave_type_code: 'ANNUAL',
            start_date: '2026-04-06',
            end_date: '2026-04-06',
          },
          req,
        ),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.POLICY.NOT_CONFIGURED' });
      expect(f.prisma.leave_balance_ledger.create).not.toHaveBeenCalled();
    });

    it('the create DTO rejects leave_days_default with the other unknown fields', async () => {
      const dto = plainToInstance(WorkLeaveCreateLeaveRequestDto, {
        intent_id: uuid(1),
        leave_type_code: 'ANNUAL',
        start_date: '2026-04-06',
        end_date: '2026-04-06',
        leave_days_default: 21,
      });
      const errors = await validate(dto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      expect(errors.map((e) => e.property)).toEqual(['leave_days_default']);
    });

    it('POST /staff/leave/requests/:id/decisions is refused without employment.leave.decide (no role gate)', async () => {
      const f = fakeDeps({ granted: false });
      const ctl = new LeaveController({
        deps: f.deps,
      } as unknown as WorkLeaveDepsProvider);
      await expect(
        ctl.decide(
          uuid(9),
          {
            intent_id: uuid(2),
            expected_version: 1,
            outcome: 'APPROVED',
            reason: 'ok',
          },
          req,
        ),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPABILITY.NOT_GRANTED' });
      expect(f.grants.scopeFor).toHaveBeenCalledWith(
        actor.tenantId,
        actor.actorUserId,
        'employment.leave.decide',
      );
    });

    it('a LEGACY request (no policy version) cannot be decided until a policy is signed', async () => {
      const f = fakeDeps({
        ports: { conflicts: { isConflicted: async () => false } },
      });
      f.prisma.leave_requests.findFirst.mockResolvedValue({
        id: uuid(9),
        organization_id: ORG,
        requester_user_id: uuid(70),
        policy_version_id: null,
        state: 'REQUESTED',
        version: 1,
      });
      const ctl = new LeaveController({
        deps: f.deps,
      } as unknown as WorkLeaveDepsProvider);
      await expect(
        ctl.decide(
          uuid(9),
          {
            intent_id: uuid(2),
            expected_version: 1,
            outcome: 'APPROVED',
            reason: 'ok',
          },
          req,
        ),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.POLICY.NOT_CONFIGURED' });
      expect(f.prisma.leave_balance_ledger.create).not.toHaveBeenCalled();
    });
  });
});
