import {
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { BoardingPlacementAssignmentsController } from './boarding-placement-assignments.controller';
import { BoardingWelfareAssignmentsController } from './boarding-welfare-assignments.controller';
import { HrStaffAssignmentsController } from '../staff/hr-staff-assignments.controller';
import { ApproverNomination } from '../approver-grants/approver-nomination.helper';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import {
  assignmentReplayView,
  provenBeforeEffect,
} from './assignment-write-checks.helper';
import * as proof from '../auth/mfa-session-proof.helper';

const request = {
  user: { sub: 'p', tenant_id: 't', sessionId: 's' },
  params: { schoolId: 'school' },
};
const run = () =>
  assignmentReplayView('boarding.welfare_assignments')(
    { $queryRaw: () => Promise.resolve([{ now: new Date() }]) } as never,
    't',
    { id: 'stored' },
    request as never,
  );

describe('AS-BA-AC11: a stored assignment receipt passes the live checks again', () => {
  afterEach(() => jest.restoreAllMocks());

  it('answers nothing once the school no longer names the person', async () => {
    jest
      .spyOn(NamedApproverService.prototype, 'decision')
      .mockResolvedValue('APPROVER_NOT_NAMED');
    await expect(run()).rejects.toThrow(ForbiddenException);
  });

  it('asks step-up once the second factor is gone, and answers it while live', async () => {
    jest
      .spyOn(ApproverNomination.prototype, 'schoolNamedApprover')
      .mockResolvedValue({ code: 'NAMED_APPROVER', grant: {} } as never);
    const factor = jest.spyOn(proof, 'loadSessionElevation');
    factor.mockResolvedValueOnce(null);
    await expect(run()).rejects.toMatchObject({ provenNoEffect: true });
    factor.mockResolvedValueOnce({} as never);
    await expect(run()).resolves.toEqual({ id: 'stored' });
  });

  it.each([
    BoardingWelfareAssignmentsController,
    BoardingPlacementAssignmentsController,
    HrStaffAssignmentsController,
  ])('the decision route of %p replays through it', (controller) => {
    expect(
      new Reflector().get(
        'idempotency:replay-view',
        controller.prototype.decide,
      ),
    ).toEqual(expect.any(Function));
  });

  it('frees the key for a refusal, and not for a fault', () => {
    const refusal = new ForbiddenException();
    expect(() => provenBeforeEffect(refusal)).toThrow(refusal);
    expect(refusal).toHaveProperty('provenNoEffect', true);
    const fault = new ServiceUnavailableException();
    expect(() => provenBeforeEffect(fault)).toThrow(fault);
    expect(fault).not.toHaveProperty('provenNoEffect');
  });
});
