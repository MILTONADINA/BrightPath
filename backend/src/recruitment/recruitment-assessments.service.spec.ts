import { randomUUID } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { RecruitmentAccommodationsService } from './recruitment-accommodations.service';
import { RecruitmentAssessmentsService } from './recruitment-assessments.service';
import type {
  RecordRecruitmentAccommodationDto,
  RecordRecruitmentAssessmentDto,
} from './recruitment-assessment.dto';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

// The live grant read under the school lock and the evidence row are proved
// through the routes (recruitment-write-authority and whole-way specs).
jest.mock('./recruitment-live-grant.helper', () => ({
  ...jest.requireActual<object>('./recruitment-live-grant.helper'),
  assertRecruitmentGrantNow: jest.fn(() => Promise.resolve()),
  recruitmentGrantHeldNow: jest.fn(() => Promise.resolve(true)),
}));

// Spec: features/feature-32-recruitment.md FR-005 (interviews use one structured
// criterion set at the same approved version for every interviewer, with
// reasonable accommodations kept separate from protected information).
// Acceptance: BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001. The in-memory store holds
// only the recruitment tables, so a stray write elsewhere fails the test.

const TENANT = 'tenant-1';
const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
const INTERVIEWER_ONE = '5c000000-0000-4000-8000-00000000000c';
const INTERVIEWER_TWO = '5c000000-0000-4000-8000-0000000000d2';
const OUTSIDER = '5c000000-0000-4000-8000-0000000000dd';
const CONFLICTED = '5c000000-0000-4000-8000-0000000000ee';
const REQUISITION = '3e000000-0000-4000-8000-000000000003';
const APPLICATION = '4a000000-0000-4000-8000-000000000001';
const SCORE_ONE_INTENT = '5a1e0000-0000-4000-8000-000000000501';
const SCORE_TWO_INTENT = '5a1e0000-0000-4000-8000-000000000502';
const ACCOMMODATION_INTENT = '5a1e0000-0000-4000-8000-000000000503';
const SECOND_SCORE_INTENT = '5a1e0000-0000-4000-8000-000000000504';
const ACCOMMODATION_NOTE = 'Extra time and a seated interview';
const CRITERIA = ['subject_knowledge', 'lesson_planning'];

type Row = Record<string, unknown>;

function requisition(overrides: Row = {}): Row {
  return {
    id: REQUISITION,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    status: 'published',
    revision: 3,
    essential_criteria: [...CRITERIA],
    reviewer_ids: [INTERVIEWER_ONE, INTERVIEWER_TWO, CONFLICTED],
    conflict_declarations: [CONFLICTED],
    ...overrides,
  };
}

function application(): Row {
  return {
    id: APPLICATION,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    requisition_id: REQUISITION,
    requisition_revision: 3,
    version: 1,
    fields: {},
    status: 'submitted',
  };
}

function createStore() {
  let state = {
    requisitions: [requisition()] as Row[],
    applications: [application()] as Row[],
    assessments: [] as Row[],
    accommodations: [] as Row[],
  };
  const matches = (row: Row, where: Row = {}) =>
    Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (value !== null && typeof value === 'object' && 'in' in value) {
        return (value as { in: unknown[] }).in.includes(row[key]);
      }
      return row[key] === value;
    });
  const uniqueError = () =>
    Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });

  const tables = {
    recruitment_applications: {
      findFirst: async ({ where }: { where: Row }) =>
        state.applications.find((row) => matches(row, where)) ?? null,
    },
    recruitment_requisitions: {
      findFirst: async ({ where }: { where: Row }) =>
        state.requisitions.find((row) => matches(row, where)) ?? null,
    },
    recruitment_assessments: {
      findFirst: async ({ where }: { where: Row }) =>
        state.assessments.find((row) => matches(row, where)) ?? null,
      create: async ({ data }: { data: Row }) => {
        const clash = state.assessments.some(
          (row) =>
            (row.tenant_id === data.tenant_id &&
              row.intent_id === data.intent_id) ||
            (row.tenant_id === data.tenant_id &&
              row.organization_id === data.organization_id &&
              row.application_id === data.application_id &&
              row.interviewer_user_id === data.interviewer_user_id),
        );
        if (clash) throw uniqueError();
        const row: Row = {
          id: randomUUID(),
          recorded_at: new Date('2026-11-10T18:00:00Z'),
          ...data,
        };
        state.assessments.push(row);
        return row;
      },
    },
    recruitment_accommodations: {
      findFirst: async ({ where }: { where: Row }) =>
        state.accommodations.find((row) => matches(row, where)) ?? null,
      create: async ({ data }: { data: Row }) => {
        if (
          state.accommodations.some(
            (row) =>
              row.tenant_id === data.tenant_id &&
              row.intent_id === data.intent_id,
          )
        ) {
          throw uniqueError();
        }
        const row: Row = {
          id: randomUUID(),
          recorded_at: new Date('2026-11-10T18:05:00Z'),
          ...data,
        };
        state.accommodations.push(row);
        return row;
      },
    },
    $transaction: async (cb: (tx: unknown) => Promise<unknown>) => {
      const snapshot = structuredClone(state);
      try {
        return await cb(tables);
      } catch (error) {
        state = snapshot;
        throw error;
      }
    },
  };
  return {
    tables,
    assessments: () => state.assessments,
    accommodations: () => state.accommodations,
  };
}

function setup() {
  const store = createStore();
  // Object.create keeps the real class type; only the methods the services call are own properties.
  const prisma: PrismaService = Object.assign(
    Object.create(PrismaService.prototype),
    store.tables,
  );
  const audit = { logAwait: jest.fn(async () => undefined) };
  const auditService: AuditService = Object.assign(
    Object.create(AuditService.prototype),
    audit,
  );
  const assessments = new RecruitmentAssessmentsService(prisma, auditService);
  const accommodations = new RecruitmentAccommodationsService(
    prisma,
    auditService,
  );
  const actorAs = (userId: string): RequisitionActor => ({
    tenantId: TENANT,
    userId,
    scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
  });
  return { assessments, accommodations, store, audit, actorAs };
}

function scorecard(
  overrides: Partial<RecordRecruitmentAssessmentDto> = {},
): RecordRecruitmentAssessmentDto {
  return {
    intent_id: SCORE_ONE_INTENT,
    criterion_version: 3,
    scores: { subject_knowledge: 4, lesson_planning: 3 },
    notes: 'Clear answers on planning',
    ...overrides,
  };
}

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    return (error as { code?: string }).code ?? 'UNKNOWN';
  }
  throw new Error('expected a refusal');
}

describe('BPA-RECRUITMENT interview scorecards and accommodations (FR-005)', () => {
  it('FR-005 records one scorecard per interviewer, both against the same approved criterion revision', async () => {
    const { assessments, store, audit, actorAs } = setup();

    const first = await assessments.record(
      actorAs(INTERVIEWER_ONE),
      APPLICATION,
      scorecard(),
    );
    const second = await assessments.record(
      actorAs(INTERVIEWER_TWO),
      APPLICATION,
      scorecard({
        intent_id: SCORE_TWO_INTENT,
        scores: { subject_knowledge: 5, lesson_planning: 4 },
        notes: undefined,
      }),
    );

    expect(first.criterion_version).toBe(3);
    expect(second.criterion_version).toBe(3);
    expect(store.assessments()).toHaveLength(2);
    expect(audit.logAwait).toHaveBeenCalledTimes(2);
  });

  it('FR-005 refuses a scorecard against a criterion revision other than the approved one', async () => {
    const { assessments, store, actorAs } = setup();

    const code = await codeOf(
      assessments.record(
        actorAs(INTERVIEWER_ONE),
        APPLICATION,
        scorecard({ criterion_version: 2 }),
      ),
    );

    expect(code).toBe('RECRUITMENT.ASSESSMENT.CRITERION_MISMATCH');
    expect(store.assessments()).toHaveLength(0);
  });

  it('FR-005 refuses a scorecard that does not score every essential criterion', async () => {
    const { assessments, store, actorAs } = setup();

    const code = await codeOf(
      assessments.record(
        actorAs(INTERVIEWER_ONE),
        APPLICATION,
        scorecard({ scores: { subject_knowledge: 4 } }),
      ),
    );

    expect(code).toBe('RECRUITMENT.ASSESSMENT.SCORES_INCOMPLETE');
    expect(store.assessments()).toHaveLength(0);
  });

  it('FR-005 refuses a second scorecard from the same interviewer and keeps the first', async () => {
    const { assessments, store, actorAs } = setup();
    const first = await assessments.record(
      actorAs(INTERVIEWER_ONE),
      APPLICATION,
      scorecard(),
    );

    const code = await codeOf(
      assessments.record(
        actorAs(INTERVIEWER_ONE),
        APPLICATION,
        scorecard({
          intent_id: SECOND_SCORE_INTENT,
          scores: { subject_knowledge: 1, lesson_planning: 1 },
        }),
      ),
    );

    expect(code).toBe('RECRUITMENT.ASSESSMENT.ALREADY_RECORDED');
    expect(store.assessments()).toHaveLength(1);
    expect(store.assessments()[0].id).toBe(first.id);
  });

  it('FR-005 refuses a scorer who is not an interviewer or who is declared conflicted', async () => {
    const { assessments, store, actorAs } = setup();

    const outsider = await codeOf(
      assessments.record(actorAs(OUTSIDER), APPLICATION, scorecard()),
    );
    const conflicted = await codeOf(
      assessments.record(actorAs(CONFLICTED), APPLICATION, scorecard()),
    );

    expect(outsider).toBe('RECRUITMENT.ASSESSMENT.NOT_AUTHORIZED');
    expect(conflicted).toBe('RECRUITMENT.ASSESSMENT.REVIEWER_CONFLICTED');
    expect(store.assessments()).toHaveLength(0);
  });

  it('FR-005 replays a retried scorecard to the same record', async () => {
    const { assessments, store, actorAs } = setup();
    const first = await assessments.record(
      actorAs(INTERVIEWER_ONE),
      APPLICATION,
      scorecard(),
    );

    const replay = await assessments.record(
      actorAs(INTERVIEWER_ONE),
      APPLICATION,
      scorecard(),
    );

    expect(replay.id).toBe(first.id);
    expect(store.assessments()).toHaveLength(1);
  });

  it('FR-005 keeps accommodations out of the scorecard: the note never appears in a scorecard', async () => {
    const { assessments, accommodations, store, actorAs } = setup();
    const accommodation: RecordRecruitmentAccommodationDto = {
      intent_id: ACCOMMODATION_INTENT,
      note: ACCOMMODATION_NOTE,
    };

    const recorded = await accommodations.record(
      actorAs(INTERVIEWER_ONE),
      APPLICATION,
      accommodation,
    );
    const card = await assessments.record(
      actorAs(INTERVIEWER_ONE),
      APPLICATION,
      scorecard(),
    );

    expect(recorded).not.toHaveProperty('note');
    expect(store.accommodations()).toHaveLength(1);
    expect(store.accommodations()[0].note).toBe(ACCOMMODATION_NOTE);
    expect(JSON.stringify(card)).not.toContain(ACCOMMODATION_NOTE);
    expect(store.assessments()[0]).not.toHaveProperty('accommodation');
    expect(store.assessments()[0]).not.toHaveProperty('accommodations');
  });
});

describe('BP-RECRUITMENT-ASSESSMENT-RIGHTS-001 interview proof rows (features/feature-32-recruitment.md)', () => {
  it('BP-RECRUITMENT-ASSESSMENT-RIGHTS-001 FR-005: every interviewer scores the same approved criterion set and version, off-version or partial cards refuse, and the accommodation note stays out of the scorecard', async () => {
    const { assessments, accommodations, store, actorAs } = setup();

    expect(
      await codeOf(
        assessments.record(
          actorAs(INTERVIEWER_ONE),
          APPLICATION,
          scorecard({ criterion_version: 4 }),
        ),
      ),
    ).toBe('RECRUITMENT.ASSESSMENT.CRITERION_MISMATCH');
    expect(
      await codeOf(
        assessments.record(
          actorAs(INTERVIEWER_TWO),
          APPLICATION,
          scorecard({ scores: { lesson_planning: 2 } }),
        ),
      ),
    ).toBe('RECRUITMENT.ASSESSMENT.SCORES_INCOMPLETE');
    expect(store.assessments()).toHaveLength(0);

    await accommodations.record(actorAs(INTERVIEWER_ONE), APPLICATION, {
      intent_id: ACCOMMODATION_INTENT,
      note: ACCOMMODATION_NOTE,
    });
    await assessments.record(
      actorAs(INTERVIEWER_ONE),
      APPLICATION,
      scorecard(),
    );
    await assessments.record(
      actorAs(INTERVIEWER_TWO),
      APPLICATION,
      scorecard({ intent_id: SCORE_TWO_INTENT }),
    );

    const stored = store.assessments();
    expect(stored).toHaveLength(2);
    expect(new Set(stored.map((row) => row.criterion_version))).toEqual(
      new Set([3]),
    );
    for (const row of stored) {
      expect(Object.keys(row.scores as Row).sort()).toEqual(
        [...CRITERIA].sort(),
      );
      expect(JSON.stringify(row)).not.toContain(ACCOMMODATION_NOTE);
    }
    expect(store.accommodations()[0].note).toBe(ACCOMMODATION_NOTE);
  });
});
