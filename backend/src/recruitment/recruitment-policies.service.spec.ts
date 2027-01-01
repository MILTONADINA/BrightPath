import { randomUUID } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { RecruitmentPoliciesService } from './recruitment-policies.service';
import { RecruitmentRequisitionReviewService } from './recruitment-requisition-review.service';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

// The live grant re-read and the second-person rule are proved through the routes
// in recruitment-second-person.route.http.spec.ts; this file is about the rest.
jest.mock('./recruitment-live-grant.helper', () => ({
  assertRecruitmentGrantNow: jest.fn(),
  refuseOwnRecord: jest.fn(),
  refuseOwnRequisition: jest.fn(),
}));

// Spec: features/feature-32-recruitment.md FR-007 (complete, current requisition),
// FR-008 (one attributable, replay-safe publication), FR-009 (an edit invalidates
// a stale review). The in-memory store implements only the recruitment policy,
// intent and requisition tables, so a stray write to any other table fails loudly.

const TENANT = 'tenant-1';
const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '0b000000-0000-4000-8000-00000000000b';
const ACTOR = '5c000000-0000-4000-8000-00000000000c';
const REQUISITION = '3e000000-0000-4000-8000-000000000003';
const DRAFT_INTENT = 'a0000000-0000-4000-8000-000000000001';
const PUBLISH_INTENT = 'a0000000-0000-4000-8000-000000000002';
const OTHER_INTENT = 'a0000000-0000-4000-8000-000000000003';

type Row = Record<string, unknown>;

function createStore(requisitions: Row[] = []) {
  let state = {
    policies: [] as Row[],
    intents: [] as Row[],
    requisitions,
  };
  const matches = (row: Row, where: Row = {}) =>
    Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (value !== null && typeof value === 'object' && 'in' in value) {
        return (value as { in: unknown[] }).in.includes(row[key]);
      }
      return row[key] === value;
    });
  const unique = () =>
    Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
  const tables = {
    recruitment_policy_versions: {
      findFirst: async ({ where }: { where: Row }) =>
        state.policies
          .filter((row) => matches(row, where))
          .sort((a, b) => Number(b.version_no) - Number(a.version_no))[0] ??
        null,
      findMany: async ({ where, take }: { where: Row; take: number }) =>
        state.policies.filter((row) => matches(row, where)).slice(0, take),
      count: async ({ where }: { where: Row }) =>
        state.policies.filter((row) => matches(row, where)).length,
      create: async ({ data }: { data: Row }) => {
        const row: Row = {
          id: randomUUID(),
          approved_at: null,
          approved_by_user_id: null,
          created_at: new Date('2026-11-10T16:00:00Z'),
          ...data,
        };
        state.policies.push(row);
        return row;
      },
      updateMany: async ({ where, data }: { where: Row; data: Row }) => {
        const found = state.policies.filter((row) => matches(row, where));
        found.forEach((row) => Object.assign(row, data));
        return { count: found.length };
      },
    },
    recruitment_policy_intents: {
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
          throw unique();
        }
        state.intents.push(data);
        return data;
      },
    },
    recruitment_requisitions: {
      findFirst: async ({ where }: { where: Row }) =>
        state.requisitions.find((row) => matches(row, where)) ?? null,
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
    policies: () => state.policies,
    intents: () => state.intents,
  };
}

function setup(requisitions: Row[] = []) {
  const store = createStore(requisitions);
  const prisma: PrismaService = Object.assign(
    Object.create(PrismaService.prototype),
    store.tables,
  );
  const audit = { logAwait: jest.fn(async () => undefined) };
  const auditService: AuditService = Object.assign(
    Object.create(AuditService.prototype),
    audit,
  );
  const actor: RequisitionActor = {
    tenantId: TENANT,
    userId: ACTOR,
    scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
  };
  return {
    store,
    audit,
    actor,
    policies: new RecruitmentPoliciesService(prisma, auditService),
    review: new RecruitmentRequisitionReviewService(prisma),
  };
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

const DRAFT = {
  intent_id: DRAFT_INTENT,
  organization_id: SCHOOL_A,
  policy_reference: 'School hiring policy 2026',
  required_application_fields: ['full_name', 'contact_email'],
};

describe('BPA-RECRUITMENT policy versions and requisition review (features/feature-32-recruitment.md)', () => {
  it('FR-008: a school drafts then publishes one immutable policy version; replay returns the same publication with one audit row each', async () => {
    const { policies, store, audit, actor } = setup();

    const draft = await policies.createDraft(actor, DRAFT);
    expect(draft).toMatchObject({ version_no: 1, status: 'draft' });
    const replayedDraft = await policies.createDraft(actor, DRAFT);
    expect(replayedDraft.id).toBe(draft.id);
    expect(store.policies()).toHaveLength(1);

    const published = await policies.publish(actor, draft.id, {
      intent_id: PUBLISH_INTENT,
    });
    expect(published).toMatchObject({
      id: draft.id,
      status: 'published',
      approved_by_user_id: ACTOR,
    });
    const replayed = await policies.publish(actor, draft.id, {
      intent_id: PUBLISH_INTENT,
    });
    expect(replayed.approved_at).toBe(published.approved_at);
    expect(audit.logAwait).toHaveBeenCalledTimes(2);

    // A published version is never published again under another intent.
    const again = await codeOf(
      policies.publish(actor, draft.id, { intent_id: OTHER_INTENT }),
    );
    expect(again).toBe(ErrorCode.RECRUITMENT_POLICY_NOT_DRAFT);
  });

  it('FR-007: an intent reused for a different policy draft conflicts and writes nothing', async () => {
    const { policies, store, actor } = setup();
    await policies.createDraft(actor, DRAFT);

    const code = await codeOf(
      policies.createDraft(actor, { ...DRAFT, policy_reference: 'Another' }),
    );

    expect(code).toBe(ErrorCode.RECRUITMENT_INTENT_CONFLICT);
    expect(store.policies()).toHaveLength(1);
  });

  it('FR-007: a draft that declares no minimum application fields cannot be published (no default is invented)', async () => {
    const { policies, store, audit, actor } = setup();
    const draft = await policies.createDraft(actor, {
      ...DRAFT,
      required_application_fields: [],
    });
    audit.logAwait.mockClear();

    const code = await codeOf(
      policies.publish(actor, draft.id, { intent_id: PUBLISH_INTENT }),
    );

    expect(code).toBe(ErrorCode.RECRUITMENT_POLICY_INCOMPLETE);
    expect(store.policies()[0].status).toBe('draft');
    expect(audit.logAwait).not.toHaveBeenCalled();
    expect(store.intents()).toHaveLength(1);
  });

  it('FR-008: a policy of another school is refused on write and not found on publish or list', async () => {
    const { policies, actor } = setup();

    const wrongSchool = await codeOf(
      policies.createDraft(actor, { ...DRAFT, organization_id: SCHOOL_B }),
    );
    expect(wrongSchool).toBe(ErrorCode.RECRUITMENT_REQUISITION_SCOPE_MISMATCH);

    const other = setup();
    const foreign = await other.policies.createDraft(
      {
        ...other.actor,
        scope: { tenantWide: false, organizationIds: [SCHOOL_B] },
      },
      { ...DRAFT, organization_id: SCHOOL_B },
    );
    other.store.policies()[0].organization_id = SCHOOL_B;
    const hidden = await codeOf(
      other.policies.publish(other.actor, foreign.id, {
        intent_id: PUBLISH_INTENT,
      }),
    );
    expect(hidden).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    const listed = await other.policies.list(other.actor, {});
    expect(listed.data).toHaveLength(0);
  });

  it('FR-008: the policy list is bounded to 100 per page and scoped to the actor school', async () => {
    const { policies, actor } = setup();
    await policies.createDraft(actor, DRAFT);

    const page = await policies.list(actor, { limit: 100 });

    expect(page.data).toHaveLength(1);
    expect(page.meta).toMatchObject({ limit: 100, hasMore: false, total: 1 });
  });

  it('FR-007: the checklist names every missing part of a requisition and clears when complete', async () => {
    const incomplete = {
      id: REQUISITION,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      revision: 2,
      status: 'draft',
      purpose: 'Teach mathematics',
      essential_criteria: [],
      location: null,
      terms_ref: null,
      compensation_min: null,
      compensation_max: null,
      currency: null,
      reviewer_ids: [],
      conflict_declarations: [],
      outreach_channels: [],
    };
    const { review, actor } = setup([incomplete]);

    const result = await review.checklist(actor, REQUISITION);

    expect(result.complete).toBe(false);
    expect(result.missing).toEqual(
      expect.arrayContaining([
        'essential_criteria',
        'location',
        'reviewer_ids',
        'outreach_channels',
        'currency',
      ]),
    );
  });

  it('FR-009: a review of an earlier revision is reported stale after an edit; the current one is valid', async () => {
    const row = {
      id: REQUISITION,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      revision: 3,
      status: 'draft',
    };
    const { review, actor } = setup([row]);

    const stale = await review.reviewStatus(actor, REQUISITION, 2);
    const current = await review.reviewStatus(actor, REQUISITION, 3);

    expect(stale).toMatchObject({ review_valid: false, current_revision: 3 });
    expect(stale.refusal).toBe('RECRUITMENT.REQUISITION.STALE_DRAFT');
    expect(current).toMatchObject({ review_valid: true, refusal: null });
  });

  it('FR-008: a requisition outside the actor school is not found by the review reads', async () => {
    const row = {
      id: REQUISITION,
      tenant_id: TENANT,
      organization_id: SCHOOL_B,
      revision: 1,
    };
    const { review, actor } = setup([row]);

    const code = await codeOf(review.checklist(actor, REQUISITION));

    expect(code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });
});
