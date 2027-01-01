import { randomUUID } from 'crypto';
import { AuditService } from '../../audit/audit.service';
import type { RecruitmentCapability } from '../../common/capabilities/recruitment.capabilities';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import { RecruitmentApplicationReviewService } from '../../recruitment/recruitment-application-review.service';
import { RecruitmentApplicationsService } from '../../recruitment/recruitment-applications.service';
import { RecruitmentAssessmentsService } from '../../recruitment/recruitment-assessments.service';
import { recruitmentGrantHeldNow } from '../../recruitment/recruitment-live-grant.helper';
import { RecruitmentConversionService } from '../../recruitment/recruitment-conversion.service';
import { RecruitmentDecisionsService } from '../../recruitment/recruitment-decisions.service';
import { RecruitmentDeliveriesService } from '../../recruitment/recruitment-deliveries.service';
import { UnverifiedRecruitmentFileContract } from '../../recruitment/recruitment-file-contract';
import { RecruitmentOfferReadsService } from '../../recruitment/recruitment-offer-reads.service';
import { RecruitmentOffersService } from '../../recruitment/recruitment-offers.service';
import type { RequisitionActor } from '../../recruitment/recruitment-requisition-model.helper';
import { RecruitmentRequisitionsService } from '../../recruitment/recruitment-requisitions.service';

// The live grant read under the school lock and the evidence row are proved
// through the routes (recruitment-write-authority and whole-way specs).
jest.mock('../../recruitment/recruitment-acceptance-evidence.helper', () => ({
  assertAcceptanceEvidence: jest.fn(() => Promise.resolve()),
}));

// The live grant re-read and the second-person rule are proved through the routes
// in recruitment-second-person.route.http.spec.ts; this file is about the rest.
jest.mock('../../recruitment/recruitment-live-grant.helper', () => ({
  assertRecruitmentGrantNow: jest.fn(),
  recruitmentGrantHeldNow: jest.fn(),
  refuseOwnRecord: jest.fn(),
  refuseOwnRequisition: jest.fn(),
  refuseOwnCase: jest.fn(),
}));

// D4 backend journeys for BPA-RECRUITMENT (features/feature-32-recruitment.md,
// US-32.5 / US-32.6, FR-001..FR-004; anchors features/anchors/BPA-RECRUITMENT.json
// PRODUCT-D4-BPA-RECRUITMENT rows 0 and 1).
//
// Each journey drives the real recruitment services end to end over ONE
// in-memory Prisma double: publish a requisition, record an application, score
// it, record the human decision, issue the offer, then the scenario under test.
// The double implements only the recruitment tables, serializes transactions
// (the isolation the real database gives a compare-and-set), rolls a failed
// transaction back, and can lose the response of a transaction that DID commit
// (an ambiguous response). Any access to a table outside recruitment (user
// roles, staff, payees, accounts, notifications) throws and is recorded, so a
// stray side effect fails the journey instead of passing silently.

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;
type Order = Record<string, 'asc' | 'desc'>;

/** Column defaults and nullable columns of each recruitment model (backend/prisma/schema.prisma). */
const DEFAULTS: Record<string, () => Row> = {
  recruitment_policy_versions: () => ({
    status: 'published',
    required_application_fields: [],
    created_at: new Date(),
  }),
  recruitment_policy_intents: () => ({ created_at: new Date() }),
  recruitment_requisitions: () => ({
    revision: 1,
    purpose: null,
    essential_criteria: [],
    location: null,
    terms_ref: null,
    compensation_min: null,
    compensation_max: null,
    currency: null,
    reviewer_ids: [],
    conflict_declarations: [],
    outreach_channels: [],
    policy_version_no: null,
    created_by_user_id: null,
    published_by_user_id: null,
    published_at: null,
    created_at: new Date(),
    updated_at: new Date(),
  }),
  recruitment_operation_intents: () => ({ created_at: new Date() }),
  recruitment_applications: () => ({
    version: 1,
    fields: {},
    contact_hash: null,
    duplicate_review_flag: false,
    status: 'submitted',
    submitted_at: new Date(),
    withdrawn_at: null,
  }),
  recruitment_application_versions: () => ({ superseded_at: new Date() }),
  recruitment_application_intents: () => ({ created_at: new Date() }),
  recruitment_assessments: () => ({
    notes_minimised: null,
    recorded_at: new Date(),
  }),
  recruitment_accommodations: () => ({ recorded_at: new Date() }),
  recruitment_checks: () => ({
    dispute_state: 'none',
    audience: 'restricted',
    dispute_changed_at: null,
    recorded_at: new Date(),
  }),
  recruitment_check_intents: () => ({ created_at: new Date() }),
  recruitment_decisions: () => ({ recorded_at: new Date() }),
  recruitment_appeals: () => ({ recorded_at: new Date() }),
  recruitment_offers: () => ({
    version_no: 1,
    state: 'issued',
    candidate_ref: null,
    application_id: null,
    supersedes_offer_id: null,
    decision_evidence_ref: null,
    decided_at: null,
    decided_by_user_id: null,
    issued_at: new Date(),
  }),
  recruitment_offer_operation_intents: () => ({ created_at: new Date() }),
  recruitment_offer_deliveries: () => ({
    receipt_id: null,
    recorded_at: new Date(),
  }),
  recruitment_employment_relationships: () => ({
    candidate_ref: null,
    application_id: null,
    created_at: new Date(),
  }),
  recruitment_employment_conversions: () => ({
    employment_id: null,
    created_at: new Date(),
    updated_at: new Date(),
  }),
};

/** The unique constraints of each model; a duplicate insert raises Prisma's P2002. */
const UNIQUE: Record<string, string[][]> = {
  recruitment_policy_versions: [['tenant_id', 'organization_id', 'version_no']],
  recruitment_policy_intents: [['tenant_id', 'intent_id']],
  recruitment_requisitions: [
    ['tenant_id', 'organization_id', 'requisition_key', 'version_no'],
  ],
  recruitment_operation_intents: [['tenant_id', 'intent_id']],
  recruitment_applications: [],
  recruitment_application_versions: [
    ['tenant_id', 'organization_id', 'application_id', 'version'],
  ],
  recruitment_application_intents: [['tenant_id', 'intent_id']],
  recruitment_assessments: [
    ['tenant_id', 'organization_id', 'application_id', 'interviewer_user_id'],
    ['tenant_id', 'intent_id'],
  ],
  recruitment_accommodations: [['tenant_id', 'intent_id']],
  recruitment_checks: [],
  recruitment_check_intents: [['tenant_id', 'intent_id']],
  recruitment_decisions: [
    ['tenant_id', 'organization_id', 'application_id'],
    ['tenant_id', 'intent_id'],
  ],
  recruitment_appeals: [['tenant_id', 'intent_id']],
  recruitment_offers: [
    ['tenant_id', 'organization_id', 'application_id', 'version_no'],
  ],
  recruitment_offer_operation_intents: [['tenant_id', 'intent_id']],
  recruitment_offer_deliveries: [['tenant_id', 'intent_id']],
  recruitment_employment_relationships: [
    ['tenant_id', 'organization_id', 'offer_id'],
  ],
  recruitment_employment_conversions: [
    ['tenant_id', 'organization_id', 'offer_id'],
  ],
};

const TABLES = Object.keys(DEFAULTS);

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (
      condition !== null &&
      typeof condition === 'object' &&
      !(condition instanceof Date)
    ) {
      if ('in' in condition) {
        const list: unknown = Reflect.get(condition, 'in');
        return Array.isArray(list) && list.includes(row[key]);
      }
      if ('not' in condition) return row[key] !== Reflect.get(condition, 'not');
      throw new Error(`Unsupported where operator on ${key}`);
    }
    return row[key] === condition;
  });
}

function compareValues(a: unknown, b: unknown): number {
  const left = a instanceof Date ? a.getTime() : a;
  const right = b instanceof Date ? b.getTime() : b;
  if (left === right) return 0;
  if (left === null || left === undefined) return -1;
  if (right === null || right === undefined) return 1;
  if (typeof left === 'number' && typeof right === 'number') {
    return left - right;
  }
  return String(left) < String(right) ? -1 : 1;
}

function ordered(rows: Row[], orderBy?: Order | Order[]): Row[] {
  const keys = (
    Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : []
  ).flatMap((order) => Object.entries(order));
  return [...rows].sort((x, y) => {
    for (const [key, direction] of keys) {
      const result = compareValues(x[key], y[key]);
      if (result !== 0) return direction === 'desc' ? -result : result;
    }
    return 0;
  });
}

function defined(data: Row): Row {
  return Object.fromEntries(
    Object.entries(data).filter(([, value]) => value !== undefined),
  );
}

interface FindArgs {
  where?: Where;
  orderBy?: Order | Order[];
  take?: number;
  skip?: number;
  cursor?: { id: string };
}

/**
 * One in-memory recruitment database shared by every service in a journey.
 * Transactions run one at a time and roll back on throw; `loseNextResponse`
 * makes the next committed transaction answer with a connection error.
 */
function createRecruitmentDb(seed: Partial<Record<string, Row[]>> = {}) {
  let state: { rows: Record<string, Row[]>; audit: Row[] } = {
    rows: Object.fromEntries(
      TABLES.map((name) => [
        name,
        (seed[name] ?? []).map((row) => ({
          ...DEFAULTS[name](),
          id: randomUUID(),
          ...row,
        })),
      ]),
    ),
    audit: [],
  };
  const foreign: string[] = [];
  let lostResponses = 0;
  let queue: Promise<unknown> = Promise.resolve();
  const uniqueError = () =>
    Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });

  const table = (name: string) => {
    const scan = (where?: Where) =>
      state.rows[name].filter((row) => matches(row, where));
    return {
      findFirst: async (args: FindArgs = {}) => {
        const hit = ordered(scan(args.where), args.orderBy)[0];
        return hit ? structuredClone(hit) : null;
      },
      findMany: async (args: FindArgs = {}) => {
        let rows = ordered(scan(args.where), args.orderBy);
        if (args.cursor) {
          const at = rows.findIndex((row) => row.id === args.cursor?.id);
          rows = at < 0 ? [] : rows.slice(at);
        }
        rows = rows.slice(args.skip ?? 0);
        if (args.take !== undefined) rows = rows.slice(0, args.take);
        return structuredClone(rows);
      },
      count: async (args: FindArgs = {}) => scan(args.where).length,
      create: async ({ data }: { data: Row }) => {
        const row: Row = {
          ...DEFAULTS[name](),
          id: randomUUID(),
          ...structuredClone(defined(data)),
        };
        for (const keys of UNIQUE[name]) {
          if (
            state.rows[name].some((other) =>
              keys.every((key) => other[key] === row[key]),
            )
          ) {
            throw uniqueError();
          }
        }
        state.rows[name].push(row);
        return structuredClone(row);
      },
      update: async ({ where, data }: { where: Where; data: Row }) => {
        const hit = scan(where)[0];
        if (!hit) {
          throw Object.assign(new Error('Record to update not found'), {
            code: 'P2025',
          });
        }
        Object.assign(hit, structuredClone(defined(data)));
        return structuredClone(hit);
      },
      updateMany: async ({ where, data }: { where: Where; data: Row }) => {
        const hits = scan(where);
        for (const hit of hits) {
          Object.assign(hit, structuredClone(defined(data)));
        }
        return { count: hits.length };
      },
    };
  };
  const tables: Record<string, ReturnType<typeof table>> = Object.fromEntries(
    TABLES.map((name) => [name, table(name)]),
  );

  const base: PrismaService = Object.create(PrismaService.prototype);
  const prisma: PrismaService = new Proxy(base, {
    get(target, prop, receiver) {
      if (prop === '$transaction') return transaction;
      if (typeof prop === 'string' && prop in tables) return tables[prop];
      if (typeof prop !== 'string' || prop === 'then' || prop in target) {
        return Reflect.get(target, prop, receiver);
      }
      foreign.push(prop);
      throw new Error(`Touched a table outside recruitment: ${prop}`);
    },
  });

  async function transaction<T>(
    work: (tx: PrismaService) => Promise<T>,
  ): Promise<T> {
    const run = queue.then(async () => {
      const snapshot = structuredClone(state);
      try {
        return await work(prisma);
      } catch (error) {
        state = snapshot;
        throw error;
      }
    });
    queue = run.catch(() => undefined);
    const result = await run;
    if (lostResponses > 0) {
      lostResponses -= 1;
      throw Object.assign(
        new Error('The connection closed after commit; the response was lost'),
        { code: 'ECONNRESET' },
      );
    }
    return result;
  }

  const audit: AuditService = Object.assign(
    Object.create(AuditService.prototype),
    {
      logAwait: async (entry: Row) => {
        state.audit.push(structuredClone(entry));
      },
    },
  );

  return {
    prisma,
    audit,
    rows: (name: string): Row[] => structuredClone(state.rows[name]),
    auditRows: (): Row[] => structuredClone(state.audit),
    foreign: (): string[] => [...foreign],
    loseNextResponse: () => {
      lostResponses += 1;
    },
  };
}

// ------------------------------------------------------------------ fixture

const TENANT = '7e000000-0000-4000-8000-000000000001';
const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
const HIRING_MANAGER = '5c000000-0000-4000-8000-0000000000a1';
const INTERVIEWER_1 = '5c000000-0000-4000-8000-0000000000b1';
const INTERVIEWER_2 = '5c000000-0000-4000-8000-0000000000b2';
const APPROVER_A = '5c000000-0000-4000-8000-0000000000c1';
const APPROVER_B = '5c000000-0000-4000-8000-0000000000c2';

const CRITERIA = ['teaching_certificate', 'literacy_instruction'];

function actorOf(userId: string): RequisitionActor {
  return {
    tenantId: TENANT,
    userId,
    scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
  };
}

const intent = () => randomUUID();

function createWorld() {
  const db = createRecruitmentDb({
    recruitment_policy_versions: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        version_no: 7,
        status: 'published',
        required_application_fields: [
          'full_name',
          'contact_email',
          'qualifications',
        ],
      },
    ],
  });
  const grants = new Map<string, RecruitmentCapability[]>();
  jest
    .mocked(recruitmentGrantHeldNow)
    .mockImplementation((_tx, actor, _school, capability) =>
      Promise.resolve(grants.get(actor.userId)?.includes(capability) ?? false),
    );
  const files = new UnverifiedRecruitmentFileContract();
  return {
    db,
    grants,
    requisitions: new RecruitmentRequisitionsService(db.prisma, db.audit),
    applications: new RecruitmentApplicationsService(
      db.prisma,
      db.audit,
      files,
    ),
    review: new RecruitmentApplicationReviewService(db.prisma),
    assessments: new RecruitmentAssessmentsService(db.prisma, db.audit),
    decisions: new RecruitmentDecisionsService(db.prisma, db.audit),
    offers: new RecruitmentOffersService(db.prisma, db.audit),
    offerReads: new RecruitmentOfferReadsService(db.prisma),
    deliveries: new RecruitmentDeliveriesService(db.prisma, db.audit),
    conversions: new RecruitmentConversionService(db.prisma, db.audit),
  };
}

type World = ReturnType<typeof createWorld>;

/**
 * The shared hiring path up to an issued offer: publish -> application ->
 * two structured scorecards -> one human decision -> offer. Every step is a
 * real service call against the one database.
 */
async function hireToOffer(world: World) {
  const manager = actorOf(HIRING_MANAGER);
  const draft = await world.requisitions.create(manager, {
    intent_id: intent(),
    organization_id: SCHOOL_A,
    purpose: 'Grade 4 class teacher',
    essential_criteria: CRITERIA,
    location: 'Main campus',
    terms_ref: 'terms-2027-v1',
    compensation_min: '1200.00',
    compensation_max: '1500.00',
    currency: 'KES',
    reviewer_ids: [INTERVIEWER_1, INTERVIEWER_2],
    conflict_declarations: [],
    outreach_channels: ['school-website'],
  });
  const requisition = await world.requisitions.publish(manager, draft.id, {
    intent_id: intent(),
    reviewed_revision: draft.revision,
  });
  expect(requisition.status).toBe('published');

  const application = await world.applications.submit(manager, requisition.id, {
    intent_id: intent(),
    fields: {
      full_name: 'Amina Otieno',
      contact_email: 'amina.otieno@example.test',
      qualifications: 'B.Ed (Primary)',
      availability: 'January 2027',
    },
  });

  const scorecards: Array<{ id: string }> = [];
  for (const interviewer of [INTERVIEWER_1, INTERVIEWER_2]) {
    scorecards.push(
      await world.assessments.record(actorOf(interviewer), application.id, {
        intent_id: intent(),
        criterion_version: requisition.revision,
        scores: { teaching_certificate: 4, literacy_instruction: 3 },
        notes: 'Structured lesson demonstration observed.',
      }),
    );
  }

  const packet = await world.review.packet(
    actorOf(INTERVIEWER_1),
    application.id,
  );
  const decision = await world.decisions.record(
    actorOf(INTERVIEWER_1),
    application.id,
    {
      intent_id: intent(),
      application_version: packet.version,
      criteria_revision: packet.criteria_revision ?? 0,
      evidence_digest: packet.evidence_digest,
      outcome: 'proceed',
      reasons: scorecards.map((card) => `scorecard:${card.id}`),
    },
  );

  const offer = await world.offers.issue(manager, {
    intent_id: intent(),
    requisition_id: requisition.id,
    application_id: application.id,
    compensation_min: '1300.00',
    compensation_max: '1400.00',
    currency: 'KES',
    start_date: '2027-01-15',
    terms_ref: 'offer-terms-2027-v1',
  });
  expect(offer.state).toBe('issued');

  return { manager, requisition, application, decision, offer };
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

function settledCode(result: PromiseSettledResult<unknown>): string {
  if (result.status === 'fulfilled') return 'fulfilled';
  const reason: unknown = result.reason;
  if (reason instanceof DomainException) return reason.code;
  const code: unknown =
    reason !== null && typeof reason === 'object'
      ? Reflect.get(reason, 'code')
      : undefined;
  return typeof code === 'string' ? code : 'unknown';
}

const FORBIDDEN_EMPLOYMENT_KEYS =
  /role|grant|account|payee|user|session|staff|person|password|credential/i;

describe('BPA-RECRUITMENT hiring journey (features/feature-32-recruitment.md US-32.5, US-32.6)', () => {
  it('journey: BP-EMPLOYMENT-OFFER-AC-001: Race accept/withdraw/reject with lost response', async () => {
    const world = createWorld();
    const { manager, offer, decision } = await hireToOffer(world);
    const issuedRow = world.db.rows('recruitment_offers')[0];
    const ACCEPT = intent();
    const WITHDRAW = intent();
    const REJECT = intent();

    // Accept, withdraw and reject race; the accept commits first and its response is lost.
    world.db.loseNextResponse();
    const [accepted, withdrawn, rejected] = await Promise.allSettled([
      world.offers.accept(manager, offer.id, {
        intent_id: ACCEPT,
        terms_digest: offer.terms_digest,
        acceptance_evidence_ref: 'signed-acceptance-2026-11-12',
      }),
      world.offers.withdraw(manager, offer.id, { intent_id: WITHDRAW }),
      world.offers.reject(manager, offer.id, { intent_id: REJECT }),
    ]);

    expect(settledCode(accepted)).toBe('ECONNRESET');
    expect(settledCode(withdrawn)).toBe(
      ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT,
    );
    expect(settledCode(rejected)).toBe(
      ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT,
    );

    // Exactly one versioned outcome remains; the terms version is unchanged.
    const offers = world.db.rows('recruitment_offers');
    expect(offers).toHaveLength(1);
    expect(offers[0]).toMatchObject({
      id: offer.id,
      version_no: 1,
      state: 'accepted',
      terms_digest: issuedRow.terms_digest,
      compensation_min: issuedRow.compensation_min,
      compensation_max: issuedRow.compensation_max,
      currency: issuedRow.currency,
      terms_ref: issuedRow.terms_ref,
      decision_evidence_ref: 'signed-acceptance-2026-11-12',
    });
    const outcomes = world.db
      .rows('recruitment_offer_operation_intents')
      .filter((row) =>
        ['offer.accept', 'offer.withdraw', 'offer.reject'].includes(
          String(row.operation),
        ),
      );
    expect(outcomes.map((row) => row.intent_id)).toEqual([ACCEPT]);
    const offerUpdates = () =>
      world.db
        .auditRows()
        .filter(
          (row) =>
            row.resourceType === 'recruitment_offer' && row.action === 'UPDATE',
        );
    expect(offerUpdates()).toHaveLength(1);

    // The client whose response was lost reconciles by intent, then retries it safely.
    const reconciled = await world.offerReads.reconcile(manager, ACCEPT, {
      operation: 'offer.accept',
    });
    expect(reconciled.offer).toMatchObject({ id: offer.id, state: 'accepted' });
    const retried = await world.offers.accept(manager, offer.id, {
      intent_id: ACCEPT,
      terms_digest: offer.terms_digest,
      acceptance_evidence_ref: 'signed-acceptance-2026-11-12',
    });
    expect(retried).toEqual(reconciled.offer);
    expect(offerUpdates()).toHaveLength(1);
    // The losers retrying their own intents still cannot produce a second outcome.
    expect(
      await codeOf(
        world.offers.withdraw(manager, offer.id, { intent_id: WITHDRAW }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT);
    expect(
      await codeOf(
        world.offers.reject(manager, offer.id, { intent_id: REJECT }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT);

    // The notification provider fails: delivery is failed, never claimed, and the offer is untouched.
    const acceptedRow = world.db.rows('recruitment_offers')[0];
    const FAILED_DELIVERY = intent();
    const failed = await world.deliveries.record(manager, offer.id, {
      intent_id: FAILED_DELIVERY,
      channel: 'email',
      accepted: false,
    });
    expect(failed.delivery).toMatchObject({
      state: 'failed',
      receipt_id: null,
    });
    expect(failed.offer).toMatchObject({
      state: 'accepted',
      terms_digest: offer.terms_digest,
    });
    // A provider that says "accepted" without a receipt is not a delivery either.
    const unconfirmed = await world.deliveries.record(manager, offer.id, {
      intent_id: intent(),
      channel: 'sms',
      accepted: true,
    });
    expect(unconfirmed.delivery.state).toBe('failed');
    const replayed = await world.deliveries.record(manager, offer.id, {
      intent_id: FAILED_DELIVERY,
      channel: 'email',
      accepted: false,
    });
    expect(replayed.delivery.id).toBe(failed.delivery.id);

    expect(world.db.rows('recruitment_offers')).toEqual([acceptedRow]);
    const deliveries = world.db.rows('recruitment_offer_deliveries');
    expect(deliveries).toHaveLength(2);
    expect(deliveries.every((row) => row.state === 'failed')).toBe(true);

    // The decision behind the offer is retained unchanged, and nothing outside recruitment was touched.
    expect(world.db.rows('recruitment_decisions')).toHaveLength(1);
    expect(world.db.rows('recruitment_decisions')[0].id).toBe(decision.id);
    expect(world.db.rows('recruitment_employment_relationships')).toHaveLength(
      0,
    );
    expect(world.db.foreign()).toEqual([]);
  });

  it('journey: BP-EMPLOYMENT-CONVERSION-AC-001: Retry onboarding after ambiguous response and changed authority', async () => {
    const world = createWorld();
    const { manager, offer } = await hireToOffer(world);
    await world.offers.accept(manager, offer.id, {
      intent_id: intent(),
      terms_digest: offer.terms_digest,
      acceptance_evidence_ref: 'signed-acceptance-2026-11-12',
    });
    const approverA = actorOf(APPROVER_A);
    const approverB = actorOf(APPROVER_B);
    const employments = () =>
      world.db.rows('recruitment_employment_relationships');
    const conversions = () =>
      world.db.rows('recruitment_employment_conversions');

    // Without a grant nobody converts (OWNER-GRANT-001 deny by default).
    expect(
      await codeOf(
        world.conversions.complete(approverA, offer.id, {
          intent_id: intent(),
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_CONVERSION_APPROVER_NOT_AUTHORIZED);

    // An abandoned conversion is explicit and creates no employment.
    world.grants.set(APPROVER_A, ['recruitment.conversion.complete']);
    const abandoned = await world.conversions.abandon(approverA, offer.id, {
      intent_id: intent(),
    });
    expect(abandoned).toMatchObject({
      offer_id: offer.id,
      state: 'abandoned',
      employment_id: null,
    });
    expect(employments()).toHaveLength(0);
    expect(conversions()).toEqual([
      expect.objectContaining({ state: 'abandoned', employment_id: null }),
    ]);

    // Approver A resumes onboarding; the commit happens but the response is lost.
    const COMPLETE = intent();
    world.db.loseNextResponse();
    await expect(
      world.conversions.complete(approverA, offer.id, { intent_id: COMPLETE }),
    ).rejects.toMatchObject({ code: 'ECONNRESET' });
    expect(employments()).toHaveLength(1);
    expect(conversions()).toHaveLength(1);
    expect(conversions()[0]).toMatchObject({
      state: 'completed',
      employment_id: employments()[0].id,
    });

    // Approver A loses authority during onboarding: the retry is re-validated and refused.
    world.grants.set(APPROVER_A, []);
    expect(
      await codeOf(
        world.conversions.complete(approverA, offer.id, {
          intent_id: COMPLETE,
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_CONVERSION_APPROVER_NOT_AUTHORIZED);
    expect(employments()).toHaveLength(1);

    // A newly authorized approver retries by the same intent and reconciles the one employment.
    world.grants.set(APPROVER_B, ['recruitment.conversion.complete']);
    const reconciled = await world.conversions.complete(approverB, offer.id, {
      intent_id: COMPLETE,
    });
    expect(reconciled).toEqual({
      offer_id: offer.id,
      state: 'completed',
      employment_id: employments()[0].id,
      side_effects: { roleGrants: 0, sessions: 0, accounts: 0, payees: 0 },
    });

    // A fresh intent cannot duplicate the employment, and a completed conversion cannot be abandoned.
    expect(
      await codeOf(
        world.conversions.complete(approverB, offer.id, {
          intent_id: intent(),
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_CONVERSION_ALREADY_COMPLETED);
    expect(
      await codeOf(
        world.conversions.abandon(approverB, offer.id, { intent_id: intent() }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_CONVERSION_ALREADY_COMPLETED);

    // Exactly one employment relationship; no duplicate person, payee, role or account.
    expect(employments()).toHaveLength(1);
    expect(employments()[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      offer_id: offer.id,
    });
    expect(
      Object.keys(employments()[0]).filter((key) =>
        FORBIDDEN_EMPLOYMENT_KEYS.test(key),
      ),
    ).toEqual([]);
    expect(
      world.db
        .auditRows()
        .filter(
          (row) => row.resourceType === 'recruitment_employment_conversion',
        ),
    ).toHaveLength(1);
    expect(world.db.foreign()).toEqual([]);
  });
});
