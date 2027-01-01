import { randomUUID } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { RequisitionActor } from './recruitment-requisition-model.helper';
import { SUPERSESSION_SIDE_EFFECTS } from './recruitment-policy.helper';
import { RecruitmentRequisitionsService } from './recruitment-requisitions.service';

// The live grant re-read and the second-person rule are proved through the routes
// in recruitment-second-person.route.http.spec.ts; this file is about the rest.
jest.mock('./recruitment-live-grant.helper', () => ({
  assertRecruitmentGrantNow: jest.fn(),
  refuseOwnRecord: jest.fn(),
  refuseOwnRequisition: jest.fn(),
}));

// Spec: features/feature-32-recruitment.md (FR-007..FR-009; BP-RECRUITMENT-CRITERIA-AC-001/002).
// The fake store below implements only the recruitment tables and the
// transaction rollback the real database gives, so any stray write to another
// table would fail the test instead of passing silently.

const TENANT = 'tenant-1';
const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '0b000000-0000-4000-8000-00000000000b';
const ACTOR = '5c000000-0000-4000-8000-00000000000c';
const REVIEWER = '9e000000-0000-4000-8000-00000000000e';
const REQUISITION = '3e000000-0000-4000-8000-000000000003';
const REQUISITION_ROOT = '4e000000-0000-4000-8000-000000000004';
const CREATE_INTENT = '5a1e0000-0000-4000-8000-000000000001';
const EDIT_INTENT = '5a1e0000-0000-4000-8000-000000000002';
const PUBLISH_INTENT = '5a1e0000-0000-4000-8000-000000000003';
const OTHER_INTENT = '5a1e0000-0000-4000-8000-000000000004';
const SUPERSEDE_INTENT = '5a1e0000-0000-4000-8000-000000000005';

type Row = Record<string, unknown>;

function completeRequisition(overrides: Partial<Row> = {}): Row {
  return {
    id: REQUISITION,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    requisition_key: REQUISITION_ROOT,
    version_no: 1,
    revision: 1,
    status: 'draft',
    purpose: 'Form teacher for grade 4',
    essential_criteria: ['Teaching certificate'],
    location: 'Main campus',
    terms_ref: 'terms-2026-v1',
    compensation_min: '1200.00',
    compensation_max: '1500.00',
    currency: 'KES',
    reviewer_ids: [REVIEWER],
    conflict_declarations: [],
    outreach_channels: ['school-website'],
    policy_version_no: 7,
    published_by_user_id: null,
    published_at: null,
    ...overrides,
  };
}

interface Seed {
  requisitions?: Row[];
  policies?: Array<{
    tenant_id: string;
    organization_id: string;
    version_no: number;
    status: string;
  }>;
}

/** In-memory tables with the Prisma calls the service makes; transactions roll back on throw. */
function createStore(seed: Seed) {
  let state = {
    requisitions: seed.requisitions ?? [completeRequisition()],
    policies: seed.policies ?? [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        version_no: 7,
        status: 'published',
      },
    ],
    intents: [] as Array<Record<string, unknown>>,
  };
  const matches = (
    row: Record<string, unknown>,
    where: Record<string, unknown> = {},
  ) =>
    Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (value !== null && typeof value === 'object' && 'in' in value) {
        return (value as { in: unknown[] }).in.includes(row[key]);
      }
      return row[key] === value;
    });
  const duplicate = (
    rows: Array<Record<string, unknown>>,
    data: Record<string, unknown>,
    keys: string[],
  ) => rows.some((row) => keys.every((key) => row[key] === data[key]));
  const uniqueError = () =>
    Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });

  const tables = {
    recruitment_policy_versions: {
      findFirst: async ({ where }: { where: Record<string, unknown> }) =>
        state.policies
          .filter((row) => matches(row, where))
          .sort((a, b) => b.version_no - a.version_no)[0] ?? null,
    },
    recruitment_requisitions: {
      findFirst: async ({ where }: { where: Record<string, unknown> }) =>
        state.requisitions.find((row) => matches(row, where)) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        if (
          duplicate(state.requisitions, data, [
            'tenant_id',
            'organization_id',
            'requisition_key',
            'version_no',
          ])
        ) {
          throw uniqueError();
        }
        const row: Row = {
          id: randomUUID(),
          published_by_user_id: null,
          published_at: null,
          policy_version_no: null,
          ...data,
        };
        state.requisitions.push(row);
        return row;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        const hits = state.requisitions.filter((row) => matches(row, where));
        for (const hit of hits) Object.assign(hit, data);
        return { count: hits.length };
      },
    },
    recruitment_operation_intents: {
      findFirst: async ({ where }: { where: Record<string, unknown> }) =>
        state.intents.find((row) => matches(row, where)) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        if (duplicate(state.intents, data, ['tenant_id', 'intent_id']))
          throw uniqueError();
        state.intents.push({ ...data });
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
    requisitions: () => state.requisitions,
    intents: () => state.intents,
    policies: () => state.policies,
  };
}

function setup(
  seed: Seed = {},
  actorOverrides: Partial<RequisitionActor> = {},
) {
  const store = createStore(seed);
  // Object.create keeps the real class type without a cast; only the methods the service calls are own properties.
  const prisma: PrismaService = Object.assign(
    Object.create(PrismaService.prototype),
    store.tables,
  );
  const audit = { logAwait: jest.fn(async () => undefined) };
  const auditService: AuditService = Object.assign(
    Object.create(AuditService.prototype),
    audit,
  );
  const service = new RecruitmentRequisitionsService(prisma, auditService);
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
    if (error instanceof DomainException) return error.code;
    throw error;
  }
  throw new Error('expected a refusal');
}

describe('BPA-RECRUITMENT requisitions (features/feature-32-recruitment.md)', () => {
  describe('FR-009: stale review and pre-publication refusal', () => {
    it('FR-009: refuses publication of an incomplete draft and writes nothing', async () => {
      const { service, store, audit, actor } = setup({
        requisitions: [completeRequisition({ compensation_min: null })],
      });

      const code = await codeOf(
        service.publish(actor, REQUISITION, {
          intent_id: PUBLISH_INTENT,
          reviewed_revision: 1,
        }),
      );

      expect(code).toBe(ErrorCode.RECRUITMENT_REQUISITION_INCOMPLETE);
      expect(store.requisitions()[0].status).toBe('draft');
      expect(store.intents()).toHaveLength(0);
      expect(audit.logAwait).not.toHaveBeenCalled();
    });

    it('FR-009: refuses publication while no school policy is approved (no default is invented)', async () => {
      const { service, store, actor } = setup({
        requisitions: [completeRequisition({ policy_version_no: null })],
        policies: [],
      });

      const code = await codeOf(
        service.publish(actor, REQUISITION, {
          intent_id: PUBLISH_INTENT,
          reviewed_revision: 1,
        }),
      );

      expect(code).toBe(
        ErrorCode.RECRUITMENT_REQUISITION_POLICY_NOT_CONFIGURED,
      );
      expect(store.requisitions()[0].status).toBe('draft');
    });

    it('FR-008: a policy that is only a draft is not an approved policy, so publication still refuses', async () => {
      const { service, store, actor } = setup({
        requisitions: [completeRequisition({ policy_version_no: null })],
        policies: [
          {
            tenant_id: TENANT,
            organization_id: SCHOOL_A,
            version_no: 1,
            status: 'draft',
          },
        ],
      });

      const code = await codeOf(
        service.publish(actor, REQUISITION, {
          intent_id: PUBLISH_INTENT,
          reviewed_revision: 1,
        }),
      );

      expect(code).toBe(
        ErrorCode.RECRUITMENT_REQUISITION_POLICY_NOT_CONFIGURED,
      );
      expect(store.requisitions()[0].status).toBe('draft');
    });

    it('FR-009: an edit invalidates the earlier review, so the stale revision cannot publish', async () => {
      const { service, store, actor } = setup();

      const edited = await service.edit(actor, REQUISITION, {
        intent_id: EDIT_INTENT,
        expected_revision: 1,
        location: 'Annex campus',
      });
      expect(edited.revision).toBe(2);

      const stale = await codeOf(
        service.publish(actor, REQUISITION, {
          intent_id: PUBLISH_INTENT,
          reviewed_revision: 1,
        }),
      );
      expect(stale).toBe(ErrorCode.RECRUITMENT_REQUISITION_STALE_DRAFT);
      expect(store.requisitions()[0].status).toBe('draft');

      const published = await service.publish(actor, REQUISITION, {
        intent_id: PUBLISH_INTENT,
        reviewed_revision: 2,
      });
      expect(published.status).toBe('published');
      expect(published.location).toBe('Annex campus');
    });

    it('FR-009: an edit with a stale expected revision is refused and the draft is unchanged', async () => {
      const { service, store, actor } = setup({
        requisitions: [completeRequisition({ revision: 3 })],
      });

      const code = await codeOf(
        service.edit(actor, REQUISITION, {
          intent_id: EDIT_INTENT,
          expected_revision: 2,
          location: 'Elsewhere',
        }),
      );

      expect(code).toBe(ErrorCode.RECRUITMENT_REQUISITION_STALE_DRAFT);
      expect(store.requisitions()[0].location).toBe('Main campus');
      expect(store.intents()).toHaveLength(0);
    });

    it('FR-009: a conflicted actor cannot publish a requisition on which they are declared conflicted', async () => {
      const { service, store, actor } = setup({
        requisitions: [completeRequisition({ conflict_declarations: [ACTOR] })],
      });

      const code = await codeOf(
        service.publish(actor, REQUISITION, {
          intent_id: PUBLISH_INTENT,
          reviewed_revision: 1,
        }),
      );

      expect(code).toBe(ErrorCode.RECRUITMENT_REQUISITION_ACTOR_CONFLICTED);
      expect(store.requisitions()[0].status).toBe('draft');
    });

    it('FR-009: a requisition of another school is not disclosed (404) and cannot be published', async () => {
      const { service, store } = setup();
      const otherSchool = {
        tenantId: TENANT,
        userId: ACTOR,
        scope: { tenantWide: false, organizationIds: [SCHOOL_B] },
      };

      const code = await codeOf(
        service.publish(otherSchool, REQUISITION, {
          intent_id: PUBLISH_INTENT,
          reviewed_revision: 1,
        }),
      );

      expect(code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
      expect(store.requisitions()[0].status).toBe('draft');
    });

    it('FR-009: a requisition cannot be created for a school outside the actor scope', async () => {
      const { service, store, actor } = setup();

      const code = await codeOf(
        service.create(actor, {
          intent_id: CREATE_INTENT,
          organization_id: SCHOOL_B,
          purpose: 'Form teacher',
        }),
      );

      expect(code).toBe(ErrorCode.RECRUITMENT_REQUISITION_SCOPE_MISMATCH);
      expect(store.requisitions()).toHaveLength(1);
    });

    it('FR-009: a policy approved after the draft was checked makes the draft stale before publication', async () => {
      const { service, store, actor } = setup({
        requisitions: [completeRequisition({ policy_version_no: 7 })],
        policies: [
          {
            tenant_id: TENANT,
            organization_id: SCHOOL_A,
            version_no: 7,
            status: 'published',
          },
          {
            tenant_id: TENANT,
            organization_id: SCHOOL_A,
            version_no: 8,
            status: 'published',
          },
        ],
      });

      const code = await codeOf(
        service.publish(actor, REQUISITION, {
          intent_id: PUBLISH_INTENT,
          reviewed_revision: 1,
        }),
      );

      expect(code).toBe(ErrorCode.RECRUITMENT_REQUISITION_STALE_DRAFT);
      expect(store.requisitions()[0].status).toBe('draft');
    });

    it('FR-009: a compensation minimum above the maximum is refused on edit', async () => {
      const { service, actor } = setup();

      const code = await codeOf(
        service.edit(actor, REQUISITION, {
          intent_id: EDIT_INTENT,
          expected_revision: 1,
          compensation_min: '2000.00',
          compensation_max: '1500.00',
        }),
      );

      expect(code).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
    });

    it('FR-009: a complete reviewed draft publishes once; a lost-response replay returns the same publication', async () => {
      const { service, store, audit, actor } = setup();

      const first = await service.publish(actor, REQUISITION, {
        intent_id: PUBLISH_INTENT,
        reviewed_revision: 1,
      });
      expect(first.status).toBe('published');
      expect(store.requisitions()[0].published_by_user_id).toBe(ACTOR);
      const auditAfterFirst = audit.logAwait.mock.calls.length;

      const replay = await service.publish(actor, REQUISITION, {
        intent_id: PUBLISH_INTENT,
        reviewed_revision: 1,
      });
      expect(replay.id).toBe(first.id);
      expect(replay.status).toBe('published');
      expect(audit.logAwait.mock.calls.length).toBe(auditAfterFirst);

      const code = await codeOf(
        service.publish(actor, REQUISITION, {
          intent_id: OTHER_INTENT,
          reviewed_revision: 1,
        }),
      );
      expect(code).toBe(ErrorCode.RECRUITMENT_REQUISITION_NOT_DRAFT);
    });

    it('FR-009: reusing a publish intent for a different request is an intent conflict', async () => {
      const { service, actor } = setup();
      await service.publish(actor, REQUISITION, {
        intent_id: PUBLISH_INTENT,
        reviewed_revision: 1,
      });
      const code = await codeOf(
        service.publish(actor, REQUISITION, {
          intent_id: PUBLISH_INTENT,
          reviewed_revision: 2,
        }),
      );
      expect(code).toBe(ErrorCode.RECRUITMENT_INTENT_CONFLICT);
    });
  });

  describe('FR-010: supersession retains the prior version and sends nothing', () => {
    const published = () =>
      completeRequisition({
        status: 'published',
        published_by_user_id: ACTOR,
        published_at: new Date('2026-10-01T00:00:00.000Z'),
      });

    it('FR-010: supersession retains the prior version and publishes exactly one successor', async () => {
      const { service, store, actor } = setup({ requisitions: [published()] });

      const successor = await service.supersede(actor, REQUISITION, {
        intent_id: SUPERSEDE_INTENT,
        location: 'Annex campus',
      });

      expect(successor.status).toBe('published');
      expect(successor.version_no).toBe(2);
      expect(successor.requisition_key).toBe(
        store.requisitions()[0].requisition_key,
      );
      const [prior, next] = store.requisitions();
      expect(prior.status).toBe('superseded');
      expect(prior.location).toBe('Main campus');
      expect(next.location).toBe('Annex campus');
      expect(
        store.requisitions().filter((row) => row.status === 'published'),
      ).toHaveLength(1);
    });

    it('FR-010: supersession submits no applications, decides no applicants and dispatches no outreach', async () => {
      const { service, audit, actor } = setup({ requisitions: [published()] });

      await service.supersede(actor, REQUISITION, {
        intent_id: SUPERSEDE_INTENT,
      });

      expect(SUPERSESSION_SIDE_EFFECTS).toEqual({
        submitsApplications: false,
        decidesApplicants: false,
        dispatchesOutreach: false,
      });
      // Only the requisition's own audit rows: no application, decision or outreach resource.
      const resourceTypes = audit.logAwait.mock.calls.map(
        (call) => (call[0] as { resourceType: string }).resourceType,
      );
      expect(resourceTypes).toEqual([
        'recruitment_requisition',
        'recruitment_requisition',
      ]);
    });

    it('FR-010: only a published version can be superseded; a draft is refused and nothing is written', async () => {
      const { service, store, actor } = setup();

      const code = await codeOf(
        service.supersede(actor, REQUISITION, { intent_id: SUPERSEDE_INTENT }),
      );

      expect(code).toBe(ErrorCode.RECRUITMENT_REQUISITION_NOT_PUBLISHED);
      expect(store.requisitions()).toHaveLength(1);
      expect(store.requisitions()[0].status).toBe('draft');
    });

    it('FR-010: an incomplete successor is refused and the published version stays published', async () => {
      const { service, store, actor } = setup({ requisitions: [published()] });

      const code = await codeOf(
        service.supersede(actor, REQUISITION, {
          intent_id: SUPERSEDE_INTENT,
          essential_criteria: [],
        }),
      );

      expect(code).toBe(ErrorCode.RECRUITMENT_REQUISITION_INCOMPLETE);
      expect(store.requisitions()).toHaveLength(1);
      expect(store.requisitions()[0].status).toBe('published');
    });

    it('FR-010: a superseded version cannot be superseded again', async () => {
      const { service, store, actor } = setup({ requisitions: [published()] });
      await service.supersede(actor, REQUISITION, {
        intent_id: SUPERSEDE_INTENT,
      });

      const code = await codeOf(
        service.supersede(actor, REQUISITION, { intent_id: OTHER_INTENT }),
      );

      expect(code).toBe(ErrorCode.RECRUITMENT_REQUISITION_NOT_PUBLISHED);
      expect(store.requisitions()).toHaveLength(2);
    });

    it('FR-010: a lost-response replay of the supersession returns the same successor', async () => {
      const { service, store, actor } = setup({ requisitions: [published()] });
      const first = await service.supersede(actor, REQUISITION, {
        intent_id: SUPERSEDE_INTENT,
      });

      const replay = await service.supersede(actor, REQUISITION, {
        intent_id: SUPERSEDE_INTENT,
      });

      expect(replay.id).toBe(first.id);
      expect(store.requisitions()).toHaveLength(2);
    });

    it('FR-010: a requisition of another school cannot be superseded and is not disclosed', async () => {
      const { service, store } = setup({ requisitions: [published()] });
      const otherSchool = {
        tenantId: TENANT,
        userId: ACTOR,
        scope: { tenantWide: false, organizationIds: [SCHOOL_B] },
      };

      const code = await codeOf(
        service.supersede(otherSchool, REQUISITION, {
          intent_id: SUPERSEDE_INTENT,
        }),
      );

      expect(code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
      expect(store.requisitions()).toHaveLength(1);
    });
  });
});

describe('BP-RECRUITMENT-CRITERIA-001 requisition proof rows (features/feature-32-recruitment.md)', () => {
  const publishedRow = () =>
    completeRequisition({
      status: 'published',
      published_by_user_id: ACTOR,
      published_at: new Date('2026-10-01T00:00:00.000Z'),
    });

  it('BP-RECRUITMENT-CRITERIA-001 FR-007: each missing required element refuses publication and the complete versioned record publishes', async () => {
    const gaps: Array<Partial<Row>> = [
      { purpose: null },
      { essential_criteria: [] },
      { location: null },
      { terms_ref: null },
      { compensation_max: null },
      { currency: null },
      { reviewer_ids: [] },
      { outreach_channels: [] },
    ];
    for (const gap of gaps) {
      const { service, store, actor } = setup({
        requisitions: [completeRequisition(gap)],
      });
      const code = await codeOf(
        service.publish(actor, REQUISITION, {
          intent_id: PUBLISH_INTENT,
          reviewed_revision: 1,
        }),
      );
      expect(code).toBe(ErrorCode.RECRUITMENT_REQUISITION_INCOMPLETE);
      expect(store.requisitions()[0].status).toBe('draft');
    }

    const { service, actor } = setup();
    const published = await service.publish(actor, REQUISITION, {
      intent_id: PUBLISH_INTENT,
      reviewed_revision: 1,
    });
    expect(published).toMatchObject({
      status: 'published',
      version_no: 1,
      purpose: 'Form teacher for grade 4',
      essential_criteria: ['Teaching certificate'],
      compensation_min: '1200.00',
      compensation_max: '1500.00',
      outreach_channels: ['school-website'],
    });
  });

  it('BP-RECRUITMENT-CRITERIA-001 FR-008: an actor outside the employer school cannot publish or supersede; the in-scope actor publishes once with attribution and replay resolves to it', async () => {
    const outsider = {
      tenantId: TENANT,
      userId: ACTOR,
      scope: { tenantWide: false, organizationIds: [SCHOOL_B] },
    };
    const draft = setup();
    expect(
      await codeOf(
        draft.service.publish(outsider, REQUISITION, {
          intent_id: PUBLISH_INTENT,
          reviewed_revision: 1,
        }),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(draft.store.requisitions()[0].status).toBe('draft');
    expect(draft.store.intents()).toHaveLength(0);

    const live = setup({ requisitions: [publishedRow()] });
    expect(
      await codeOf(
        live.service.supersede(outsider, REQUISITION, {
          intent_id: SUPERSEDE_INTENT,
        }),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(live.store.requisitions()).toHaveLength(1);

    const first = await draft.service.publish(draft.actor, REQUISITION, {
      intent_id: PUBLISH_INTENT,
      reviewed_revision: 1,
    });
    const replay = await draft.service.publish(draft.actor, REQUISITION, {
      intent_id: PUBLISH_INTENT,
      reviewed_revision: 1,
    });
    expect(replay.id).toBe(first.id);
    expect(replay.published_by_user_id).toBe(ACTOR);
    expect(draft.store.intents()).toHaveLength(1);
    expect(draft.audit.logAwait).toHaveBeenCalledTimes(1);
  });

  it('BP-RECRUITMENT-CRITERIA-001 FR-009: an edit bumps the revision and stales the earlier review; a conflicted actor and a newer policy both refuse before publication', async () => {
    const edited = setup();
    const after = await edited.service.edit(edited.actor, REQUISITION, {
      intent_id: EDIT_INTENT,
      expected_revision: 1,
      terms_ref: 'terms-2026-v2',
    });
    expect(after.revision).toBe(2);
    expect(
      await codeOf(
        edited.service.publish(edited.actor, REQUISITION, {
          intent_id: PUBLISH_INTENT,
          reviewed_revision: 1,
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_REQUISITION_STALE_DRAFT);
    expect(edited.store.requisitions()[0].status).toBe('draft');

    const conflicted = setup({
      requisitions: [completeRequisition({ conflict_declarations: [ACTOR] })],
    });
    expect(
      await codeOf(
        conflicted.service.publish(conflicted.actor, REQUISITION, {
          intent_id: PUBLISH_INTENT,
          reviewed_revision: 1,
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_REQUISITION_ACTOR_CONFLICTED);

    const stalePolicy = setup({
      policies: [
        {
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          version_no: 8,
          status: 'published',
        },
      ],
    });
    expect(
      await codeOf(
        stalePolicy.service.publish(stalePolicy.actor, REQUISITION, {
          intent_id: PUBLISH_INTENT,
          reviewed_revision: 1,
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_REQUISITION_STALE_DRAFT);
    expect(stalePolicy.store.requisitions()[0].status).toBe('draft');
  });

  it('BP-RECRUITMENT-CRITERIA-001 FR-010: supersession keeps the prior version and writes only requisition rows, with no applications, decisions or outreach', async () => {
    const { service, store, audit, actor } = setup({
      requisitions: [publishedRow()],
    });
    const successor = await service.supersede(actor, REQUISITION, {
      intent_id: SUPERSEDE_INTENT,
      compensation_max: '1800.00',
    });

    const [prior, next] = store.requisitions();
    expect(prior).toMatchObject({
      status: 'superseded',
      compensation_max: '1500.00',
    });
    expect(next).toMatchObject({ status: 'published', version_no: 2 });
    expect(successor.compensation_max).toBe('1800.00');
    expect(SUPERSESSION_SIDE_EFFECTS).toEqual({
      submitsApplications: false,
      decidesApplicants: false,
      dispatchesOutreach: false,
    });
    const resources = audit.logAwait.mock.calls.map(
      (call) => (call[0] as { resourceType: string }).resourceType,
    );
    expect(new Set(resources)).toEqual(new Set(['recruitment_requisition']));
  });
});
