import 'reflect-metadata';
import {
  ForbiddenException,
  RequestMethod,
  UnauthorizedException,
} from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { ROLES_KEY } from '../../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../../auth/skip-roles.decorator';
import { LeaveController } from './leave.controller';
import { WorkLeaveLeaveRequestsController } from '../work-leave/work-leave-leave-requests.controller';
import type { WorkLeaveDepsProvider } from '../work-leave/work-leave-deps.provider';
import {
  ACTOR,
  fakeDeps,
  ORG,
  STAFF_ID,
  SUBJECT_USER,
  TENANT,
  uuid,
} from '../work-leave/work-leave-fixture.spec-helper';

/**
 * Feature 43 (FR-011 / FR-012 / US-43.7): the legacy /staff/leave routes are
 * re-pointed onto the policy-versioned leave model. These specs prove the
 * route table (one decision operation, no approve/reject/deny, no role gate)
 * and that every handler delegates to the work-leave helpers with tenant and
 * actor taken from the principal only.
 */

const req = (
  user: Record<string, unknown> = { tenant_id: TENANT, sub: ACTOR },
) => ({ user }) as unknown as Request;

function controllerWith(granted = true) {
  const f = fakeDeps({
    granted,
    ports: { conflicts: { isConflicted: async () => false } },
  });
  const ctl = new LeaveController({
    deps: f.deps,
  } as unknown as WorkLeaveDepsProvider);
  return { ctl, ...f };
}

function routes(ctor: { prototype: object }): string[] {
  return Object.getOwnPropertyNames(ctor.prototype)
    .filter((n) => n !== 'constructor')
    .map((n) => Reflect.get(ctor.prototype, n) as object)
    .filter((fn) => Reflect.getMetadata(METHOD_METADATA, fn) !== undefined)
    .map(
      (fn) =>
        `${RequestMethod[Reflect.getMetadata(METHOD_METADATA, fn)]} ${Reflect.getMetadata(PATH_METADATA, fn)}`,
    )
    .sort();
}

const legacyRequest = (over: Record<string, unknown> = {}) => ({
  id: uuid(9),
  tenant_id: TENANT,
  organization_id: ORG,
  staff_id: STAFF_ID,
  requester_user_id: SUBJECT_USER,
  policy_version_id: uuid(50),
  leave_type_code: 'SICK',
  category: 'HEALTH',
  start_date: new Date('2026-04-06'),
  end_date: new Date('2026-04-07'),
  days: new Prisma.Decimal(2),
  reason: 'hospital follow-up',
  state: 'REQUESTED',
  version: 1,
  created_at: new Date('2026-04-01T08:00:00Z'),
  ...over,
});

describe('LeaveController (re-pointed /staff/leave routes)', () => {
  it('exposes exactly the spec route table; approve, reject, deny and findByStaff are gone', () => {
    expect(routes(LeaveController)).toEqual([
      'GET balance/:staffId',
      'GET requests',
      'POST requests',
      'POST requests/:id/cancel',
      'POST requests/:id/decisions',
    ]);
    expect(routes(WorkLeaveLeaveRequestsController)).toEqual([
      'GET requests/:id/evidence',
      'POST requests/:id/appeals',
    ]);
    const all = [
      ...routes(LeaveController),
      ...routes(WorkLeaveLeaveRequestsController),
    ].join(' ');
    expect(all).not.toMatch(
      /approve|reject|deny|versioned-requests|requests\/staff/,
    );
  });

  it('no role label gates any handler (capabilities only)', () => {
    expect(Reflect.getMetadata(SKIP_ROLES_KEY, LeaveController)).toBe(true);
    expect(Reflect.getMetadata(ROLES_KEY, LeaveController)).toBeUndefined();
    for (const name of [
      'createRequest',
      'findAll',
      'decide',
      'cancel',
      'getBalance',
    ]) {
      expect(
        Reflect.getMetadata(
          ROLES_KEY,
          Reflect.get(LeaveController.prototype, name) as object,
        ),
      ).toBeUndefined();
    }
  });

  it('createRequest refuses with POLICY.NOT_CONFIGURED when no signed policy version exists', async () => {
    const { ctl, prisma } = controllerWith();
    await expect(
      ctl.createRequest(
        {
          intent_id: uuid(1),
          leave_type_code: 'ANNUAL',
          start_date: '2026-04-06',
          end_date: '2026-04-07',
        },
        req(),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.POLICY.NOT_CONFIGURED' });
    expect(prisma.leave_requests.create).not.toHaveBeenCalled();
  });

  it('createRequest never writes a supporting_document_url', async () => {
    const { ctl, prisma } = controllerWith();
    prisma.leave_policy_versions.findFirst.mockResolvedValue({
      id: uuid(50),
      leave_types: [
        {
          code: 'ANNUAL',
          category: 'ANNUAL',
          accrual_days: '21',
          half_days_allowed: false,
          notice_days: 0,
        },
      ],
    });
    await ctl.createRequest(
      {
        intent_id: uuid(1),
        leave_type_code: 'ANNUAL',
        start_date: '2026-04-06',
        end_date: '2026-04-07',
      },
      req(),
    );
    const data = prisma.leave_requests.create.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('supporting_document_url');
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: STAFF_ID,
    });
  });

  it('findAll (managed) projects category and dates only: no reason, type code or document link', async () => {
    const { ctl, prisma } = controllerWith();
    prisma.leave_requests.findMany.mockResolvedValue([legacyRequest()]);
    const page = await ctl.findAll({ scope: 'managed' }, req());
    expect(Object.keys(page.items[0]).sort()).toEqual([
      'category',
      'days',
      'end_date',
      'id',
      'staff_id',
      'start_date',
      'state',
    ]);
    const where = prisma.leave_requests.findMany.mock.calls[0][0].where;
    expect(where.tenant_id).toBe(TENANT);
    expect(JSON.stringify(where)).toContain(ORG);
  });

  it('findAll (managed) without the read capability is refused before any read', async () => {
    const { ctl, prisma } = controllerWith(false);
    await expect(
      ctl.findAll({ scope: 'managed' }, req()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPABILITY.NOT_GRANTED' });
    expect(prisma.leave_requests.findMany).not.toHaveBeenCalled();
  });

  it('decide is the single decision operation and needs employment.leave.decide', async () => {
    const { ctl, grants } = controllerWith(false);
    await expect(
      ctl.decide(
        uuid(9),
        {
          intent_id: uuid(2),
          expected_version: 1,
          outcome: 'REJECTED',
          reason: 'Cover unavailable',
        },
        req(),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPABILITY.NOT_GRANTED' });
    expect(grants.scopeFor).toHaveBeenCalledWith(
      TENANT,
      ACTOR,
      'employment.leave.decide',
      false,
    );
  });

  it('decide rejects with a reason and writes no ledger debit (merged reject/deny)', async () => {
    const { ctl, prisma } = controllerWith();
    prisma.leave_requests.findFirst.mockResolvedValue(legacyRequest());
    const out = await ctl.decide(
      uuid(9),
      {
        intent_id: uuid(2),
        expected_version: 1,
        outcome: 'REJECTED',
        reason: 'Exam week',
      },
      req(),
    );
    expect(out).toMatchObject({ outcome: 'REJECTED', approved_days: '0.00' });
    expect(prisma.leave_balance_ledger.create).not.toHaveBeenCalled();
  });

  it('decide refuses a LEGACY request that has no signed policy version', async () => {
    const { ctl, prisma } = controllerWith();
    prisma.leave_requests.findFirst.mockResolvedValue(
      legacyRequest({ policy_version_id: null, category: 'LEGACY' }),
    );
    await expect(
      ctl.decide(
        uuid(9),
        {
          intent_id: uuid(2),
          expected_version: 1,
          outcome: 'APPROVED',
          reason: 'ok',
        },
        req(),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.POLICY.NOT_CONFIGURED' });
    expect(prisma.leave_decisions.create).not.toHaveBeenCalled();
  });

  it('cancel by a non-owner without the decide capability is refused', async () => {
    const { ctl, prisma } = controllerWith(false);
    prisma.leave_requests.findFirst.mockResolvedValue(legacyRequest());
    await expect(
      ctl.cancel(uuid(9), { intent_id: uuid(3), expected_version: 1 }, req()),
    ).rejects.toMatchObject({
      code: 'WORK_LEAVE.CAPABILITY.NOT_GRANTED',
    });
    expect(prisma.leave_requests.updateMany).not.toHaveBeenCalled();
  });

  it('getBalance returns the ledger SUM, not a mutable remaining_days column', async () => {
    const { ctl, prisma } = controllerWith();
    prisma.leave_balance_ledger.groupBy.mockResolvedValue([
      {
        leave_type_code: 'ANNUAL',
        entry_type: 'ACCRUAL',
        _sum: { days: new Prisma.Decimal('21') },
      },
      {
        leave_type_code: 'ANNUAL',
        entry_type: 'DEBIT',
        _sum: { days: new Prisma.Decimal('-2.5') },
      },
    ]);
    const out = await ctl.getBalance(STAFF_ID, req());
    expect(out.balances).toEqual([
      { leave_type_code: 'ANNUAL', days: '18.50', confirmed_by_policy: true },
    ]);
    expect(
      prisma.leave_balance_ledger.groupBy.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: STAFF_ID,
    });
  });

  it.each([
    'createRequest',
    'findAll',
    'decide',
    'cancel',
    'getBalance',
  ] as const)(
    '%s fails closed without tenant (403) or actor (401) before any read',
    async (name) => {
      const { ctl, prisma } = controllerWith();
      const call = (r: Request) => {
        switch (name) {
          case 'createRequest':
            return ctl.createRequest({} as never, r);
          case 'findAll':
            return ctl.findAll({ scope: 'self' }, r);
          case 'decide':
            return ctl.decide(uuid(9), {} as never, r);
          case 'cancel':
            return ctl.cancel(uuid(9), {} as never, r);
          default:
            return ctl.getBalance(STAFF_ID, r);
        }
      };
      await expect(
        Promise.resolve().then(() => call(req({ sub: ACTOR }))),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        Promise.resolve().then(() => call(req({ tenant_id: TENANT }))),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prisma.leave_requests.findFirst).not.toHaveBeenCalled();
      expect(prisma.staff.findFirst).not.toHaveBeenCalled();
    },
  );
});
