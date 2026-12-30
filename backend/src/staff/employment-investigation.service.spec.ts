import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { EmploymentInvestigationService } from './employment-investigation.service';
import { EmploymentEvidenceService } from './employment-evidence.service';
import {
  OpenEmploymentInvestigationDto,
  RecordEvidenceItemDto,
} from './dto/employment-investigation.dto';
import { EMPLOYMENT_CASE_EVENT_KINDS } from './employment-complaint-case.rules';
import { ActorOrganizationScope } from '../common/organization-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const COMPLAINT = '88888888-8888-4888-8888-888888888888';
const COMPLAINANT = '35353535-3535-4353-8353-353535353535';
const SUBJECT = '33333333-3333-4333-8333-333333333333';
const INVESTIGATOR = '37373737-3737-4373-8373-373737373737';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const INVESTIGATION = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const INTENT = '77777777-7777-4777-8777-777777777777';
const SCOPE: ActorOrganizationScope = { tenantWide: true, organizationIds: [] };
const OTHER_SCHOOL: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: ['99999999-9999-4999-8999-999999999999'],
};

function openDto(over: Record<string, unknown> = {}) {
  return Object.assign(new OpenEmploymentInvestigationDto(), {
    intent_id: INTENT,
    subject_staff_id: SUBJECT,
    investigator_staff_id: INVESTIGATOR,
    ...over,
  });
}

function itemDto(over: Record<string, unknown> = {}) {
  return Object.assign(new RecordEvidenceItemDto(), {
    intent_id: INTENT,
    item_kind: 'evidence',
    evidence_version_ref: 'evidence-v2',
    provenance_ref: 'source-log-9',
    ...over,
  });
}

/** Staff lookups: by user id (the actor) or by staff id within the school. */
function staffFindFirst(opts: {
  actorStaffId?: string | null;
  schoolStaffOk?: boolean;
}) {
  return jest.fn().mockImplementation(({ where }) => {
    if (where.user_id !== undefined) {
      const id =
        opts.actorStaffId === undefined ? INVESTIGATOR : opts.actorStaffId;
      return Promise.resolve(id === null ? null : { id });
    }
    if (opts.schoolStaffOk === false) return Promise.resolve(null);
    return Promise.resolve({ id: where.id, organization_id: ORG });
  });
}

function buildOpen(
  opts: {
    priorEvents?: Array<{ event_kind: string }>;
    actorStaffId?: string | null;
    replay?: unknown;
    complainant?: string;
  } = {},
) {
  const tx = {
    employment_complaints: {
      findFirst: jest.fn().mockResolvedValue({
        id: COMPLAINT,
        organization_id: ORG,
        complainant_staff_id: opts.complainant ?? COMPLAINANT,
      }),
    },
    employment_case_roles: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'role-1',
        complaint_id: COMPLAINT,
        principal_id: ACTOR,
        role: 'investigator',
        created_at: new Date(),
        revoked_at: null,
      }),
    },
    employment_findings: { findFirst: jest.fn().mockResolvedValue(null) },
    employment_decisions: { findFirst: jest.fn().mockResolvedValue(null) },
    staff: { findFirst: staffFindFirst({ actorStaffId: opts.actorStaffId }) },
    employment_investigations: {
      findFirst: jest
        .fn()
        .mockImplementation(({ where }) =>
          Promise.resolve(where.intent_id ? (opts.replay ?? null) : null),
        ),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: INVESTIGATION, ...data }),
        ),
    },
    employment_complaint_events: {
      findMany: jest
        .fn()
        .mockResolvedValue(opts.priorEvents ?? [{ event_kind: 'routed' }]),
      create: jest.fn().mockResolvedValue({}),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { service: new EmploymentInvestigationService(prisma), tx };
}

function buildRecord(
  opts: {
    actorStaffId?: string | null;
    scopedOk?: boolean;
    replay?: unknown;
  } = {},
) {
  const tx = {
    employment_investigations: {
      findFirst: jest.fn().mockResolvedValue({
        id: INVESTIGATION,
        tenant_id: TENANT,
        organization_id: ORG,
        staff_id: SUBJECT,
        investigator_staff_id: INVESTIGATOR,
      }),
    },
    staff: {
      findFirst: jest.fn().mockImplementation(({ where }) => {
        if (where.user_id !== undefined) {
          const id =
            opts.actorStaffId === undefined ? INVESTIGATOR : opts.actorStaffId;
          return Promise.resolve(id === null ? null : { id });
        }
        return Promise.resolve(
          opts.scopedOk === false
            ? null
            : { id: SUBJECT, organization_id: ORG },
        );
      }),
    },
    employment_evidence_items: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'item-1', ...data }),
        ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { service: new EmploymentEvidenceService(prisma), tx };
}

describe('FR-011 investigations are conflict-checked and evidence stays attributable', () => {
  it('opens an investigation on a routed case and advances the case by one state, with no finding', async () => {
    const { service, tx } = buildOpen();
    await service.open(COMPLAINT, TENANT, SCOPE, openDto(), ACTOR);

    expect(
      tx.employment_investigations.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      complaint_id: COMPLAINT,
      staff_id: SUBJECT,
      investigator_staff_id: INVESTIGATOR,
    });
    expect(tx.employment_complaint_events.create).toHaveBeenCalledTimes(1);
    expect(
      tx.employment_complaint_events.create.mock.calls[0][0].data.event_kind,
    ).toBe('investigation_opened');
  });

  it('refuses to open an investigation on a case that is not routed', async () => {
    const { service, tx } = buildOpen({ priorEvents: [] });
    await expect(
      service.open(COMPLAINT, TENANT, SCOPE, openDto(), ACTOR),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(tx.employment_investigations.create).not.toHaveBeenCalled();
  });

  it('refuses a conflicted investigator: the complainant or the subject', async () => {
    const complainantAsInvestigator = buildOpen({ complainant: INVESTIGATOR });
    await expect(
      complainantAsInvestigator.service.open(
        COMPLAINT,
        TENANT,
        SCOPE,
        openDto(),
        ACTOR,
      ),
    ).rejects.toMatchObject({ response: { code: 'INVESTIGATOR_CONFLICTED' } });

    const subjectAsActor = buildOpen({ actorStaffId: SUBJECT });
    await expect(
      subjectAsActor.service.open(COMPLAINT, TENANT, SCOPE, openDto(), ACTOR),
    ).rejects.toMatchObject({ response: { code: 'INVESTIGATOR_CONFLICTED' } });
    expect(
      subjectAsActor.tx.employment_investigations.create,
    ).not.toHaveBeenCalled();
  });

  it('refuses an investigator or subject outside the complaint school', async () => {
    const { service, tx } = buildOpen();
    tx.staff.findFirst = staffFindFirst({ schoolStaffOk: false });
    await expect(
      service.open(COMPLAINT, TENANT, SCOPE, openDto(), ACTOR),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.employment_investigations.create).not.toHaveBeenCalled();
  });

  it('denies opening from an actor whose school scope does not cover the complaint', async () => {
    const { service, tx } = buildOpen();
    await expect(
      service.open(COMPLAINT, TENANT, OTHER_SCHOOL, openDto(), ACTOR),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.employment_investigations.create).not.toHaveBeenCalled();
  });

  it('replays a same intent to the same investigation and refuses reuse for another', async () => {
    const stored = {
      id: INVESTIGATION,
      complaint_id: COMPLAINT,
      staff_id: SUBJECT,
      investigator_staff_id: INVESTIGATOR,
    };
    const replay = buildOpen({ replay: stored });
    await expect(
      replay.service.open(COMPLAINT, TENANT, SCOPE, openDto(), ACTOR),
    ).resolves.toBe(stored);
    expect(replay.tx.employment_investigations.create).not.toHaveBeenCalled();

    const reuse = buildOpen({ replay: stored });
    await expect(
      reuse.service.open(
        COMPLAINT,
        TENANT,
        SCOPE,
        openDto({
          investigator_staff_id: '38383838-3838-4383-8383-383838383838',
        }),
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('FR-011 evidence items are attributable to the assigned investigator', () => {
  it('records an item with its provenance by the assigned investigator', async () => {
    const { service, tx } = buildRecord();
    await service.record(INVESTIGATION, TENANT, SCOPE, itemDto(), INVESTIGATOR);
    expect(
      tx.employment_evidence_items.create.mock.calls[0][0].data,
    ).toMatchObject({
      investigation_id: INVESTIGATION,
      item_kind: 'evidence',
      evidence_version_ref: 'evidence-v2',
      provenance_ref: 'source-log-9',
      recorded_by: INVESTIGATOR,
    });
  });

  it('records the employee response and accommodation as attributable items too', async () => {
    for (const kind of ['employee_response', 'accommodation'] as const) {
      const { service, tx } = buildRecord();
      await service.record(
        INVESTIGATION,
        TENANT,
        SCOPE,
        itemDto({ item_kind: kind }),
        INVESTIGATOR,
      );
      expect(
        tx.employment_evidence_items.create.mock.calls[0][0].data.item_kind,
      ).toBe(kind);
    }
  });

  it('denies recording from anyone other than the assigned investigator', async () => {
    const { service, tx } = buildRecord({
      actorStaffId: '38383838-3838-4383-8383-383838383838',
    });
    await expect(
      service.record(INVESTIGATION, TENANT, SCOPE, itemDto(), ACTOR),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.employment_evidence_items.create).not.toHaveBeenCalled();
  });

  it('hides an investigation outside the actor school scope as not found', async () => {
    const { service, tx } = buildRecord({ scopedOk: false });
    await expect(
      service.record(
        INVESTIGATION,
        TENANT,
        OTHER_SCHOOL,
        itemDto(),
        INVESTIGATOR,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.employment_evidence_items.create).not.toHaveBeenCalled();
  });
});

describe('the case-event read is bounded by the closed event-kind set', () => {
  it('open reads at most one event per kind (take = kind count)', async () => {
    const { service, tx } = buildOpen();
    await service.open(COMPLAINT, TENANT, SCOPE, openDto(), ACTOR);
    const args = tx.employment_complaint_events.findMany.mock.calls[0][0];
    expect(args.take).toBe(EMPLOYMENT_CASE_EVENT_KINDS.length);
    expect(args.take).toBeGreaterThan(0);
    expect(args.where).toMatchObject({
      tenant_id: TENANT,
      complaint_id: COMPLAINT,
    });
  });
});

describe('feature 16 investigation row (US-16.3)', () => {
  it('feature 16 BP-EMPLOYMENT-INVESTIGATE-001 FR-011: an investigation opens only on a routed case, by a current investigator case-role holder, with a conflict-free investigator inside the school; it records no finding; and every evidence item, the employee response and any accommodation is recorded by the assigned investigator with its version and provenance', async () => {
    // Conflicted actors are refused before any write.
    const conflicted = buildOpen({ complainant: INVESTIGATOR });
    await expect(
      conflicted.service.open(COMPLAINT, TENANT, SCOPE, openDto(), ACTOR),
    ).rejects.toMatchObject({ response: { code: 'INVESTIGATOR_CONFLICTED' } });
    // An allegation alone (case not yet routed) opens nothing.
    const unrouted = buildOpen({ priorEvents: [] });
    await expect(
      unrouted.service.open(COMPLAINT, TENANT, SCOPE, openDto(), ACTOR),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    // Without a current investigator case role the actor cannot open it.
    const noRole = buildOpen();
    noRole.tx.employment_case_roles.findFirst.mockResolvedValue(null);
    await expect(
      noRole.service.open(COMPLAINT, TENANT, SCOPE, openDto(), ACTOR),
    ).rejects.toBeDefined();
    for (const b of [conflicted, unrouted, noRole]) {
      expect(b.tx.employment_investigations.create).not.toHaveBeenCalled();
    }

    // Opened: the case moves one state and no finding exists (findings has no create).
    const { service, tx } = buildOpen();
    await service.open(COMPLAINT, TENANT, SCOPE, openDto(), ACTOR);
    expect(tx.employment_investigations.create).toHaveBeenCalledTimes(1);
    expect(
      tx.employment_complaint_events.create.mock.calls.map(
        (c: any) => c[0].data.event_kind,
      ),
    ).toEqual(['investigation_opened']);

    for (const kind of ['evidence', 'employee_response', 'accommodation']) {
      const rec = buildRecord();
      await rec.service.record(
        INVESTIGATION,
        TENANT,
        SCOPE,
        itemDto({ item_kind: kind }),
        INVESTIGATOR,
      );
      expect(
        rec.tx.employment_evidence_items.create.mock.calls[0][0].data,
      ).toMatchObject({
        item_kind: kind,
        evidence_version_ref: 'evidence-v2',
        provenance_ref: 'source-log-9',
        recorded_by: INVESTIGATOR,
      });
    }
    const stranger = buildRecord({
      actorStaffId: '38383838-3838-4383-8383-383838383838',
    });
    await expect(
      stranger.service.record(INVESTIGATION, TENANT, SCOPE, itemDto(), ACTOR),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(stranger.tx.employment_evidence_items.create).not.toHaveBeenCalled();
  });
});
