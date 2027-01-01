import { randomUUID } from 'crypto';
import { ForbiddenException, type Type } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { AuditService } from '../audit/audit.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  RECRUITMENT_CAPABILITIES,
  type RecruitmentCapability,
} from './capabilities/recruitment.capabilities';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import { RecruitmentAccommodationsService } from '../recruitment/recruitment-accommodations.service';
import { RecruitmentAppealsController } from '../recruitment/recruitment-appeals.controller';
import { RecruitmentAppealsService } from '../recruitment/recruitment-appeals.service';
import { RecruitmentApplicationReviewService } from '../recruitment/recruitment-application-review.service';
import { RecruitmentApplicationVersionsController } from '../recruitment/recruitment-application-versions.controller';
import { RecruitmentApplicationVersionsService } from '../recruitment/recruitment-application-versions.service';
import { RecruitmentApplicationsController } from '../recruitment/recruitment-applications.controller';
import { RecruitmentApplicationsService } from '../recruitment/recruitment-applications.service';
import { RecruitmentAssessmentsController } from '../recruitment/recruitment-assessments.controller';
import { RecruitmentAssessmentsService } from '../recruitment/recruitment-assessments.service';
import {
  DenyAllRecruitmentGrantSource,
  RecruitmentCapabilityGuard,
  type RecruitmentGrantSource,
} from '../recruitment/recruitment-capability.guard';
import { RecruitmentChecksController } from '../recruitment/recruitment-checks.controller';
import { RecruitmentChecksService } from '../recruitment/recruitment-checks.service';
import { RecruitmentConversionController } from '../recruitment/recruitment-conversion.controller';
import { RecruitmentConversionService } from '../recruitment/recruitment-conversion.service';
import { RecruitmentDecisionsController } from '../recruitment/recruitment-decisions.controller';
import { RecruitmentDecisionsService } from '../recruitment/recruitment-decisions.service';
import { RecruitmentDeliveriesController } from '../recruitment/recruitment-deliveries.controller';
import { RecruitmentDeliveriesService } from '../recruitment/recruitment-deliveries.service';
import { UnverifiedRecruitmentFileContract } from '../recruitment/recruitment-file-contract';
import { RecruitmentOfferReadsController } from '../recruitment/recruitment-offer-reads.controller';
import { RecruitmentOfferReadsService } from '../recruitment/recruitment-offer-reads.service';
import { RecruitmentOffersController } from '../recruitment/recruitment-offers.controller';
import { RecruitmentOffersService } from '../recruitment/recruitment-offers.service';
import { RecruitmentPublicIntakeDisabledGuard } from '../recruitment/recruitment-public-intake-disabled.guard';
import { RecruitmentPublicController } from '../recruitment/recruitment-public.controller';
import { RecruitmentReadCapabilityGuard } from '../recruitment/recruitment-read-capability.guard';
import type { RecruitmentRequisitionContentDto } from '../recruitment/recruitment-requisition.dto';
import { RecruitmentRequisitionReviewController } from '../recruitment/recruitment-requisition-review.controller';
import { RecruitmentRequisitionReviewService } from '../recruitment/recruitment-requisition-review.service';
import { RecruitmentRequisitionsController } from '../recruitment/recruitment-requisitions.controller';
import { RecruitmentRequisitionsService } from '../recruitment/recruitment-requisitions.service';
import { recruitmentActorOf } from '../recruitment/recruitment-actor.helper';

// The live grant re-read and the second-person rule are proved through the routes
// in recruitment-second-person.route.http.spec.ts; this file is about the rest.
jest.mock('../recruitment/recruitment-live-grant.helper', () => ({
  assertRecruitmentGrantNow: jest.fn(),
  refuseOwnRecord: jest.fn(),
  refuseOwnRequisition: jest.fn(),
  refuseOwnCase: jest.fn(),
}));

// D5 acceptance anchors for BPA-RECRUITMENT (features/anchors/BPA-RECRUITMENT.json,
// PRODUCT-D5-BPA-RECRUITMENT). Each case asserts the Gherkin scenario of the
// same id in features/feature-32-recruitment.md ("Acceptance Criteria
// (Gherkin)") at the controller/guard level:
//
//   1. every route the scenario uses is denied while no grant exists
//      (OWNER-GRANT-001: DenyAllRecruitmentGrantSource is the bound source, and
//      a role label such as `admin` grants nothing);
//   2. the public applicant surface answers its disabled state (O-32-1:
//      RecruitmentPublicIntakeDisabledGuard, RELEASE.OPERATION.DISABLED);
//   3. with a TEST grant source, the scenario's behaviour holds when the route
//      is admitted by the real capability guard and served by the real
//      controller and services over one in-memory recruitment database.
//
// SupabaseGuard and RolesGuard establish the session and school scope before
// the capability guard runs; this suite supplies that established request and
// drives the guard that decides. The in-memory database implements only the
// recruitment tables, serializes transactions, rolls a failed one back, can
// lose the response of a committed one, and records any access to a table
// outside recruitment (roles, staff, payees, accounts, notifications).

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
 * One in-memory recruitment database shared by every controller and service of
 * a scenario. Transactions run one at a time and roll back on throw;
 * `loseNextResponse` makes the next committed transaction answer with a
 * connection error; `insert` places a fixture row directly (outside any route).
 */
function createRecruitmentDb(seed: Partial<Record<string, Row[]>> = {}) {
  let state: { rows: Record<string, Row[]>; audit: Row[] } = {
    rows: Object.fromEntries(TABLES.map((name) => [name, [] as Row[]])),
    audit: [],
  };
  const foreign: string[] = [];
  let lostResponses = 0;
  let queue: Promise<unknown> = Promise.resolve();
  const uniqueError = () =>
    Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });

  const insert = (name: string, data: Row): Row => {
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
  };
  for (const [name, rows] of Object.entries(seed)) {
    for (const row of rows ?? []) insert(name, row);
  }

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
      create: async ({ data }: { data: Row }) => insert(name, data),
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
    insert,
    rows: (name: string): Row[] => structuredClone(state.rows[name]),
    auditRows: (): Row[] => structuredClone(state.audit),
    foreign: (): string[] => [...foreign],
    loseNextResponse: () => {
      lostResponses += 1;
    },
  };
}

// --------------------------------------------- two tenants, two sibling schools

const TENANT_1 = '7e000000-0000-4000-8000-000000000001';
const TENANT_2 = '7e000000-0000-4000-8000-000000000002';
const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '0b000000-0000-4000-8000-00000000000b';
const SCHOOL_C = '0c000000-0000-4000-8000-00000000000c';

/** Separately constructed actors (Gherkin: authorized, conflicted, unauthorized, cross-school). */
const MANAGER = '5c000000-0000-4000-8000-0000000000a1';
const INTERVIEWER_1 = '5c000000-0000-4000-8000-0000000000b1';
const INTERVIEWER_2 = '5c000000-0000-4000-8000-0000000000b2';
const CONFLICTED = '5c000000-0000-4000-8000-0000000000d1';
const UNNAMED = '5c000000-0000-4000-8000-0000000000e1';
const CLERK = '5c000000-0000-4000-8000-0000000000f1';
const APPROVER_A = '5c000000-0000-4000-8000-0000000000c1';
const APPROVER_B = '5c000000-0000-4000-8000-0000000000c2';
const OUTSIDER_B = '5c000000-0000-4000-8000-0000000000ab';
const OUTSIDER_T2 = '5c000000-0000-4000-8000-0000000000ac';

const HOME: Record<string, { tenant: string; schools: string[] }> = {
  [OUTSIDER_B]: { tenant: TENANT_1, schools: [SCHOOL_B] },
  [OUTSIDER_T2]: { tenant: TENANT_2, schools: [SCHOOL_C] },
};

const REVIEWING: RecruitmentCapability[] = [
  'recruitment.application.review',
  'recruitment.interview.score',
  'recruitment.decision.record',
];

/** The TEST grants (OWNER-GRANT-001 is undecided; production binds DenyAllRecruitmentGrantSource). */
const TEST_GRANTS: Record<string, RecruitmentCapability[]> = {
  [MANAGER]: [
    'recruitment.requisition.publish',
    'recruitment.application.review',
    'recruitment.offer.issue',
    'recruitment.offer.withdraw',
    'recruitment.check.manage',
  ],
  [INTERVIEWER_1]: REVIEWING,
  [INTERVIEWER_2]: REVIEWING,
  [CONFLICTED]: [...REVIEWING, 'recruitment.requisition.publish'],
  [UNNAMED]: REVIEWING,
  [OUTSIDER_B]: [...RECRUITMENT_CAPABILITIES],
  [OUTSIDER_T2]: [...RECRUITMENT_CAPABILITIES],
};

const CRITERIA = ['teaching_certificate', 'literacy_instruction'];
const SCORES = { teaching_certificate: 4, literacy_instruction: 3 };

const CONTENT: RecruitmentRequisitionContentDto = {
  purpose: 'Grade 4 class teacher',
  essential_criteria: CRITERIA,
  location: 'Main campus',
  terms_ref: 'terms-2027-v1',
  compensation_min: '1200.00',
  compensation_max: '1500.00',
  currency: 'KES',
  reviewer_ids: [INTERVIEWER_1, INTERVIEWER_2, CONFLICTED],
  conflict_declarations: [CONFLICTED],
  outreach_channels: ['school-website'],
};

const APPLICANT = {
  full_name: 'Amina Otieno',
  contact_email: 'amina.otieno@example.test',
  qualifications: 'B.Ed (Primary)',
  availability: 'January 2027',
};

const intent = () => randomUUID();

function requestOf(userId: string): RoleScopedRequest {
  const home = HOME[userId] ?? { tenant: TENANT_1, schools: [SCHOOL_A] };
  return {
    user: { sub: userId, tenant_id: home.tenant },
    organizationScope: { tenantWide: false, organizationIds: home.schools },
    // A role label never grants a recruitment capability.
    userRoles: ['admin'],
  } as unknown as RoleScopedRequest;
}

function policy(tenant: string, school: string, versionNo = 7): Row {
  return {
    tenant_id: tenant,
    organization_id: school,
    version_no: versionNo,
    status: 'published',
    required_application_fields: [
      'full_name',
      'contact_email',
      'qualifications',
    ],
  };
}

const reflector = new Reflector();

/** Runs the route's own recruitment guard (the one its controller declares) for this request. */
async function admit(
  controller: Type<unknown>,
  handlerName: string,
  grants: RecruitmentGrantSource,
  req: RoleScopedRequest,
): Promise<void> {
  const handler: unknown = Reflect.get(controller.prototype, handlerName);
  if (typeof handler !== 'function') {
    throw new Error(`${controller.name}.${handlerName} is not a route`);
  }
  const declared: unknown = Reflect.getMetadata(GUARDS_METADATA, controller);
  const guards: unknown[] = Array.isArray(declared) ? declared : [];
  const guard = guards.includes(RecruitmentReadCapabilityGuard)
    ? new RecruitmentReadCapabilityGuard(reflector, grants)
    : guards.includes(RecruitmentCapabilityGuard)
      ? new RecruitmentCapabilityGuard(reflector, grants)
      : null;
  if (!guard) {
    throw new Error(`${controller.name} declares no recruitment guard`);
  }
  await guard.canActivate(new ExecutionContextHost([req], controller, handler));
}

type Route = [Type<unknown>, string];

/** Every listed route refuses with 403 while the bound grant source grants nothing. */
async function expectDeniedByDefault(routes: Route[], userIds: string[]) {
  const denyAll = new DenyAllRecruitmentGrantSource();
  for (const userId of userIds) {
    for (const [controller, handlerName] of routes) {
      await expect(
        admit(controller, handlerName, denyAll, requestOf(userId)),
      ).rejects.toBeInstanceOf(ForbiddenException);
    }
  }
}

function createWorld() {
  const db = createRecruitmentDb({
    recruitment_policy_versions: [
      policy(TENANT_1, SCHOOL_A),
      policy(TENANT_1, SCHOOL_B),
      policy(TENANT_2, SCHOOL_C),
    ],
  });
  const grants = new Map<string, RecruitmentCapability[]>(
    Object.entries(TEST_GRANTS),
  );
  const grantSource: RecruitmentGrantSource = {
    capabilitiesOf: (actor) => Promise.resolve(grants.get(actor.userId) ?? []),
  };
  const files = new UnverifiedRecruitmentFileContract();
  const { prisma, audit } = db;
  const applicationReview = new RecruitmentApplicationReviewService(prisma);
  const c = {
    requisitions: new RecruitmentRequisitionsController(
      new RecruitmentRequisitionsService(prisma, audit),
    ),
    requisitionReview: new RecruitmentRequisitionReviewController(
      new RecruitmentRequisitionReviewService(prisma),
    ),
    applications: new RecruitmentApplicationsController(
      new RecruitmentApplicationsService(prisma, audit, files),
    ),
    versions: new RecruitmentApplicationVersionsController(
      new RecruitmentApplicationVersionsService(prisma, audit, files),
      applicationReview,
    ),
    checks: new RecruitmentChecksController(
      new RecruitmentChecksService(prisma, audit),
    ),
    assessments: new RecruitmentAssessmentsController(
      new RecruitmentAssessmentsService(prisma, audit),
      new RecruitmentAccommodationsService(prisma, audit),
    ),
    decisions: new RecruitmentDecisionsController(
      new RecruitmentDecisionsService(prisma, audit),
    ),
    appeals: new RecruitmentAppealsController(
      new RecruitmentAppealsService(prisma, audit),
    ),
    offers: new RecruitmentOffersController(
      new RecruitmentOffersService(prisma, audit),
    ),
    offerReads: new RecruitmentOfferReadsController(
      new RecruitmentOfferReadsService(prisma),
    ),
    deliveries: new RecruitmentDeliveriesController(
      new RecruitmentDeliveriesService(prisma, audit),
    ),
    conversion: new RecruitmentConversionController(
      new RecruitmentConversionService(prisma, audit, grantSource),
    ),
  };
  /** Admits the route through its capability guard with the TEST grants, then serves it. */
  const route = async <T>(
    controller: Type<unknown>,
    handlerName: string,
    userId: string,
    call: (req: RoleScopedRequest) => Promise<T>,
  ): Promise<T> => {
    const req = requestOf(userId);
    await admit(controller, handlerName, grantSource, req);
    return call(req);
  };
  const requisitionsService = new RecruitmentRequisitionsService(prisma, audit);
  return { db, grants, grantSource, c, route, requisitionsService };
}

type World = ReturnType<typeof createWorld>;

/**
 * PROVISIONAL (b0101): the route refuses a one-person supersession, because it
 * would publish its own author's content. The retention rule stays proven on
 * the service, which the route no longer calls.
 */
async function supersedeRefusedThenRetained(w: World, id: string) {
  await expect(
    w.route(
      RecruitmentRequisitionsController,
      'supersede',
      MANAGER,
      async (req) =>
        w.c.requisitions.supersede(
          id,
          { intent_id: intent(), location: 'Annex campus' },
          req,
        ),
    ),
  ).rejects.toThrow('RECRUITMENT_SECOND_PERSON_REQUIRED');
  const req = requestOf(MANAGER);
  return w.requisitionsService.supersede(recruitmentActorOf(req), id, {
    intent_id: intent(),
    location: 'Annex campus',
  });
}

async function createDraft(
  w: World,
  content: Partial<RecruitmentRequisitionContentDto> = CONTENT,
  by = MANAGER,
) {
  return w.route(RecruitmentRequisitionsController, 'create', by, (req) =>
    w.c.requisitions.create(
      { intent_id: intent(), organization_id: SCHOOL_A, ...content },
      req,
    ),
  );
}

async function publish(
  w: World,
  id: string,
  reviewedRevision: number,
  by = MANAGER,
  intentId = intent(),
) {
  return w.route(RecruitmentRequisitionsController, 'publish', by, (req) =>
    w.c.requisitions.publish(
      id,
      { intent_id: intentId, reviewed_revision: reviewedRevision },
      req,
    ),
  );
}

async function publishedRequisition(w: World) {
  const draft = await createDraft(w);
  return publish(w, draft.id, draft.revision);
}

async function submit(
  w: World,
  requisitionId: string,
  fields: Record<string, unknown> = APPLICANT,
  intentId = intent(),
  by = MANAGER,
) {
  return w.route(RecruitmentApplicationsController, 'submit', by, (req) =>
    w.c.applications.submit(
      requisitionId,
      { intent_id: intentId, fields },
      req,
    ),
  );
}

async function score(
  w: World,
  applicationId: string,
  interviewer: string,
  criterionVersion: number,
) {
  return w.route(
    RecruitmentAssessmentsController,
    'recordAssessment',
    interviewer,
    (req) =>
      w.c.assessments.recordAssessment(
        applicationId,
        {
          intent_id: intent(),
          criterion_version: criterionVersion,
          scores: SCORES,
          notes: 'Structured lesson demonstration observed.',
        },
        req,
      ),
  );
}

async function packetOf(w: World, applicationId: string, by = INTERVIEWER_1) {
  return w.route(
    RecruitmentApplicationVersionsController,
    'packet',
    by,
    (req) => w.c.versions.packet(applicationId, req),
  );
}

interface DecisionInput {
  application_version: number;
  criteria_revision: number;
  evidence_digest: string;
  outcome: 'proceed' | 'decline';
  reasons: string[];
}

async function decide(
  w: World,
  applicationId: string,
  by: string,
  input: DecisionInput,
  intentId = intent(),
) {
  return w.route(RecruitmentDecisionsController, 'record', by, (req) =>
    w.c.decisions.record(applicationId, { intent_id: intentId, ...input }, req),
  );
}

/** Publish -> application -> two scorecards -> one decision, all through admitted routes. */
async function decidedApplication(w: World) {
  const requisition = await publishedRequisition(w);
  const application = await submit(w, requisition.id);
  const cards = [
    await score(w, application.id, INTERVIEWER_1, requisition.revision),
    await score(w, application.id, INTERVIEWER_2, requisition.revision),
  ];
  const packet = await packetOf(w, application.id);
  const decision = await decide(w, application.id, INTERVIEWER_1, {
    application_version: packet.version,
    criteria_revision: packet.criteria_revision ?? 0,
    evidence_digest: packet.evidence_digest,
    outcome: 'proceed',
    reasons: cards.map((card) => `scorecard:${card.id}`),
  });
  return { requisition, application, cards, packet, decision };
}

async function issuedOffer(w: World) {
  const hired = await decidedApplication(w);
  const offer = await w.route(
    RecruitmentOffersController,
    'issue',
    MANAGER,
    (req) =>
      w.c.offers.issue(
        {
          intent_id: intent(),
          requisition_id: hired.requisition.id,
          application_id: hired.application.id,
          compensation_min: '1300.00',
          compensation_max: '1400.00',
          currency: 'KES',
          start_date: '2027-01-15',
          terms_ref: 'offer-terms-2027-v1',
        },
        req,
      ),
  );
  return { ...hired, offer };
}

async function acceptedOffer(w: World) {
  const issued = await issuedOffer(w);
  const accepted = await w.route(
    RecruitmentOffersController,
    'accept',
    MANAGER,
    (req) =>
      w.c.offers.accept(
        issued.offer.id,
        {
          intent_id: intent(),
          terms_digest: issued.offer.terms_digest,
          acceptance_evidence_ref: 'signed-acceptance-2026-11-12',
        },
        req,
      ),
  );
  return { ...issued, offer: accepted };
}

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainException) return error.code;
    if (error instanceof ForbiddenException) return 'FORBIDDEN';
    const code: unknown =
      error !== null && typeof error === 'object'
        ? Reflect.get(error, 'code')
        : undefined;
    if (typeof code === 'string') return code;
    throw error;
  }
  throw new Error('expected a refusal');
}

function settledCode(result: PromiseSettledResult<unknown>): string {
  if (result.status === 'fulfilled') return 'fulfilled';
  const reason: unknown = result.reason;
  if (reason instanceof DomainException) return reason.code;
  if (reason instanceof ForbiddenException) return 'FORBIDDEN';
  const code: unknown =
    reason !== null && typeof reason === 'object'
      ? Reflect.get(reason, 'code')
      : undefined;
  return typeof code === 'string' ? code : 'unknown';
}

const DECISION_WORDS = /rank|score|recommend|decision|fit|honest|perform/i;
const FORBIDDEN_EMPLOYMENT_KEYS =
  /role|grant|account|payee|user|session|staff|person|password|credential/i;

describe('BPA-RECRUITMENT acceptance (features/feature-32-recruitment.md, Acceptance Criteria (Gherkin))', () => {
  it('acceptance: BP-EMPLOYMENT-CONVERSION-AC-001: Retry onboarding after ambiguous response and changed authority', async () => {
    const w = createWorld();
    const { offer } = await acceptedOffer(w);
    const employments = () => w.db.rows('recruitment_employment_relationships');
    const complete = (by: string, intentId: string) =>
      w.route(RecruitmentConversionController, 'complete', by, (req) =>
        w.c.conversion.complete(offer.id, { intent_id: intentId }, req),
      );

    await expectDeniedByDefault(
      [
        [RecruitmentConversionController, 'complete'],
        [RecruitmentConversionController, 'abandon'],
      ],
      [APPROVER_A, MANAGER],
    );
    // Before any grant the approver is refused at the route; nothing is written.
    expect(await codeOf(complete(APPROVER_A, intent()))).toBe('FORBIDDEN');
    expect(employments()).toHaveLength(0);

    // Given an accepted offer and a hiring approver (TEST grant).
    w.grants.set(APPROVER_A, ['recruitment.conversion.complete']);
    // An abandoned conversion is explicit and recoverable.
    const abandoned = await w.route(
      RecruitmentConversionController,
      'abandon',
      APPROVER_A,
      (req) => w.c.conversion.abandon(offer.id, { intent_id: intent() }, req),
    );
    expect(abandoned).toMatchObject({
      state: 'abandoned',
      employment_id: null,
    });
    expect(employments()).toHaveLength(0);

    // Onboarding resumes; it commits but the response is ambiguous.
    const ONBOARD = intent();
    w.db.loseNextResponse();
    expect(await codeOf(complete(APPROVER_A, ONBOARD))).toBe('ECONNRESET');
    expect(employments()).toHaveLength(1);

    // The approver's authority changes: the route refuses, and the service re-validates even if a guard were bypassed.
    w.grants.set(APPROVER_A, []);
    expect(await codeOf(complete(APPROVER_A, ONBOARD))).toBe('FORBIDDEN');
    expect(
      await codeOf(
        w.c.conversion.complete(
          offer.id,
          { intent_id: ONBOARD },
          requestOf(APPROVER_A),
        ),
      ),
    ).toBe(ErrorCode.RECRUITMENT_CONVERSION_APPROVER_NOT_AUTHORIZED);

    // Cross-school and cross-tenant approvers holding the capability see nothing.
    expect(await codeOf(complete(OUTSIDER_B, ONBOARD))).toBe(
      ErrorCode.RESOURCE_NOT_FOUND,
    );
    expect(await codeOf(complete(OUTSIDER_T2, intent()))).toBe(
      ErrorCode.RESOURCE_NOT_FOUND,
    );

    // A newly authorized approver retries the same onboarding intent: one employment is reconciled.
    w.grants.set(APPROVER_B, ['recruitment.conversion.complete']);
    const reconciled = await complete(APPROVER_B, ONBOARD);
    expect(reconciled).toEqual({
      offer_id: offer.id,
      state: 'completed',
      employment_id: employments()[0].id,
      side_effects: { roleGrants: 0, sessions: 0, accounts: 0, payees: 0 },
    });
    expect(await codeOf(complete(APPROVER_B, intent()))).toBe(
      ErrorCode.RECRUITMENT_CONVERSION_ALREADY_COMPLETED,
    );

    // No duplicate person, payee or role.
    expect(employments()).toHaveLength(1);
    expect(
      Object.keys(employments()[0]).filter((key) =>
        FORBIDDEN_EMPLOYMENT_KEYS.test(key),
      ),
    ).toEqual([]);
    expect(w.db.foreign()).toEqual([]);
  });

  it('acceptance: BP-EMPLOYMENT-OFFER-AC-001: Race accept/withdraw/reject with lost response', async () => {
    const w = createWorld();
    const { offer, decision } = await issuedOffer(w);
    const issuedRow = w.db.rows('recruitment_offers')[0];

    await expectDeniedByDefault(
      [
        [RecruitmentOffersController, 'issue'],
        [RecruitmentOffersController, 'accept'],
        [RecruitmentOffersController, 'reject'],
        [RecruitmentOffersController, 'withdraw'],
        [RecruitmentOfferReadsController, 'reconcile'],
        [RecruitmentDeliveriesController, 'record'],
      ],
      [MANAGER, CLERK],
    );
    // Withdrawal is its own capability: issuing rights alone do not admit it.
    w.grants.set(CLERK, ['recruitment.offer.issue']);
    expect(
      await codeOf(
        admit(
          RecruitmentOffersController,
          'withdraw',
          w.grantSource,
          requestOf(CLERK),
        ),
      ),
    ).toBe('FORBIDDEN');

    // When accept, withdraw and reject race and the response to the committed one is lost...
    const ACCEPT = intent();
    const WITHDRAW = intent();
    const REJECT = intent();
    const attempts = [
      {
        operation: 'offer.accept' as const,
        state: 'accepted',
        intentId: ACCEPT,
        run: () =>
          w.route(RecruitmentOffersController, 'accept', MANAGER, (req) =>
            w.c.offers.accept(
              offer.id,
              {
                intent_id: ACCEPT,
                terms_digest: offer.terms_digest,
                acceptance_evidence_ref: 'signed-acceptance-2026-11-12',
              },
              req,
            ),
          ),
      },
      {
        operation: 'offer.withdraw' as const,
        state: 'withdrawn',
        intentId: WITHDRAW,
        run: () =>
          w.route(RecruitmentOffersController, 'withdraw', MANAGER, (req) =>
            w.c.offers.withdraw(offer.id, { intent_id: WITHDRAW }, req),
          ),
      },
      {
        operation: 'offer.reject' as const,
        state: 'rejected',
        intentId: REJECT,
        run: () =>
          w.route(RecruitmentOffersController, 'reject', MANAGER, (req) =>
            w.c.offers.reject(offer.id, { intent_id: REJECT }, req),
          ),
      },
    ];
    w.db.loseNextResponse();
    const results = await Promise.allSettled(
      attempts.map((attempt) => attempt.run()),
    );
    const codes = results.map(settledCode);

    // ...then exactly one versioned offer outcome remains.
    expect(codes.filter((code) => code === 'ECONNRESET')).toHaveLength(1);
    expect(
      codes.filter(
        (code) => code === ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT,
      ),
    ).toHaveLength(2);
    const winner = attempts[codes.indexOf('ECONNRESET')];
    const offers = w.db.rows('recruitment_offers');
    expect(offers).toHaveLength(1);
    expect(offers[0]).toMatchObject({
      version_no: 1,
      state: winner.state,
      terms_digest: issuedRow.terms_digest,
      compensation_min: issuedRow.compensation_min,
      compensation_max: issuedRow.compensation_max,
    });

    // The lost response reconciles by intent through the read route.
    const reconciled = await w.route(
      RecruitmentOfferReadsController,
      'reconcile',
      MANAGER,
      (req) =>
        w.c.offerReads.reconcile(
          winner.intentId,
          { operation: winner.operation },
          req,
        ),
    );
    expect(reconciled.offer).toMatchObject({
      id: offer.id,
      state: winner.state,
    });

    // The notification provider fails: delivery is shown as failed, and the terms do not change.
    const decidedRow = w.db.rows('recruitment_offers')[0];
    const failed = await w.route(
      RecruitmentDeliveriesController,
      'record',
      MANAGER,
      (req) =>
        w.c.deliveries.record(
          offer.id,
          { intent_id: intent(), channel: 'email', accepted: false },
          req,
        ),
    );
    expect(failed.delivery.state).toBe('failed');
    const unconfirmed = await w.route(
      RecruitmentDeliveriesController,
      'record',
      MANAGER,
      (req) =>
        w.c.deliveries.record(
          offer.id,
          { intent_id: intent(), channel: 'sms', accepted: true },
          req,
        ),
    );
    expect(unconfirmed.delivery.state).toBe('failed');
    expect(w.db.rows('recruitment_offers')).toEqual([decidedRow]);
    expect(
      w.db
        .rows('recruitment_offer_deliveries')
        .filter((row) => row.state === 'delivered'),
    ).toHaveLength(0);

    // Appeal stays available on the decision behind the offer and retains the original.
    const appeal = await w.route(
      RecruitmentAppealsController,
      'record',
      MANAGER,
      (req) =>
        w.c.appeals.record(
          decision.id,
          {
            intent_id: intent(),
            kind: 'appeal',
            statement: 'I ask for the offer outcome to be reviewed.',
          },
          req,
        ),
    );
    expect(appeal).toMatchObject({
      decision_id: decision.id,
      original_retained: true,
      original_outcome: 'proceed',
    });
    expect(w.db.foreign()).toEqual([]);
  });

  it('acceptance: BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001: Interviewers use the same approved criterion version and minimized notes', async () => {
    const w = createWorld();
    const requisition = await publishedRequisition(w);
    const application = await submit(w, requisition.id);

    await expectDeniedByDefault(
      [
        [RecruitmentAssessmentsController, 'recordAssessment'],
        [RecruitmentAssessmentsController, 'recordAccommodation'],
        [RecruitmentChecksController, 'record'],
        [RecruitmentChecksController, 'list'],
        [RecruitmentChecksController, 'dispute'],
        [RecruitmentChecksController, 'resolve'],
        [RecruitmentApplicationVersionsController, 'packet'],
      ],
      [INTERVIEWER_1, MANAGER],
    );

    // Both interviewers score against the same approved criterion version, with minimised notes.
    const first = await score(
      w,
      application.id,
      INTERVIEWER_1,
      requisition.revision,
    );
    const second = await score(
      w,
      application.id,
      INTERVIEWER_2,
      requisition.revision,
    );
    expect(first.criterion_version).toBe(requisition.revision);
    expect(second.criterion_version).toBe(requisition.revision);
    expect(Object.keys(first.scores ?? {}).sort()).toEqual(
      [...CRITERIA].sort(),
    );
    expect(Object.keys(first)).not.toContain('accommodation');

    // Another criterion version, an unnamed, a conflicted or a cross-school interviewer is refused.
    expect(
      await codeOf(
        score(w, application.id, INTERVIEWER_1, requisition.revision + 1),
      ),
    ).toBe(ErrorCode.RECRUITMENT_ASSESSMENT_CRITERION_MISMATCH);
    expect(
      await codeOf(score(w, application.id, UNNAMED, requisition.revision)),
    ).toBe(ErrorCode.RECRUITMENT_ASSESSMENT_NOT_AUTHORIZED);
    expect(
      await codeOf(score(w, application.id, CONFLICTED, requisition.revision)),
    ).toBe(ErrorCode.RECRUITMENT_ASSESSMENT_REVIEWER_CONFLICTED);
    expect(
      await codeOf(score(w, application.id, OUTSIDER_B, requisition.revision)),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(w.db.rows('recruitment_assessments')).toHaveLength(2);

    // An accommodation is recorded apart from the scorecards and never enters them.
    await w.route(
      RecruitmentAssessmentsController,
      'recordAccommodation',
      INTERVIEWER_1,
      (req) =>
        w.c.assessments.recordAccommodation(
          application.id,
          { intent_id: intent(), note: 'Ground-floor interview room.' },
          req,
        ),
    );
    expect(
      w.db
        .rows('recruitment_assessments')
        .map((row) => JSON.stringify(row))
        .join(' '),
    ).not.toContain('Ground-floor');

    // A background source with a basis, a verified source and recorded relevance, in a restricted audience.
    const check = await w.route(
      RecruitmentChecksController,
      'record',
      MANAGER,
      (req) =>
        w.c.checks.record(
          application.id,
          {
            intent_id: intent(),
            kind: 'background',
            basis: 'legal_basis',
            source_ref: 'police-clearance-ref-0001',
            verified_source: true,
            relevance_note: 'Required for regulated work with children.',
          },
          req,
        ),
    );
    expect(check).toMatchObject({
      audience: 'restricted',
      usable_for_decision: true,
    });
    const before = await packetOf(w, application.id);
    expect(before.checks).toEqual([{ id: check.id, kind: 'background' }]);

    // Protected evidence is visible only to its restricted audience.
    expect(
      await codeOf(
        w.route(RecruitmentChecksController, 'list', INTERVIEWER_1, (req) =>
          w.c.checks.list(application.id, {}, req),
        ),
      ),
    ).toBe('FORBIDDEN');

    // The applicant disputes the source: it leaves the decision packet and the evidence digest moves.
    await w.route(RecruitmentChecksController, 'dispute', MANAGER, (req) =>
      w.c.checks.dispute(
        application.id,
        check.id,
        { intent_id: intent() },
        req,
      ),
    );
    const disputed = await packetOf(w, application.id);
    expect(disputed.checks).toEqual([]);
    expect(disputed.excluded_check_count).toBe(1);
    expect(disputed.evidence_digest).not.toBe(before.evidence_digest);

    // A decision prepared on the disputed evidence cannot commit.
    expect(
      await codeOf(
        decide(w, application.id, INTERVIEWER_1, {
          application_version: before.version,
          criteria_revision: before.criteria_revision ?? 0,
          evidence_digest: before.evidence_digest,
          outcome: 'decline',
          reasons: [`check:${check.id}`],
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_DECISION_STALE_EVIDENCE);
    expect(w.db.rows('recruitment_decisions')).toHaveLength(0);

    // Only the authorized dispute process lets the source back in.
    await w.route(RecruitmentChecksController, 'resolve', MANAGER, (req) =>
      w.c.checks.resolve(
        application.id,
        check.id,
        { intent_id: intent(), outcome: 'allow' },
        req,
      ),
    );
    const allowed = await packetOf(w, application.id);
    expect(allowed.checks).toEqual([{ id: check.id, kind: 'background' }]);
    expect(w.db.foreign()).toEqual([]);
  });

  it('acceptance: BP-RECRUITMENT-CRITERIA-AC-001: Publish a requisition only when versioned job purpose, essential criteria, location/terms', async () => {
    const w = createWorld();

    await expectDeniedByDefault(
      [
        [RecruitmentRequisitionsController, 'create'],
        [RecruitmentRequisitionsController, 'edit'],
        [RecruitmentRequisitionsController, 'publish'],
        [RecruitmentRequisitionsController, 'supersede'],
        [RecruitmentRequisitionReviewController, 'checklist'],
        [RecruitmentRequisitionReviewController, 'reviewStatus'],
      ],
      [MANAGER, CONFLICTED],
    );
    // A staff user without the publish capability is refused at the route.
    expect(await codeOf(createDraft(w, CONTENT, CLERK))).toBe('FORBIDDEN');

    // Each incomplete requisition is refused before publication.
    const parts: Array<[string, Partial<RecruitmentRequisitionContentDto>]> = [
      ['purpose', { purpose: undefined }],
      ['essential_criteria', { essential_criteria: [] }],
      ['location', { location: undefined }],
      ['terms_ref', { terms_ref: undefined }],
      ['compensation_min', { compensation_min: undefined }],
      ['compensation_max', { compensation_max: undefined }],
      ['reviewer_ids', { reviewer_ids: [] }],
      ['outreach_channels', { outreach_channels: [] }],
    ];
    for (const [missing, override] of parts) {
      const draft = await createDraft(w, { ...CONTENT, ...override });
      const refusal = await publish(w, draft.id, draft.revision).then(
        () => null,
        (error: unknown) => error,
      );
      expect(refusal).toBeInstanceOf(DomainException);
      if (!(refusal instanceof DomainException)) continue;
      expect(refusal.code).toBe(ErrorCode.RECRUITMENT_REQUISITION_INCOMPLETE);
      expect(JSON.stringify(refusal.getResponse())).toContain(missing);
    }
    expect(
      w.db
        .rows('recruitment_requisitions')
        .filter((row) => row.status === 'published'),
    ).toHaveLength(0);

    // The complete requisition publishes.
    const complete = await createDraft(w);
    const published = await publish(w, complete.id, complete.revision);
    expect(published).toMatchObject({ id: complete.id, status: 'published' });

    // A later edit invalidates the stale review of the earlier version.
    const draft = await createDraft(w);
    const edited = await w.route(
      RecruitmentRequisitionsController,
      'edit',
      MANAGER,
      (req) =>
        w.c.requisitions.edit(
          draft.id,
          {
            intent_id: intent(),
            expected_revision: draft.revision,
            location: 'Annex campus',
          },
          req,
        ),
    );
    expect(edited.revision).toBe(draft.revision + 1);
    const review = await w.route(
      RecruitmentRequisitionReviewController,
      'reviewStatus',
      MANAGER,
      (req) =>
        w.c.requisitionReview.reviewStatus(draft.id, draft.revision, req),
    );
    expect(review.review_valid).toBe(false);
    expect(await codeOf(publish(w, draft.id, draft.revision))).toBe(
      ErrorCode.RECRUITMENT_REQUISITION_STALE_DRAFT,
    );

    // Conflicted, cross-school and cross-tenant actors are refused before publication.
    expect(
      await codeOf(publish(w, edited.id, edited.revision, CONFLICTED)),
    ).toBe(ErrorCode.RECRUITMENT_REQUISITION_ACTOR_CONFLICTED);
    expect(
      await codeOf(publish(w, edited.id, edited.revision, OUTSIDER_B)),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(publish(w, edited.id, edited.revision, OUTSIDER_T2)),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        w.route(
          RecruitmentRequisitionsController,
          'create',
          OUTSIDER_B,
          (req) =>
            w.c.requisitions.create(
              { intent_id: intent(), organization_id: SCHOOL_A, ...CONTENT },
              req,
            ),
        ),
      ),
    ).toBe(ErrorCode.RECRUITMENT_REQUISITION_SCOPE_MISMATCH);

    // The reviewed current revision then publishes.
    const current = await publish(w, edited.id, edited.revision);
    expect(current.status).toBe('published');
    expect(w.db.foreign()).toEqual([]);
  });

  it('acceptance: BP-RECRUITMENT-DATA-MINIMIZATION-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo', async () => {
    const w = createWorld();
    const requisition = await publishedRequisition(w);

    await expectDeniedByDefault(
      [
        [RecruitmentApplicationsController, 'submit'],
        [RecruitmentApplicationVersionsController, 'packet'],
        [RecruitmentApplicationVersionsController, 'correct'],
      ],
      [MANAGER, INTERVIEWER_1],
    );

    // Protected traits, photograph, family or health data, credit or social-media fields are refused at intake.
    const unauthorized: Record<string, unknown>[] = [
      { photo: 'photo-file-ref' },
      { date_of_birth: '1990-01-01' },
      { gender: 'female' },
      { religion: 'any' },
      { marital_status: 'married' },
      { family_status: 'two children' },
      { health: 'none' },
      { disability: 'none' },
      { credit_history: 'good' },
      { social_media: '@handle' },
      { favourite_team: 'unexpected input' },
    ];
    for (const extra of unauthorized) {
      expect(
        await codeOf(submit(w, requisition.id, { ...APPLICANT, ...extra })),
      ).toBe(ErrorCode.RECRUITMENT_APPLICATION_FIELD_NOT_PERMITTED);
    }
    // ...nothing is persisted.
    expect(w.db.rows('recruitment_applications')).toHaveLength(0);
    expect(w.db.rows('recruitment_application_intents')).toHaveLength(0);
    expect(
      w.db
        .auditRows()
        .filter((row) => row.resourceType === 'recruitment_application'),
    ).toHaveLength(0);

    // A permitted application keeps only the minimum fields.
    const accepted = await submit(w, requisition.id);
    expect(Object.keys(accepted.fields ?? {}).sort()).toEqual(
      Object.keys(APPLICANT).sort(),
    );

    // Even a stored row carrying protected keys never reaches the reviewer packet.
    const legacy = w.db.insert('recruitment_applications', {
      tenant_id: TENANT_1,
      organization_id: SCHOOL_A,
      requisition_id: requisition.id,
      requisition_revision: requisition.revision,
      fields: {
        ...APPLICANT,
        photo: 'photo-file-ref',
        date_of_birth: '1990-01-01',
        health: 'none',
        social_media: '@handle',
      },
      submitted_by_user_id: MANAGER,
    });
    const packet = await packetOf(w, String(legacy.id));
    expect(Object.keys(packet.fields).sort()).toEqual(
      Object.keys(APPLICANT).sort(),
    );
    expect(JSON.stringify(packet.fields)).not.toMatch(
      /photo|1990-01-01|@handle|health/,
    );
    expect(w.db.foreign()).toEqual([]);
  });

  it('acceptance: BP-RECRUITMENT-HUMAN-DECISION-AC-001: A completeness or factual calculation cannot auto-rank, recommend', async () => {
    const w = createWorld();
    const requisition = await publishedRequisition(w);
    const application = await submit(w, requisition.id, {
      full_name: APPLICANT.full_name,
      contact_email: APPLICANT.contact_email,
    });

    await expectDeniedByDefault(
      [
        [RecruitmentDecisionsController, 'record'],
        [RecruitmentApplicationVersionsController, 'completeness'],
      ],
      [INTERVIEWER_1, MANAGER],
    );

    // A factual completeness calculation reports missing fields and nothing else.
    const completeness = await w.route(
      RecruitmentApplicationVersionsController,
      'completeness',
      INTERVIEWER_1,
      (req) => w.c.versions.completeness(application.id, req),
    );
    expect(completeness).toMatchObject({
      missing: ['qualifications'],
      complete: false,
    });
    expect(Object.keys(completeness).join(' ')).not.toMatch(DECISION_WORDS);
    expect(w.db.rows('recruitment_decisions')).toHaveLength(0);
    expect(w.db.rows('recruitment_applications')[0].status).toBe('submitted');

    const packet = await packetOf(w, application.id);
    const input: DecisionInput = {
      application_version: packet.version,
      criteria_revision: packet.criteria_revision ?? 0,
      evidence_digest: packet.evidence_digest,
      outcome: 'decline',
      reasons: [
        `application:${application.id}:v${packet.version}:qualifications-missing`,
      ],
    };

    // Only the authorized, conflict-checked human records the decision.
    expect(await codeOf(decide(w, application.id, CLERK, input))).toBe(
      'FORBIDDEN',
    );
    expect(await codeOf(decide(w, application.id, UNNAMED, input))).toBe(
      ErrorCode.RECRUITMENT_DECISION_NOT_AUTHORIZED,
    );
    expect(await codeOf(decide(w, application.id, CONFLICTED, input))).toBe(
      ErrorCode.RECRUITMENT_DECISION_REVIEWER_CONFLICTED,
    );
    expect(await codeOf(decide(w, application.id, OUTSIDER_B, input))).toBe(
      ErrorCode.RESOURCE_NOT_FOUND,
    );
    expect(await codeOf(decide(w, application.id, OUTSIDER_T2, input))).toBe(
      ErrorCode.RESOURCE_NOT_FOUND,
    );
    expect(
      await codeOf(
        decide(w, application.id, INTERVIEWER_1, { ...input, reasons: [] }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_DECISION_REASONS_REQUIRED);
    expect(w.db.rows('recruitment_decisions')).toHaveLength(0);

    // The decision carries its source-linked reasons.
    const decision = await decide(w, application.id, INTERVIEWER_1, input);
    expect(decision).toMatchObject({
      application_id: application.id,
      outcome: 'decline',
      reasons: input.reasons,
      evidence_digest: packet.evidence_digest,
    });
    expect(w.db.rows('recruitment_decisions')).toEqual([
      expect.objectContaining({ reviewer_user_id: INTERVIEWER_1 }),
    ]);
    expect(w.db.foreign()).toEqual([]);
  });

  it('acceptance: BP-RECRUITMENT-CRITERIA-AC-002: Given a complete approved requisition draft, the authorized actor publishes exactly that version', async () => {
    const w = createWorld();

    await expectDeniedByDefault(
      [
        [RecruitmentRequisitionsController, 'publish'],
        [RecruitmentRequisitionsController, 'supersede'],
      ],
      [MANAGER],
    );

    // Publish, lose the acknowledgement, retry, then replay: exactly that version, one outcome.
    const draft = await createDraft(w);
    const PUBLISH = intent();
    w.db.loseNextResponse();
    expect(
      await codeOf(publish(w, draft.id, draft.revision, MANAGER, PUBLISH)),
    ).toBe('ECONNRESET');
    const retried = await publish(
      w,
      draft.id,
      draft.revision,
      MANAGER,
      PUBLISH,
    );
    const replayed = await publish(
      w,
      draft.id,
      draft.revision,
      MANAGER,
      PUBLISH,
    );
    expect(retried).toMatchObject({
      id: draft.id,
      revision: draft.revision,
      status: 'published',
      published_by_user_id: MANAGER,
    });
    expect(replayed).toEqual(retried);
    expect(
      w.db
        .auditRows()
        .filter(
          (row) =>
            row.resourceId === draft.id &&
            row.resourceType === 'recruitment_requisition' &&
            row.action === 'UPDATE',
        ),
    ).toHaveLength(1);

    // Wrong school, missing criteria, missing compensation, a conflicted actor and a stale draft refuse.
    const other = await createDraft(w);
    expect(await codeOf(publish(w, other.id, other.revision, OUTSIDER_B))).toBe(
      ErrorCode.RESOURCE_NOT_FOUND,
    );
    const noCriteria = await createDraft(w, {
      ...CONTENT,
      essential_criteria: [],
    });
    expect(await codeOf(publish(w, noCriteria.id, noCriteria.revision))).toBe(
      ErrorCode.RECRUITMENT_REQUISITION_INCOMPLETE,
    );
    const noPay = await createDraft(w, {
      ...CONTENT,
      compensation_min: undefined,
      compensation_max: undefined,
    });
    expect(await codeOf(publish(w, noPay.id, noPay.revision))).toBe(
      ErrorCode.RECRUITMENT_REQUISITION_INCOMPLETE,
    );
    expect(await codeOf(publish(w, other.id, other.revision, CONFLICTED))).toBe(
      ErrorCode.RECRUITMENT_REQUISITION_ACTOR_CONFLICTED,
    );
    expect(await codeOf(publish(w, other.id, other.revision + 1))).toBe(
      ErrorCode.RECRUITMENT_REQUISITION_STALE_DRAFT,
    );

    // Superseding retains the prior version and submits, decides and dispatches nothing.
    const successor = await supersedeRefusedThenRetained(w, draft.id);
    expect(successor).toMatchObject({
      requisition_key: retried.requisition_key,
      version_no: retried.version_no + 1,
      status: 'published',
      location: 'Annex campus',
    });
    const prior = w.db
      .rows('recruitment_requisitions')
      .find((row) => row.id === draft.id);
    expect(prior).toMatchObject({
      status: 'superseded',
      location: 'Main campus',
    });
    expect(w.db.rows('recruitment_applications')).toHaveLength(0);
    expect(w.db.rows('recruitment_decisions')).toHaveLength(0);
    expect(w.db.rows('recruitment_offers')).toHaveLength(0);

    // A policy approved after the draft was checked makes the draft stale before publication.
    w.db.insert('recruitment_policy_versions', policy(TENANT_1, SCHOOL_A, 8));
    expect(await codeOf(publish(w, other.id, other.revision))).toBe(
      ErrorCode.RECRUITMENT_REQUISITION_STALE_DRAFT,
    );
    // No outreach was dispatched: there is no outreach operation in this module.
    expect(w.db.foreign()).toEqual([]);
  });

  it('acceptance: BP-RECRUITMENT-DATA-MINIMIZATION-AC-002: A prospective applicant can submit the accessible minimum application for the exact published', async () => {
    const w = createWorld();

    // O-32-1: the prospective-applicant surface is compiled but unadmitted in release 1.
    const publicGuards: unknown = Reflect.getMetadata(
      GUARDS_METADATA,
      RecruitmentPublicController,
    );
    expect(publicGuards).toEqual([RecruitmentPublicIntakeDisabledGuard]);
    expect(
      await codeOf(
        Promise.resolve().then(() =>
          new RecruitmentPublicIntakeDisabledGuard().canActivate(),
        ),
      ),
    ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(
      await codeOf(
        Promise.resolve().then(() =>
          new RecruitmentPublicController().list({}),
        ),
      ),
    ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    await expectDeniedByDefault(
      [
        [RecruitmentApplicationsController, 'submit'],
        [RecruitmentApplicationVersionsController, 'correct'],
        [RecruitmentApplicationVersionsController, 'withdraw'],
      ],
      [MANAGER],
    );

    // The minimum application is recorded against the exact published requisition (staff intake).
    const requisition = await publishedRequisition(w);
    const SUBMIT = intent();
    w.db.loseNextResponse();
    expect(await codeOf(submit(w, requisition.id, APPLICANT, SUBMIT))).toBe(
      'ECONNRESET',
    );
    const resubmitted = await submit(w, requisition.id, APPLICANT, SUBMIT);
    const replayed = await submit(w, requisition.id, APPLICANT, SUBMIT);
    expect(replayed).toEqual(resubmitted);
    expect(resubmitted).toMatchObject({
      requisition_id: requisition.id,
      requisition_revision: requisition.revision,
      version: 1,
    });
    expect(w.db.rows('recruitment_applications')).toHaveLength(1);

    // A second applicant with the same contact detail is a separate person, flagged for human review.
    const second = await submit(w, requisition.id, {
      ...APPLICANT,
      full_name: 'Achieng Otieno',
    });
    expect(second.id).not.toBe(resubmitted.id);
    expect(second.duplicate_review_flag).toBe(true);
    expect(
      w.db
        .rows('recruitment_applications')
        .find((row) => row.id === resubmitted.id),
    ).toMatchObject({
      duplicate_review_flag: false,
      fields: expect.objectContaining({ full_name: 'Amina Otieno' }),
    });

    // Unauthorized field or file, unpublished or other-school requisitions: typed refusals.
    expect(
      await codeOf(submit(w, requisition.id, { ...APPLICANT, age: 30 })),
    ).toBe(ErrorCode.RECRUITMENT_APPLICATION_FIELD_NOT_PERMITTED);
    expect(
      await codeOf(
        submit(w, requisition.id, { ...APPLICANT, cv_file_ref: 'file-123' }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_APPLICATION_FILE_NOT_USABLE);
    const draft = await createDraft(w);
    expect(await codeOf(submit(w, draft.id))).toBe(
      ErrorCode.RECRUITMENT_REQUISITION_NOT_PUBLISHED,
    );
    expect(
      await codeOf(submit(w, requisition.id, APPLICANT, intent(), OUTSIDER_B)),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);

    // A correction appends a version; withdrawal keeps the record.
    const corrected = await w.route(
      RecruitmentApplicationVersionsController,
      'correct',
      MANAGER,
      (req) =>
        w.c.versions.correct(
          resubmitted.id,
          {
            intent_id: intent(),
            expected_version: 1,
            fields: { ...APPLICANT, qualifications: 'B.Ed (Primary), PGDE' },
          },
          req,
        ),
    );
    expect(corrected.version).toBe(2);
    expect(w.db.rows('recruitment_application_versions')).toEqual([
      expect.objectContaining({
        application_id: resubmitted.id,
        version: 1,
        fields: APPLICANT,
      }),
    ]);
    const withdrawn = await w.route(
      RecruitmentApplicationVersionsController,
      'withdraw',
      MANAGER,
      (req) =>
        w.c.versions.withdraw(resubmitted.id, { intent_id: intent() }, req),
    );
    expect(withdrawn.status).toBe('withdrawn');
    expect(withdrawn.fields).toMatchObject({
      qualifications: 'B.Ed (Primary), PGDE',
    });

    // A stale (superseded) requisition admits no new application.
    await supersedeRefusedThenRetained(w, requisition.id);
    expect(await codeOf(submit(w, requisition.id))).toBe(
      ErrorCode.RECRUITMENT_REQUISITION_NOT_PUBLISHED,
    );

    // Submission creates no admission, account, employee, offer, payee or role and sends nothing.
    expect(w.db.rows('recruitment_offers')).toHaveLength(0);
    expect(w.db.rows('recruitment_decisions')).toHaveLength(0);
    expect(w.db.rows('recruitment_employment_relationships')).toHaveLength(0);
    expect(w.db.rows('recruitment_offer_deliveries')).toHaveLength(0);
    expect(w.db.foreign()).toEqual([]);
  });

  it('acceptance: BP-RECRUITMENT-HUMAN-DECISION-AC-002: An authorized conflict-checked reviewer records one decision and its source-linked reasons using', async () => {
    const w = createWorld();
    const requisition = await publishedRequisition(w);
    const application = await submit(w, requisition.id);

    await expectDeniedByDefault(
      [
        [RecruitmentDecisionsController, 'record'],
        [RecruitmentAppealsController, 'record'],
        [RecruitmentAppealsController, 'list'],
      ],
      [INTERVIEWER_1, INTERVIEWER_2, MANAGER],
    );

    const packet = await packetOf(w, application.id);
    const base: DecisionInput = {
      application_version: packet.version,
      criteria_revision: packet.criteria_revision ?? 0,
      evidence_digest: packet.evidence_digest,
      outcome: 'proceed',
      reasons: [`application:${application.id}:v${packet.version}`],
    };

    // Two conflicting decisions race: one is recorded, the other refuses without overwriting it.
    const contenders = [
      { by: INTERVIEWER_1, input: base, intentId: intent() },
      {
        by: INTERVIEWER_2,
        input: { ...base, outcome: 'decline' as const },
        intentId: intent(),
      },
    ];
    const race = await Promise.allSettled(
      contenders.map(({ by, input, intentId }) =>
        decide(w, application.id, by, input, intentId),
      ),
    );
    const codes = race.map(settledCode);
    expect(codes.filter((code) => code === 'fulfilled')).toHaveLength(1);
    expect(codes).toContain(ErrorCode.RECRUITMENT_DECISION_CONCURRENT);
    const stored = w.db.rows('recruitment_decisions');
    expect(stored).toHaveLength(1);

    // Replay of the winning request returns the same result.
    const winner = contenders[codes.indexOf('fulfilled')];
    const replay = await decide(
      w,
      application.id,
      winner.by,
      winner.input,
      winner.intentId,
    );
    expect(replay.id).toBe(stored[0].id);
    expect(replay.reasons).toEqual(base.reasons);
    expect(stored[0]).toMatchObject({ reviewer_user_id: winner.by });

    // Stale evidence or criteria, an unauthorized or conflicted reviewer refuse; the record is unchanged.
    const refusals = [
      await codeOf(
        decide(w, application.id, INTERVIEWER_1, {
          ...base,
          evidence_digest: '0'.repeat(64),
        }),
      ),
      await codeOf(
        decide(w, application.id, INTERVIEWER_1, {
          ...base,
          criteria_revision: base.criteria_revision + 1,
        }),
      ),
      await codeOf(decide(w, application.id, UNNAMED, base)),
      await codeOf(decide(w, application.id, CONFLICTED, base)),
    ];
    expect(refusals).toEqual([
      ErrorCode.RECRUITMENT_DECISION_STALE_EVIDENCE,
      ErrorCode.RECRUITMENT_DECISION_STALE_EVIDENCE,
      ErrorCode.RECRUITMENT_DECISION_NOT_AUTHORIZED,
      ErrorCode.RECRUITMENT_DECISION_REVIEWER_CONFLICTED,
    ]);
    expect(w.db.rows('recruitment_decisions')).toEqual(stored);

    // Appeal and correction are appended beside the decision and retain the original evidence and outcome.
    const decisionId = String(stored[0].id);
    for (const kind of ['appeal', 'correction'] as const) {
      const appeal = await w.route(
        RecruitmentAppealsController,
        'record',
        MANAGER,
        (req) =>
          w.c.appeals.record(
            decisionId,
            {
              intent_id: intent(),
              kind,
              statement: `Applicant ${kind} request.`,
            },
            req,
          ),
      );
      expect(appeal).toMatchObject({
        decision_id: decisionId,
        kind,
        original_retained: true,
        original_evidence_digest: stored[0].evidence_digest,
        original_outcome: stored[0].outcome,
      });
    }
    const appeals = await w.route(
      RecruitmentAppealsController,
      'list',
      MANAGER,
      (req) => w.c.appeals.list(decisionId, {}, req),
    );
    expect(appeals.data).toHaveLength(2);
    expect(w.db.rows('recruitment_decisions')).toEqual(stored);

    // Recording a decision issues or accepts no offer, converts nothing, grants nothing, notifies nobody.
    expect(w.db.rows('recruitment_offers')).toHaveLength(0);
    expect(w.db.rows('recruitment_offer_operation_intents')).toHaveLength(0);
    expect(w.db.rows('recruitment_employment_relationships')).toHaveLength(0);
    expect(w.db.rows('recruitment_employment_conversions')).toHaveLength(0);
    expect(w.db.rows('recruitment_offer_deliveries')).toHaveLength(0);
    expect(w.db.foreign()).toEqual([]);
  });
});
