import { randomUUID } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { UnverifiedRecruitmentFileContract } from './recruitment-file-contract';
import { RecruitmentApplicationsService } from './recruitment-applications.service';
import type { RequisitionActor } from './recruitment-requisition-model.helper';
import type { SubmitRecruitmentApplicationDto } from './recruitment-application.dto';
import { applicationIntentDigest } from './recruitment-application-model.helper';

// The live grant read under the school lock and the evidence row are proved
// through the routes (recruitment-write-authority and whole-way specs).
jest.mock('./recruitment-live-grant.helper', () => ({
  ...jest.requireActual<object>('./recruitment-live-grant.helper'),
  assertRecruitmentGrantNow: jest.fn(() => Promise.resolve()),
  recruitmentGrantHeldNow: jest.fn(() => Promise.resolve(true)),
}));

// Spec: features/feature-32-recruitment.md FR-011 (allowlisted fields only),
// FR-012 (one durable application identity per intent; contacts never merge
// people) and FR-014 (submission creates no account, employee, offer, payee,
// role or message). Acceptance: BP-RECRUITMENT-DATA-MINIMIZATION-AC-001 and
// AC-002. The in-memory store implements only the recruitment tables, so a stray
// write to any other table (accounts, user_roles, offers, payees) fails loudly.

const TENANT = 'tenant-1';
const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '0b000000-0000-4000-8000-00000000000b';
const ACTOR = '5c000000-0000-4000-8000-00000000000c';
const REQUISITION = '3e000000-0000-4000-8000-000000000003';
const DRAFT_REQUISITION = '3e000000-0000-4000-8000-000000000004';
const OTHER_SCHOOL_REQUISITION = '3e000000-0000-4000-8000-000000000005';
const SUBMIT_INTENT = '5a1e0000-0000-4000-8000-000000000201';
const OTHER_INTENT = '5a1e0000-0000-4000-8000-000000000202';
const SECOND_INTENT = '5a1e0000-0000-4000-8000-000000000203';

type Row = Record<string, unknown>;

const MINIMUM_FIELDS = {
  full_name: 'Applicant One',
  contact_email: 'applicant.one@example.test',
  qualifications: 'Diploma in Education',
  availability: 'Immediately',
};

function submission(overrides: Partial<SubmitRecruitmentApplicationDto> = {}) {
  return {
    intent_id: SUBMIT_INTENT,
    fields: { ...MINIMUM_FIELDS },
    ...overrides,
  } as SubmitRecruitmentApplicationDto;
}

function requisition(overrides: Row = {}): Row {
  return {
    id: REQUISITION,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    status: 'published',
    revision: 3,
    ...overrides,
  };
}

function createStore(requisitions: Row[] = [requisition()]) {
  let state = {
    requisitions,
    applications: [] as Row[],
    intents: [] as Row[],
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
    recruitment_requisitions: {
      findFirst: async ({ where }: { where: Row }) =>
        state.requisitions.find((row) => matches(row, where)) ?? null,
    },
    recruitment_applications: {
      findFirst: async ({ where }: { where: Row }) =>
        state.applications.find((row) => matches(row, where)) ?? null,
      count: async ({ where }: { where: Row }) =>
        state.applications.filter((row) => matches(row, where)).length,
      create: async ({ data }: { data: Row }) => {
        const row: Row = {
          id: randomUUID(),
          status: 'submitted',
          version: 1,
          duplicate_review_flag: false,
          contact_hash: null,
          submitted_at: new Date('2026-11-10T16:00:00Z'),
          ...data,
        };
        state.applications.push(row);
        return row;
      },
    },
    recruitment_application_intents: {
      findFirst: async ({ where }: { where: Row }) =>
        state.intents.find((row) => matches(row, where)) ?? null,
      create: async ({ data }: { data: Row }) => {
        if (
          state.intents.some(
            (row) =>
              row.tenant_id === data.tenant_id &&
              row.intent_id === data.intent_id,
          )
        ) {
          throw uniqueError();
        }
        state.intents.push({ id: randomUUID(), ...data });
        return data;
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
    applications: () => state.applications,
    intents: () => state.intents,
  };
}

function setup(
  requisitions?: Row[],
  actorOverrides: Partial<RequisitionActor> = {},
) {
  const store = createStore(requisitions);
  // Object.create keeps the real class type; only the methods the service calls are own properties.
  const prisma: PrismaService = Object.assign(
    Object.create(PrismaService.prototype),
    store.tables,
  );
  const audit = { logAwait: jest.fn(async () => undefined) };
  const auditService: AuditService = Object.assign(
    Object.create(AuditService.prototype),
    audit,
  );
  const service = new RecruitmentApplicationsService(
    prisma,
    auditService,
    new UnverifiedRecruitmentFileContract(),
  );
  const actor: RequisitionActor = {
    tenantId: TENANT,
    userId: ACTOR,
    scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
    ...actorOverrides,
  };
  return { service, store, audit, actor };
}

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    return (error as { code?: string }).code ?? 'UNKNOWN';
  }
  throw new Error('expected a refusal');
}

describe('BPA-RECRUITMENT applications (FR-014 submission side effects)', () => {
  it('FR-014 records one application with its intent and audit row and no other write', async () => {
    const { service, store, audit, actor } = setup();

    const created = await service.submit(actor, REQUISITION, submission());

    expect(created.requisition_id).toBe(REQUISITION);
    expect(created.requisition_revision).toBe(3);
    expect(created.duplicate_review_flag).toBe(false);
    expect(store.applications()).toHaveLength(1);
    expect(store.intents()).toHaveLength(1);
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
    expect(audit.logAwait.mock.calls[0][0]).toMatchObject({
      action: 'CREATE',
      resourceType: 'recruitment_application',
      resourceId: created.id,
    });
  });

  it('FR-014 refuses a protected-trait field before anything is persisted', async () => {
    const { service, store, audit, actor } = setup();

    const code = await codeOf(
      service.submit(
        actor,
        REQUISITION,
        submission({ fields: { ...MINIMUM_FIELDS, religion: 'redacted' } }),
      ),
    );

    expect(code).toBe('RECRUITMENT.APPLICATION.FIELD_NOT_PERMITTED');
    expect(store.applications()).toHaveLength(0);
    expect(store.intents()).toHaveLength(0);
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-014 replays the same intent to the same application without a second row', async () => {
    const { service, store, audit, actor } = setup();

    const first = await service.submit(actor, REQUISITION, submission());
    const replay = await service.submit(actor, REQUISITION, submission());

    expect(replay.id).toBe(first.id);
    expect(store.applications()).toHaveLength(1);
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
  });

  it('FR-014 refuses an intent reused for different fields with a replay mismatch', async () => {
    const { service, store, actor } = setup();
    await service.submit(actor, REQUISITION, submission());

    const code = await codeOf(
      service.submit(
        actor,
        REQUISITION,
        submission({
          fields: { ...MINIMUM_FIELDS, full_name: 'Someone Else' },
        }),
      ),
    );

    expect(code).toBe('RECRUITMENT.APPLICATION.REPLAY_MISMATCH');
    expect(store.applications()).toHaveLength(1);
  });

  it('FR-014 refuses a draft or superseded requisition and persists nothing', async () => {
    const { service, store, actor } = setup([
      requisition({ id: DRAFT_REQUISITION, status: 'draft' }),
    ]);

    const code = await codeOf(
      service.submit(
        actor,
        DRAFT_REQUISITION,
        submission({ intent_id: OTHER_INTENT }),
      ),
    );

    expect(code).toBe('RECRUITMENT.REQUISITION.NOT_PUBLISHED');
    expect(store.applications()).toHaveLength(0);
    expect(store.intents()).toHaveLength(0);
  });

  it('FR-014 answers a requisition outside the actor school as not found, without a write', async () => {
    const { service, store, actor } = setup([
      requisition({ id: OTHER_SCHOOL_REQUISITION, organization_id: SCHOOL_B }),
    ]);

    const code = await codeOf(
      service.submit(
        actor,
        OTHER_SCHOOL_REQUISITION,
        submission({ intent_id: SECOND_INTENT }),
      ),
    );

    expect(code).toBe('RESOURCE.NOT_FOUND');
    expect(store.applications()).toHaveLength(0);
  });

  it('FR-012 flags a matching contact for review and never merges the two applicants', async () => {
    const { service, store, actor } = setup();
    const first = await service.submit(actor, REQUISITION, submission());

    const second = await service.submit(
      actor,
      REQUISITION,
      submission({ intent_id: SECOND_INTENT }),
    );

    expect(second.id).not.toBe(first.id);
    expect(second.duplicate_review_flag).toBe(true);
    expect(store.applications()).toHaveLength(2);
  });

  it('replays the winning application when the intent insert loses the unique race', async () => {
    const { actor } = setup();
    const fields = { ...MINIMUM_FIELDS };
    const digest = applicationIntentDigest(REQUISITION, fields);
    const row = {
      id: 'app-race',
      requisition_id: REQUISITION,
      requisition_revision: 3,
      version: 1,
      fields,
      duplicate_review_flag: false,
      status: 'submitted',
      submitted_at: new Date('2026-11-10T16:00:00.000Z'),
      withdrawn_at: null,
    };
    const prisma = {
      $transaction: jest
        .fn()
        .mockRejectedValueOnce(
          Object.assign(new Error('unique'), { code: 'P2002' }),
        )
        .mockImplementation(function (
          this: unknown,
          work: (tx: unknown) => unknown,
        ) {
          return work(this);
        }),
      recruitment_application_intents: {
        findFirst: jest.fn().mockResolvedValue({
          digest,
          application_id: row.id,
          actor_user_id: actor.userId,
        }),
      },
      recruitment_applications: { findFirst: jest.fn().mockResolvedValue(row) },
    };
    const service = new RecruitmentApplicationsService(
      prisma as never,
      { logAwait: jest.fn() } as never,
      new UnverifiedRecruitmentFileContract(),
    );
    const out = await service.submit(actor, REQUISITION, submission());
    expect(out.id).toBe('app-race');
    expect(prisma.recruitment_applications.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: TENANT, id: 'app-race' }),
      }),
    );
  });
});

describe('BP-RECRUITMENT-DATA-MINIMIZATION-001 intake proof rows (features/feature-32-recruitment.md)', () => {
  it('BP-RECRUITMENT-DATA-MINIMIZATION-001 FR-011: every protected-trait key and any unexpected key is refused, and a permitted application is a version-1 record against the published requisition revision', async () => {
    const protectedKeys = [
      'photograph',
      'religion',
      'ethnicity',
      'age',
      'date_of_birth',
      'health_status',
      'disability',
      'marital_status',
      'criminal_history',
      'social_media',
      'credit_score',
      'unexpected_extra_field',
    ];
    const { service, store, audit, actor } = setup();
    for (const key of protectedKeys) {
      const code = await codeOf(
        service.submit(
          actor,
          REQUISITION,
          submission({ fields: { ...MINIMUM_FIELDS, [key]: 'x' } }),
        ),
      );
      expect(code).toBe('RECRUITMENT.APPLICATION.FIELD_NOT_PERMITTED');
    }
    expect(store.applications()).toHaveLength(0);
    expect(audit.logAwait).not.toHaveBeenCalled();

    const created = await service.submit(actor, REQUISITION, submission());
    expect(created).toMatchObject({
      version: 1,
      requisition_id: REQUISITION,
      requisition_revision: 3,
    });
    expect(store.applications()[0].fields).toEqual(MINIMUM_FIELDS);
  });

  it('BP-RECRUITMENT-DATA-MINIMIZATION-001 FR-012: the lost-response replay keeps one identity, a matching contact is flagged not merged, and a stale requisition refuses typed without exposing another applicant', async () => {
    const { service, store, actor } = setup([
      requisition(),
      requisition({
        id: DRAFT_REQUISITION,
        status: 'superseded',
      }),
    ]);
    const first = await service.submit(actor, REQUISITION, submission());
    const replay = await service.submit(actor, REQUISITION, submission());
    expect(replay.id).toBe(first.id);
    expect(store.applications()).toHaveLength(1);

    const twin = await service.submit(
      actor,
      REQUISITION,
      submission({ intent_id: OTHER_INTENT }),
    );
    expect(twin.id).not.toBe(first.id);
    expect(twin.duplicate_review_flag).toBe(true);
    expect(store.applications().map((row) => row.id)).toEqual([
      first.id,
      twin.id,
    ]);

    let refusal: unknown;
    try {
      await service.submit(
        actor,
        DRAFT_REQUISITION,
        submission({ intent_id: SECOND_INTENT }),
      );
    } catch (error) {
      refusal = error;
    }
    expect((refusal as { code?: string }).code).toBe(
      'RECRUITMENT.REQUISITION.NOT_PUBLISHED',
    );
    expect(JSON.stringify(refusal)).not.toContain(first.id);
    expect(store.applications()).toHaveLength(2);
  });

  it('BP-RECRUITMENT-DATA-MINIMIZATION-001 FR-014: submission writes only the application, its intent and one audit row, and sends no communication', async () => {
    const { service, store, audit, actor } = setup();
    const writes: string[] = [];
    const tables = store.tables as unknown as Record<string, unknown>;
    expect(Object.keys(tables).sort()).toEqual([
      '$transaction',
      'recruitment_application_intents',
      'recruitment_applications',
      'recruitment_requisitions',
    ]);

    await service.submit(actor, REQUISITION, submission());

    writes.push(
      ...store.applications().map(() => 'application'),
      ...store.intents().map(() => 'intent'),
    );
    expect(writes.sort()).toEqual(['application', 'intent']);
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
    expect(audit.logAwait.mock.calls[0][0]).toMatchObject({
      resourceType: 'recruitment_application',
    });
    expect(
      Object.keys(store.applications()[0]).filter((key) =>
        /offer|employee|payee|role|account|admission|notif/i.test(key),
      ),
    ).toEqual([]);
  });
});
