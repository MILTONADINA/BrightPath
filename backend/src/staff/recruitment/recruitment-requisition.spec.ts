import { randomUUID } from 'crypto';
import { AuditService } from '../../audit/audit.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import { SUPERSESSION_SIDE_EFFECTS } from '../../recruitment/recruitment-policy.helper';
import type { RequisitionActor } from '../../recruitment/recruitment-requisition-model.helper';
import { RecruitmentRequisitionsService } from '../../recruitment/recruitment-requisitions.service';

// The live grant re-read and the second-person rule are proved through the routes
// in recruitment-second-person.route.http.spec.ts; this file is about the rest.
jest.mock('../../recruitment/recruitment-live-grant.helper', () => ({
  assertRecruitmentGrantNow: jest.fn(),
  refuseOwnRecord: jest.fn(),
  refuseOwnRequisition: jest.fn(),
  refuseOwnCase: jest.fn(),
}));

// D3 primitive anchors for BPA-RECRUITMENT (features/feature-32-recruitment.md,
// US-32.1 / FR-007..FR-010; BP-RECRUITMENT-CRITERIA-AC-001 and AC-002).
// The real RecruitmentRequisitionsService runs against an in-memory store that
// implements only the three recruitment tables it may touch. Any other table
// access (applications, offers, outreach, notifications) throws, so a
// supersession that dispatched or decided anything would fail the test.

const TENANT = 'tenant-1';
const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '0b000000-0000-4000-8000-00000000000b';
const ACTOR = '5c000000-0000-4000-8000-00000000000c';
const REVIEWER = '9e000000-0000-4000-8000-00000000000e';
const REQUISITION = '3e000000-0000-4000-8000-000000000003';
const ROOT = '4e000000-0000-4000-8000-000000000004';
const EDIT_INTENT = '5a1e0000-0000-4000-8000-000000000012';
const PUBLISH_INTENT = '5a1e0000-0000-4000-8000-000000000013';
const OTHER_INTENT = '5a1e0000-0000-4000-8000-000000000014';
const SUPERSEDE_INTENT = '5a1e0000-0000-4000-8000-000000000015';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function requisition(overrides: Row = {}): Row {
  return {
    id: REQUISITION,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    requisition_key: ROOT,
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
  policyVersion?: number | null;
}

function createStore(seed: Seed) {
  let state = {
    requisitions: seed.requisitions ?? [requisition()],
    policies:
      seed.policyVersion === null
        ? []
        : [
            {
              tenant_id: TENANT,
              organization_id: SCHOOL_A,
              version_no: seed.policyVersion ?? 7,
              status: 'published',
            },
          ],
    intents: [] as Row[],
  };
  /** Every where clause the service sent, by table, for predicate assertions. */
  const queries: Array<{ table: string; where: Where }> = [];
  const touched: string[] = [];
  const matches = (row: Row, where: Where = {}) =>
    Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (value !== null && typeof value === 'object' && 'in' in value) {
        return (value as { in: unknown[] }).in.includes(row[key]);
      }
      return row[key] === value;
    });
  const unique = () =>
    Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });

  const known: Record<string, unknown> = {
    recruitment_policy_versions: {
      findFirst: async ({ where }: { where: Where }) => {
        queries.push({ table: 'recruitment_policy_versions', where });
        return (
          state.policies
            .filter((row) => matches(row, where))
            .sort((a, b) => b.version_no - a.version_no)[0] ?? null
        );
      },
    },
    recruitment_requisitions: {
      findFirst: async ({ where }: { where: Where }) => {
        queries.push({ table: 'recruitment_requisitions', where });
        return state.requisitions.find((row) => matches(row, where)) ?? null;
      },
      create: async ({ data }: { data: Row }) => {
        const clash = state.requisitions.some((row) =>
          [
            'tenant_id',
            'organization_id',
            'requisition_key',
            'version_no',
          ].every((key) => row[key] === data[key]),
        );
        if (clash) throw unique();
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
      updateMany: async ({ where, data }: { where: Where; data: Row }) => {
        queries.push({ table: 'recruitment_requisitions', where });
        const hits = state.requisitions.filter((row) => matches(row, where));
        for (const hit of hits) Object.assign(hit, data);
        return { count: hits.length };
      },
    },
    recruitment_operation_intents: {
      findFirst: async ({ where }: { where: Where }) => {
        queries.push({ table: 'recruitment_operation_intents', where });
        return state.intents.find((row) => matches(row, where)) ?? null;
      },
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
        state.intents.push({ ...data });
        return data;
      },
    },
  };
  const tables: Record<string, unknown> = new Proxy(known, {
    get(target, prop) {
      if (typeof prop !== 'string') return undefined;
      if (prop === '$transaction') {
        return async (cb: (tx: unknown) => Promise<unknown>) => {
          const snapshot = structuredClone(state);
          try {
            return await cb(tables);
          } catch (error) {
            state = snapshot;
            throw error;
          }
        };
      }
      if (prop in target) return target[prop];
      if (prop === 'then' || prop === 'constructor') return undefined;
      touched.push(prop);
      throw new Error(`requisition path touched a foreign table: ${prop}`);
    },
  });
  return {
    tables,
    queries,
    touched,
    requisitions: () => state.requisitions,
    intents: () => state.intents,
  };
}

function setup(
  seed: Seed = {},
  actorOverrides: Partial<RequisitionActor> = {},
) {
  const store = createStore(seed);
  const prisma: PrismaService = Object.assign(
    Object.create(PrismaService.prototype),
    { $transaction: store.tables.$transaction },
  );
  // Delegate every table access through the guarding proxy.
  for (const table of [
    'recruitment_policy_versions',
    'recruitment_requisitions',
    'recruitment_operation_intents',
  ]) {
    Object.defineProperty(prisma, table, { get: () => store.tables[table] });
  }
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

describe('US-32.1 requisition primitives (BP-RECRUITMENT-CRITERIA)', () => {
  it('primitive: BP-RECRUITMENT-CRITERIA-AC-001: Publish a requisition only when versioned job purpose, essential criteria, location/terms', async () => {
    // Incomplete: every essential part is required before publication.
    for (const missing of [
      { purpose: null },
      { essential_criteria: [] },
      { location: null },
      { terms_ref: null },
      { compensation_min: null },
      { currency: null },
      { reviewer_ids: [] },
    ]) {
      const { service, store, audit, actor } = setup({
        requisitions: [requisition(missing)],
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
    }

    // No approved policy: nothing is invented, publication refuses.
    {
      const { service, store, actor } = setup({ policyVersion: null });
      expect(
        await codeOf(
          service.publish(actor, REQUISITION, {
            intent_id: PUBLISH_INTENT,
            reviewed_revision: 1,
          }),
        ),
      ).toBe(ErrorCode.RECRUITMENT_REQUISITION_POLICY_NOT_CONFIGURED);
      expect(store.requisitions()[0].status).toBe('draft');
    }

    // Stale policy: a policy approved after the draft was checked makes it stale.
    {
      const { service, store, actor } = setup({ policyVersion: 8 });
      expect(
        await codeOf(
          service.publish(actor, REQUISITION, {
            intent_id: PUBLISH_INTENT,
            reviewed_revision: 1,
          }),
        ),
      ).toBe(ErrorCode.RECRUITMENT_REQUISITION_STALE_DRAFT);
      expect(store.requisitions()[0].status).toBe('draft');
    }

    // Conflicted: an actor declared conflicted cannot publish.
    {
      const { service, store, actor } = setup({
        requisitions: [requisition({ conflict_declarations: [ACTOR] })],
      });
      expect(
        await codeOf(
          service.publish(actor, REQUISITION, {
            intent_id: PUBLISH_INTENT,
            reviewed_revision: 1,
          }),
        ),
      ).toBe(ErrorCode.RECRUITMENT_REQUISITION_ACTOR_CONFLICTED);
      expect(store.requisitions()[0].status).toBe('draft');
    }

    // An edit invalidates the earlier review: the reviewed revision is stale.
    {
      const { service, store, actor } = setup();
      const edited = await service.edit(actor, REQUISITION, {
        intent_id: EDIT_INTENT,
        expected_revision: 1,
        location: 'Annex campus',
      });
      expect(edited.revision).toBe(2);
      expect(
        await codeOf(
          service.publish(actor, REQUISITION, {
            intent_id: PUBLISH_INTENT,
            reviewed_revision: 1,
          }),
        ),
      ).toBe(ErrorCode.RECRUITMENT_REQUISITION_STALE_DRAFT);
      expect(store.requisitions()[0].status).toBe('draft');
    }

    // Supersession keeps the prior version and dispatches nothing.
    {
      const { service, store, audit, actor } = setup({
        requisitions: [
          requisition({
            status: 'published',
            published_by_user_id: ACTOR,
            published_at: new Date('2026-10-01T00:00:00.000Z'),
          }),
        ],
      });
      const successor = await service.supersede(actor, REQUISITION, {
        intent_id: SUPERSEDE_INTENT,
        location: 'Annex campus',
      });
      const [prior, next] = store.requisitions();
      expect(prior.status).toBe('superseded');
      expect(prior.location).toBe('Main campus');
      expect(prior.version_no).toBe(1);
      expect(next.id).toBe(successor.id);
      expect(successor.version_no).toBe(2);
      expect(successor.requisition_key).toBe(ROOT);
      expect(
        store.requisitions().filter((row) => row.status === 'published'),
      ).toHaveLength(1);
      expect(SUPERSESSION_SIDE_EFFECTS).toEqual({
        submitsApplications: false,
        decidesApplicants: false,
        dispatchesOutreach: false,
      });
      expect(store.touched).toEqual([]);
      expect(
        audit.logAwait.mock.calls.map(
          (call: unknown[]) =>
            (call[0] as { resourceType: string }).resourceType,
        ),
      ).toEqual(['recruitment_requisition', 'recruitment_requisition']);
    }
  });

  it('primitive: BP-RECRUITMENT-CRITERIA-AC-002: Given a complete approved requisition draft, the authorized actor publishes exactly that version', async () => {
    const { service, store, audit, actor } = setup();

    const first = await service.publish(actor, REQUISITION, {
      intent_id: PUBLISH_INTENT,
      reviewed_revision: 1,
    });
    expect(first).toMatchObject({
      id: REQUISITION,
      requisition_key: ROOT,
      version_no: 1,
      revision: 1,
      status: 'published',
      published_by_user_id: ACTOR,
    });
    expect(store.requisitions()).toHaveLength(1);
    expect(store.requisitions()[0].policy_version_no).toBe(7);
    expect(store.intents()).toHaveLength(1);
    const auditCount = audit.logAwait.mock.calls.length;
    expect(auditCount).toBe(1);

    // A lost-response replay returns the same publication and writes nothing new.
    const replay = await service.publish(actor, REQUISITION, {
      intent_id: PUBLISH_INTENT,
      reviewed_revision: 1,
    });
    expect(replay).toEqual(first);
    expect(store.intents()).toHaveLength(1);
    expect(audit.logAwait.mock.calls.length).toBe(auditCount);

    // A fresh intent cannot publish the same version twice.
    expect(
      await codeOf(
        service.publish(actor, REQUISITION, {
          intent_id: OTHER_INTENT,
          reviewed_revision: 1,
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_REQUISITION_NOT_DRAFT);

    // Every query is tenant-predicated; every requisition and policy query is
    // also school-predicated (intents are unique per tenant).
    expect(store.queries.length).toBeGreaterThan(0);
    for (const { table, where } of store.queries) {
      expect(where.tenant_id).toBe(TENANT);
      if (table !== 'recruitment_operation_intents') {
        expect(where.organization_id).toBeDefined();
      }
    }
    expect(store.touched).toEqual([]);

    // An actor scoped to another school cannot see or publish it (no disclosure).
    const other = setup(
      {},
      {
        scope: { tenantWide: false, organizationIds: [SCHOOL_B] },
      },
    );
    expect(
      await codeOf(
        other.service.publish(other.actor, REQUISITION, {
          intent_id: PUBLISH_INTENT,
          reviewed_revision: 1,
        }),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(other.store.requisitions()[0].status).toBe('draft');
  });
});
