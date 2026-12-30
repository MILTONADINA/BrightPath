import {
  BadRequestException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { EmploymentAppealService } from './employment-appeal.service';
import {
  CreateEmploymentAppealDto,
  CreateEmploymentRestorationDto,
  ResolveEmploymentAppealDto,
} from './dto/employment-appeal.dto';
import { ActorOrganizationScope } from '../common/organization-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';
const DECIDER = '44444444-4444-4444-8444-444444444444';
const OPENER = '45454545-4545-4545-8545-454545454545';
const REVIEWER = '46464646-4646-4646-8646-464646464646';
const TRANSITION = '55555555-5555-4555-8555-555555555555';
const APPEAL = '66666666-6666-4666-8666-666666666666';
const INTENT = '77777777-7777-4777-8777-777777777777';
const POLICY = '99999999-9999-4999-8999-999999999999';
const RESOLVE_INTENT = '78787878-7878-4787-8787-787878787878';
const SCOPE: ActorOrganizationScope = { tenantWide: true, organizationIds: [] };

function appealRow(over: Record<string, unknown> = {}) {
  return {
    id: APPEAL,
    tenant_id: TENANT,
    organization_id: ORG,
    staff_id: STAFF,
    appealed_transition_id: TRANSITION,
    intent_id: INTENT,
    decided_by: DECIDER,
    opened_by: OPENER,
    reviewer_user_id: null,
    outcome: null,
    ...over,
  };
}

function build(
  opts: { appeal?: Record<string, unknown> | null; restoration?: unknown } = {},
) {
  const tx = {
    staff: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: STAFF, organization_id: ORG }),
      updateMany: jest.fn(),
    },
    employment_transitions: {
      findFirst: jest.fn().mockResolvedValue({
        id: TRANSITION,
        recorded_by: DECIDER,
        transition_type: 'resignation',
        effective_date: new Date('2026-12-31T00:00:00.000Z'),
        policy_version_id: POLICY,
      }),
    },
    employment_appeal_events: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'event', ...data }),
        ),
    },
    employment_appeals: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.appeal === undefined ? appealRow() : opts.appeal,
        ),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: APPEAL, outcome: null, ...data }),
        ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    employment_restoration_remedies: {
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    employment_restorations: {
      findFirst: jest.fn().mockResolvedValue(opts.restoration ?? null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'restoration-1', ...data }),
        ),
    },
    employment_decisions: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { service: new EmploymentAppealService(prisma), tx, prisma };
}

function openDto(): CreateEmploymentAppealDto {
  return Object.assign(new CreateEmploymentAppealDto(), {
    intent_id: INTENT,
    appealed_transition_id: TRANSITION,
  });
}

function restoreDto(): CreateEmploymentRestorationDto {
  return Object.assign(new CreateEmploymentRestorationDto(), {
    intent_id: INTENT,
    remedies: ['employment'],
  });
}

function resolveDto(outcome: 'upheld' | 'dismissed' = 'upheld') {
  return Object.assign(new ResolveEmploymentAppealDto(), {
    intent_id: RESOLVE_INTENT,
    outcome,
  });
}

describe('US-16.4 appeal and restore without erasing history', () => {
  it('refuses the deciding actor opening an appeal of their own decision', async () => {
    const { service, tx } = build({ appeal: null });
    await expect(
      service.open(STAFF, TENANT, SCOPE, openDto(), DECIDER),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.employment_appeals.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('records a new appeal fixing the decider snapshot and the opener', async () => {
    const { service, tx } = build({ appeal: null });
    await service.open(STAFF, TENANT, SCOPE, openDto(), OPENER);
    const data = tx.employment_appeals.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      staff_id: STAFF,
      appealed_transition_id: TRANSITION,
      decided_by: DECIDER,
      opened_by: OPENER,
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'employment_appeal.opened',
    );
  });

  it('refuses review by the deciding actor or by the opener', async () => {
    const decider = build();
    await expect(
      decider.service.resolve(APPEAL, TENANT, SCOPE, resolveDto(), DECIDER),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const opener = build();
    await expect(
      opener.service.resolve(APPEAL, TENANT, SCOPE, resolveDto(), OPENER),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(decider.tx.employment_appeals.updateMany).not.toHaveBeenCalled();
    expect(opener.tx.employment_appeals.updateMany).not.toHaveBeenCalled();
  });

  it('records one independent outcome with the reviewer identity', async () => {
    const { service, tx } = build();
    await service.resolve(APPEAL, TENANT, SCOPE, resolveDto(), REVIEWER);
    const call = tx.employment_appeals.updateMany.mock.calls[0][0];
    expect(call.where).toMatchObject({ id: APPEAL, outcome: null });
    expect(call.data).toMatchObject({
      outcome: 'upheld',
      reviewer_user_id: REVIEWER,
    });
  });

  it('refuses restoration unless the appeal was upheld', async () => {
    const { service, tx } = build({
      appeal: appealRow({ outcome: 'dismissed', reviewer_user_id: REVIEWER }),
    });
    await expect(
      service.restore(APPEAL, TENANT, SCOPE, restoreDto(), REVIEWER),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(tx.employment_restorations.create).not.toHaveBeenCalled();
  });

  it('links a restoration to the upheld appeal without touching staff or grants', async () => {
    const { service, tx } = build({
      appeal: appealRow({ outcome: 'upheld', reviewer_user_id: REVIEWER }),
    });
    await service.restore(APPEAL, TENANT, SCOPE, restoreDto(), OPENER);
    expect(
      tx.employment_restorations.create.mock.calls[0][0].data,
    ).toMatchObject({
      appeal_id: APPEAL,
      staff_id: STAFF,
      intent_id: INTENT,
    });
    // The original transition, the staff HR columns and access grants are untouched.
    expect(tx.staff.updateMany).not.toHaveBeenCalled();
    expect(tx.employment_transitions).not.toHaveProperty('updateMany');
  });

  it('refuses restoration of the appeal by the deciding actor', async () => {
    const { service, tx } = build({
      appeal: appealRow({ outcome: 'upheld', reviewer_user_id: REVIEWER }),
    });
    await expect(
      service.restore(APPEAL, TENANT, SCOPE, restoreDto(), DECIDER),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.employment_restorations.create).not.toHaveBeenCalled();
  });

  it('treats a replayed restoration intent as the same record', async () => {
    const existing = { id: 'restoration-1', intent_id: INTENT };
    const { service, tx } = build({
      appeal: appealRow({ outcome: 'upheld', reviewer_user_id: REVIEWER }),
      restoration: existing,
    });
    await expect(
      service.restore(APPEAL, TENANT, SCOPE, restoreDto(), OPENER),
    ).resolves.toMatchObject({ ...existing, remedies: [] });
    expect(tx.employment_restorations.create).not.toHaveBeenCalled();
  });

  it('hides appeals outside the actor school scope as not found', async () => {
    const { service, tx } = build();
    tx.staff.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.resolve(APPEAL, TENANT, SCOPE, resolveDto(), REVIEWER),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.employment_appeals.updateMany).not.toHaveBeenCalled();
  });
});
