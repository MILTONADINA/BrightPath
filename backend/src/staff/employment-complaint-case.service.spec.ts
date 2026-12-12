import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { EmploymentComplaintCaseService } from './employment-complaint-case.service';
import {
  assertCaseTransition,
  currentCaseState,
  EMPLOYMENT_CASE_EVENT_KINDS,
  EMPLOYMENT_CASE_NOTICES,
} from './employment-complaint-case.rules';
import { RouteEmploymentComplaintDto } from './dto/employment-complaint-case.dto';
import { ActorOrganizationScope } from '../common/organization-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const COMPLAINT = '88888888-8888-4888-8888-888888888888';
const COMPLAINANT = '35353535-3535-4353-8353-353535353535';
const REVIEWER = '36363636-3636-4363-8363-363636363636';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const INTENT = '77777777-7777-4777-8777-777777777777';
const TENANT_SCOPE: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};

function dto(over: Record<string, unknown> = {}) {
  return Object.assign(new RouteEmploymentComplaintDto(), {
    intent_id: INTENT,
    reviewer_staff_id: REVIEWER,
    ...over,
  });
}

interface BuildOpts {
  complaint?: Record<string, unknown> | null;
  reviewer?: Record<string, unknown> | null;
  priorEvents?: Array<{ event_kind: string }>;
  replay?: Record<string, unknown> | null;
}

function build(opts: BuildOpts = {}) {
  // Only complaint, reviewer, case-event and audit writes exist. A finding, sanction
  // or external-notification write would call a missing method and fail the test.
  const tx = {
    employment_complaints: {
      findFirst: jest.fn().mockResolvedValue(
        opts.complaint === undefined
          ? {
              id: COMPLAINT,
              organization_id: ORG,
              complainant_staff_id: COMPLAINANT,
            }
          : opts.complaint,
      ),
    },
    staff: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.reviewer === undefined ? { id: REVIEWER } : opts.reviewer,
        ),
    },
    employment_complaint_events: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
      findMany: jest.fn().mockResolvedValue(opts.priorEvents ?? []),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'event-1', ...data }),
        ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { service: new EmploymentComplaintCaseService(prisma), tx };
}

describe('FR-010 grievance case routing and distinct case states', () => {
  it('routes a received case to a restricted reviewer with one state event and no finding or sanction', async () => {
    const { service, tx } = build();
    const result = await service.route(
      COMPLAINT,
      TENANT,
      TENANT_SCOPE,
      dto(),
      ACTOR,
    );

    expect(tx.employment_complaint_events.create).toHaveBeenCalledTimes(1);
    expect(
      tx.employment_complaint_events.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      complaint_id: COMPLAINT,
      event_kind: 'routed',
      reviewer_staff_id: REVIEWER,
      actor_user_id: ACTOR,
    });
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(result.notices).toEqual(EMPLOYMENT_CASE_NOTICES);
  });

  it('refuses a second routing of a case that is already routed (one state at a time)', async () => {
    const { service, tx } = build({
      priorEvents: [{ event_kind: 'routed' }],
    });
    await expect(
      service.route(COMPLAINT, TENANT, TENANT_SCOPE, dto(), ACTOR),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(tx.employment_complaint_events.create).not.toHaveBeenCalled();
  });

  it('refuses the complainant as reviewer of their own case', async () => {
    const { service, tx } = build({ reviewer: { id: COMPLAINANT } });
    await expect(
      service.route(
        COMPLAINT,
        TENANT,
        TENANT_SCOPE,
        dto({ reviewer_staff_id: COMPLAINANT }),
        ACTOR,
      ),
    ).rejects.toMatchObject({ response: { code: 'REVIEWER_CONFLICTED' } });
    expect(tx.employment_complaint_events.create).not.toHaveBeenCalled();
  });

  it('refuses a reviewer who is not in the complaint school', async () => {
    const { service, tx } = build({ reviewer: null });
    await expect(
      service.route(COMPLAINT, TENANT, TENANT_SCOPE, dto(), ACTOR),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.staff.findFirst.mock.calls[0][0].where).toMatchObject({
      organization_id: ORG,
      tenant_id: TENANT,
    });
  });

  it('denies routing from an actor whose school scope does not cover the complaint', async () => {
    const { service, tx } = build();
    const otherSchool: ActorOrganizationScope = {
      tenantWide: false,
      organizationIds: ['99999999-9999-4999-8999-999999999999'],
    };
    await expect(
      service.route(COMPLAINT, TENANT, otherSchool, dto(), ACTOR),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.employment_complaint_events.create).not.toHaveBeenCalled();
  });

  it('returns the stored routing for a replayed intent and refuses reuse for another case', async () => {
    const stored = {
      id: 'event-1',
      complaint_id: COMPLAINT,
      event_kind: 'routed',
      reviewer_staff_id: REVIEWER,
    };
    const replay = build({ replay: stored });
    await expect(
      replay.service.route(COMPLAINT, TENANT, TENANT_SCOPE, dto(), ACTOR),
    ).resolves.toMatchObject({ event: stored });
    expect(replay.tx.employment_complaint_events.create).not.toHaveBeenCalled();

    const reuse = build({ replay: { ...stored, complaint_id: 'other' } });
    await expect(
      reuse.service.route(COMPLAINT, TENANT, TENANT_SCOPE, dto(), ACTOR),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('keeps investigation, decision and appeal as distinct ordered states', () => {
    expect(EMPLOYMENT_CASE_EVENT_KINDS).toEqual([
      'routed',
      'investigation_opened',
      'decision_recorded',
      'appeal_opened',
    ]);
    expect(() => assertCaseTransition('received', 'routed')).not.toThrow();
    expect(() =>
      assertCaseTransition('routed', 'investigation_opened'),
    ).not.toThrow();
    // Skipping ahead, or repeating a state, is refused.
    expect(() => assertCaseTransition('received', 'decision_recorded')).toThrow(
      UnprocessableEntityException,
    );
    expect(() => assertCaseTransition('routed', 'routed')).toThrow(
      UnprocessableEntityException,
    );
    expect(
      currentCaseState([
        { event_kind: 'routed' },
        { event_kind: 'investigation_opened' },
      ]),
    ).toBe('investigation_opened');
    expect(currentCaseState([])).toBe('received');
  });

  it('states confidentiality limits and retaliation protections to the reviewer', () => {
    expect(EMPLOYMENT_CASE_NOTICES.confidentiality).toMatch(/Confidentiality/);
    expect(EMPLOYMENT_CASE_NOTICES.retaliation).toMatch(/Retaliation/);
  });
});

describe('the case-event read is bounded by the closed event-kind set', () => {
  it('route reads at most one event per kind (take = kind count)', async () => {
    const { service, tx } = build();
    await service.route(COMPLAINT, TENANT, TENANT_SCOPE, dto(), ACTOR);
    const args = tx.employment_complaint_events.findMany.mock.calls[0][0];
    expect(args.take).toBe(EMPLOYMENT_CASE_EVENT_KINDS.length);
    expect(args.take).toBeGreaterThan(0);
    expect(args.where).toMatchObject({
      tenant_id: TENANT,
      complaint_id: COMPLAINT,
    });
  });
});

describe('feature 16 grievance row (US-16.2)', () => {
  it('feature 16 BP-EMPLOYMENT-GRIEVANCE-001 FR-010 NOT_PROVEN (routing writes one routed event to a conflict-free reviewer in the school, creates no finding, sanction or notification, and keeps investigation, decision and appeal as ordered states, but no sentiment or history is recorded with the allegation, the confidentiality and retaliation notices are only returned and never recorded on the case, and routing is gated by the ADMIN role label)', async () => {
    const { service, tx } = build();
    const result = await service.route(
      COMPLAINT,
      TENANT,
      TENANT_SCOPE,
      dto(),
      ACTOR,
    );
    expect(result.notices).toEqual(EMPLOYMENT_CASE_NOTICES);
    const data = tx.employment_complaint_events.create.mock.calls[0][0].data;
    expect(data.event_kind).toBe('routed');
    // The gap: the notices are not part of what is recorded.
    expect(JSON.stringify(data)).not.toContain('Retaliation');
  });
});
