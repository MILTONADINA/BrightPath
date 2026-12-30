import { ConflictException } from '@nestjs/common';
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
const POLICY = '99999999-9999-4999-8999-999999999999';
const APPEAL = '66666666-6666-4666-8666-666666666666';
const OPEN_INTENT = '77777777-7777-4777-8777-777777777777';
const RESOLVE_INTENT = '78787878-7878-4787-8787-787878787878';
const OTHER_INTENT = '79797979-7979-4797-8797-797979797979';
const SCOPE: ActorOrganizationScope = { tenantWide: true, organizationIds: [] };

function appealRow(over: Record<string, unknown> = {}) {
  return {
    id: APPEAL,
    tenant_id: TENANT,
    organization_id: ORG,
    staff_id: STAFF,
    appealed_transition_id: TRANSITION,
    intent_id: OPEN_INTENT,
    decided_by: DECIDER,
    opened_by: OPENER,
    reviewer_user_id: null,
    outcome: null,
    ...over,
  };
}

/** Versions already stored for the appeal, newest last; the mock appends on create. */
function build(
  opts: {
    appeal?: Record<string, unknown> | null;
    eventByIntent?: unknown;
  } = {},
) {
  const events: Array<Record<string, unknown>> = [];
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
      update: jest.fn(),
    },
    employment_appeal_events: {
      findFirst: jest.fn().mockImplementation(({ where }) => {
        if (where.intent_id !== undefined) {
          return Promise.resolve(opts.eventByIntent ?? null);
        }
        const latest = events.at(-1);
        return Promise.resolve(latest ?? null);
      }),
      create: jest.fn().mockImplementation(({ data }) => {
        events.push(data);
        return Promise.resolve({ id: `event-${events.length}`, ...data });
      }),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    employment_restoration_remedies: {
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    employment_restorations: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'r-1', ...data }),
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
  return { service: new EmploymentAppealService(prisma), tx, events };
}

function openDto(): CreateEmploymentAppealDto {
  return Object.assign(new CreateEmploymentAppealDto(), {
    intent_id: OPEN_INTENT,
    appealed_transition_id: TRANSITION,
  });
}

function resolveDto(intent = RESOLVE_INTENT): ResolveEmploymentAppealDto {
  return Object.assign(new ResolveEmploymentAppealDto(), {
    intent_id: intent,
    outcome: 'upheld' as const,
  });
}

describe('FR-002 appeal receipt, resolution and versioned decision history', () => {
  it('records the receipt as version 1 snapshotting the appealed decision', async () => {
    const { service, events } = build({ appeal: null });
    await service.open(STAFF, TENANT, SCOPE, openDto(), OPENER);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      version_no: 1,
      event_kind: 'received',
      intent_id: OPEN_INTENT,
      snapshot: {
        appealed_transition_id: TRANSITION,
        transition_type: 'resignation',
        effective_date: '2026-12-31',
        policy_version_id: POLICY,
      },
    });
  });

  it('replays a duplicate receipt intent with one stored appeal and no new version', async () => {
    const { service, tx, events } = build();
    await service.open(STAFF, TENANT, SCOPE, openDto(), OPENER);
    expect(events).toHaveLength(0);
    expect(tx.employment_appeals.create).not.toHaveBeenCalled();
  });

  it('appends the resolution as version 2 and never rewrites the receipt', async () => {
    const { service, tx, events } = build();
    events.push({
      version_no: 1,
      event_kind: 'received',
      intent_id: OPEN_INTENT,
      snapshot: {},
    });
    await service.resolve(APPEAL, TENANT, SCOPE, resolveDto(), REVIEWER);
    expect(events.map((e) => [e.version_no, e.event_kind])).toEqual([
      [1, 'received'],
      [2, 'resolved'],
    ]);
    expect(events[1]).toMatchObject({
      snapshot: { outcome: 'upheld' },
      actor_user_id: REVIEWER,
    });
    expect(tx.employment_appeal_events.update).not.toHaveBeenCalled();
    expect(tx.employment_appeal_events.updateMany).not.toHaveBeenCalled();
    expect(tx.employment_appeal_events.delete).not.toHaveBeenCalled();
  });

  it('replays the same resolution intent without a second version', async () => {
    const stored = {
      id: 'event-2',
      appeal_id: APPEAL,
      event_kind: 'resolved',
      intent_id: RESOLVE_INTENT,
    };
    const { service, tx } = build({
      appeal: appealRow({ outcome: 'upheld', reviewer_user_id: REVIEWER }),
      eventByIntent: stored,
    });
    await service.resolve(APPEAL, TENANT, SCOPE, resolveDto(), REVIEWER);
    expect(tx.employment_appeal_events.create).not.toHaveBeenCalled();
    expect(tx.employment_appeals.updateMany).not.toHaveBeenCalled();
  });

  it('refuses a second, different resolution intent after the appeal is resolved', async () => {
    const { service, tx } = build({
      appeal: appealRow({ outcome: 'upheld', reviewer_user_id: REVIEWER }),
    });
    await expect(
      service.resolve(
        APPEAL,
        TENANT,
        SCOPE,
        resolveDto(OTHER_INTENT),
        REVIEWER,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.employment_appeals.updateMany).not.toHaveBeenCalled();
    expect(tx.employment_appeal_events.create).not.toHaveBeenCalled();
  });

  it('refuses reuse of a resolution intent that belongs to a different event', async () => {
    const { service, tx } = build({
      eventByIntent: {
        id: 'event-1',
        appeal_id: APPEAL,
        event_kind: 'received',
        intent_id: RESOLVE_INTENT,
      },
    });
    await expect(
      service.resolve(APPEAL, TENANT, SCOPE, resolveDto(), REVIEWER),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.employment_appeals.updateMany).not.toHaveBeenCalled();
  });

  it('appends a restoration as the next version after an upheld resolution', async () => {
    const { service, events } = build({
      appeal: appealRow({ outcome: 'upheld', reviewer_user_id: REVIEWER }),
    });
    events.push(
      { version_no: 1, event_kind: 'received' },
      { version_no: 2, event_kind: 'resolved' },
    );
    await service.restore(
      APPEAL,
      TENANT,
      SCOPE,
      Object.assign(new CreateEmploymentRestorationDto(), {
        intent_id: OTHER_INTENT,
        remedies: ['employment'],
      }),
      OPENER,
    );
    expect(events.at(-1)).toMatchObject({
      version_no: 3,
      event_kind: 'restored',
    });
  });
});
