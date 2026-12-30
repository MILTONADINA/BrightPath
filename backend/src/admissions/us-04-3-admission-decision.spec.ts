import { readFileSync } from 'fs';
import { join } from 'path';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { UserRole } from '../auth/roles.decorator';
import { AdmissionsCapability } from '../common/capabilities/admissions.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { AdmissionsDecisionController } from './admissions-decision.controller';
import { AdmissionsDecisionService } from './admissions-decision.service';
import {
  ADMISSIONS_DECISION_CANDIDATES,
  loadDecidableApplication,
} from './admissions-decision-helper';
import { composeNoticeFor } from './admissions-outbox-relay-helper';
import { AdmissionsSchoolScope } from './admissions-school-scope.helper';
import {
  AdmissionsChannelResult,
  AdmissionsNotificationChannelAdapter,
} from './admissions-notification-channel.adapter';
import { composeAdmissionNotice } from './admissions-notice-composer.helper';
import { AdmissionsOutboxRelayService } from './admissions-outbox-relay.service';
import { AdmissionsOfferResponseService } from './admissions-offer-response.service';
import { ADMISSIONS_RESPONDENT_AUTHORITY } from './admissions-respondent-authority';
import { AdmissionsRespondOfferDto } from './dto/respond-offer.dto';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import { RecordDecisionDto } from './dto/record-decision.dto';
import {
  build as buildCapacity,
  codeOf,
  dto as capacityDto,
  offerId,
  requestAs as capacityRequestAs,
  TENANT as CAPACITY_TENANT,
} from './testing/admissions-capacity.spec-helper';
import {
  deliveryAttemptsDelegate,
  outboxDelegate,
} from './testing/admissions-outbox-test-double';
import {
  admissionsScopeProviders,
  userRolesDouble,
} from './testing/admissions-scope-test-double';

// US-04.3 (features/feature-04-admissions.md), implemented by FR-004 with the
// FR-021 outbox and FR-019 idempotency. The real decision controller and service
// run against an in-memory Prisma double that honours where clauses, version
// compare-and-set, rollback and P2002, and whose surface holds ONLY admissions
// delegates (so an enrolment, payment or offer write would throw). Gaps the
// implementation does not yet cover are it.todo entries naming the gap.

const TENANT = '10000000-0000-4000-8000-0000000a0403';
const SCHOOL = '20000000-0000-4000-8000-0000000a0403';
const APPLICATION = '30000000-0000-4000-8000-0000000a0403';
const SUBMITTED = '30000000-0000-4000-8000-0000000a0404';
const DECIDER = '50000000-0000-4000-8000-0000000a0403';
const INTENT = 'intent-us043-decision';
const CAPACITY_V1 = '60000000-0000-4000-8000-0000000a0403';
const CAPACITY_V2 = '60000000-0000-4000-8000-0000000a0404';
const POLICY_V1 = '70000000-0000-4000-8000-0000000a0403';
const POLICY_V2 = '70000000-0000-4000-8000-0000000a0404';
const PROGRAMME = '80000000-0000-4000-8000-0000000a0403';
const PERIOD = '90000000-0000-4000-8000-0000000a0403';

type Row = Record<string, unknown>;

interface Seed {
  outboxFails?: boolean;
  only?: readonly AdmissionsCapability[];
  candidates?: readonly string[];
}

/** findFirst over a versioned table, honouring `orderBy: { version: 'desc' }`. */
function findVersioned(rows: Row[], args: { where?: Row; orderBy?: Row }) {
  const found = rows.filter((row) => matches(row, args.where));
  if (args.orderBy?.version === 'desc') {
    found.sort((a, b) => Number(b.version) - Number(a.version));
  }
  return found[0] ?? null;
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (value && typeof value === 'object' && 'in' in value) {
      return (value as { in: unknown[] }).in.includes(row[key]);
    }
    return row[key] === value;
  });
}

function createDouble(seed: Seed) {
  const tables: Record<string, Row[]> = {
    admission_applications: [
      {
        id: APPLICATION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state: 'UNDER_REVIEW',
        version: 1,
      },
      {
        id: SUBMITTED,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state: 'SUBMITTED',
        version: 1,
      },
    ],
    admission_reviews: [
      {
        id: 'review-us043',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: APPLICATION,
        review_state: 'READY_FOR_DECISION',
      },
      {
        id: 'review-us043-submitted',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: SUBMITTED,
        review_state: 'READY_FOR_DECISION',
      },
    ],
    admission_decisions: [],
    admission_outbox: [],
    admission_capacity_versions: [
      {
        id: CAPACITY_V1,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        programme_id: PROGRAMME,
        period_id: PERIOD,
        version: 1,
        capacity: 30,
      },
    ],
    admission_policy_versions: [
      {
        id: POLICY_V1,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        policy_kind: 'ADMISSION_CRITERIA',
        version: 1,
      },
    ],
    admission_notice_delivery_attempts: [],
  };
  const outbox = outboxDelegate(() => tables.admission_outbox);
  const prisma = {
    admission_outbox: seed.outboxFails
      ? {
          ...outbox,
          create: () => Promise.reject(new Error('outbox unavailable')),
        }
      : outbox,
    user_roles: userRolesDouble(TENANT, [
      { role: UserRole.REGISTRAR, organization_id: SCHOOL },
    ]),
    admission_applications: {
      findFirst: async (args: { where?: Row }) =>
        tables.admission_applications.find((row) => matches(row, args.where)),
      updateMany: async (args: { where?: Row; data: Row }) => {
        const targets = tables.admission_applications.filter((row) =>
          matches(row, args.where),
        );
        for (const row of targets) {
          for (const [key, value] of Object.entries(args.data)) {
            row[key] =
              value && typeof value === 'object' && 'increment' in value
                ? Number(row[key]) + Number(value.increment)
                : value;
          }
        }
        return { count: targets.length };
      },
    },
    admission_reviews: {
      findFirst: async (args: { where?: Row }) =>
        tables.admission_reviews.find((row) => matches(row, args.where)) ??
        null,
    },
    admission_capacity_versions: {
      findFirst: async (args: { where?: Row; orderBy?: Row }) =>
        findVersioned(tables.admission_capacity_versions, args),
    },
    admission_policy_versions: {
      findFirst: async (args: { where?: Row; orderBy?: Row }) =>
        findVersioned(tables.admission_policy_versions, args),
    },
    admission_decisions: {
      updateMany: async (args: { where?: Row; data: Row }) => {
        const targets = tables.admission_decisions.filter((row) =>
          Object.entries(args.where ?? {}).every(([key, value]) =>
            value && typeof value === 'object' && 'not' in value
              ? row[key] !== (value as { not: unknown }).not
              : row[key] === value,
          ),
        );
        for (const row of targets) Object.assign(row, args.data);
        return { count: targets.length };
      },
      findFirst: async (args: { where?: Row }) =>
        tables.admission_decisions.find((row) => matches(row, args.where)) ??
        null,
      create: async (args: { data: Row }) => {
        if (
          tables.admission_decisions.some(
            (row) =>
              row.tenant_id === args.data.tenant_id &&
              (row.intent_id === args.data.intent_id ||
                row.application_id === args.data.application_id),
          )
        ) {
          throw new Prisma.PrismaClientKnownRequestError('Unique constraint', {
            code: 'P2002',
            clientVersion: 'test',
          });
        }
        const row: Row = {
          id: `decision-us043-${tables.admission_decisions.length + 1}`,
          decision_version: 1,
          notice_state: 'PENDING',
          created_at: new Date('2026-11-10T13:00:00Z'),
          ...args.data,
        };
        tables.admission_decisions.push(row);
        return row;
      },
    },
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      const snapshot = JSON.stringify(tables);
      try {
        return await fn(prisma);
      } catch (error) {
        const restored = JSON.parse(snapshot) as Record<string, Row[]>;
        for (const name of Object.keys(tables)) {
          tables[name].splice(0, tables[name].length, ...restored[name]);
        }
        throw error;
      }
    },
  };
  return { prisma, tables };
}

async function harness(
  seed: Seed = {},
  wrap: <T extends object>(db: T) => T = (db) => db,
) {
  const double = createDouble(seed);
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const db = wrap(double.prisma);
  const moduleRef = await Test.createTestingModule({
    controllers: [AdmissionsDecisionController],
    providers: [
      AdmissionsDecisionService,
      AdmissionsReleaseGuard,
      { provide: PrismaService, useValue: db },
      ...admissionsScopeProviders(db, seed.only),
      { provide: AuditService, useValue: audit },
      ...(seed.candidates
        ? [
            {
              provide: ADMISSIONS_DECISION_CANDIDATES,
              useValue: {
                candidatesFor: jest.fn().mockResolvedValue(seed.candidates),
              },
            },
          ]
        : []),
    ],
  }).compile();
  return {
    controller: moduleRef.get(AdmissionsDecisionController),
    scope: moduleRef.get(AdmissionsSchoolScope),
    double,
    audit,
  };
}

function dto(overrides: Partial<RecordDecisionDto> = {}): RecordDecisionDto {
  return Object.assign(new RecordDecisionDto(), {
    intent_id: INTENT,
    organization_id: SCHOOL,
    outcome: 'ADMIT',
    reasons: ['Meets published criterion 2.1 (evidence request v2)'],
    base_versions: {
      application_version: 1,
      capacity_version_id: CAPACITY_V1,
      policy_version_id: POLICY_V1,
    },
    conflict_declaration: false,
    ...overrides,
  });
}

function decider(): Request {
  return { user: { sub: DECIDER, tenant_id: TENANT } } as Request;
}

/** The relay's view of the decision double plus the delivery-attempt table. */
function relayPrisma(double: ReturnType<typeof createDouble>) {
  const relay: Row = {
    admission_outbox: double.prisma.admission_outbox,
    admission_decisions: double.prisma.admission_decisions,
    admission_notice_delivery_attempts: deliveryAttemptsDelegate(
      () => double.tables.admission_notice_delivery_attempts,
    ),
    admission_offers: { findFirst: async () => null },
    tenants: { findUnique: async () => ({ timezone: 'Africa/Nairobi' }) },
  };
  relay.$transaction = <T>(fn: (tx: unknown) => Promise<T>) => fn(relay);
  return relay;
}

// ---- Offer-response boundary (FR-007 service, FR-021 atomic fact) ----
const OFFER = 'a0000000-0000-4000-8000-0000000a0403';
const RESERVATION = 'b0000000-0000-4000-8000-0000000a0403';
const RESPONDENT = 'c0000000-0000-4000-8000-0000000a0403';
const NOW = new Date('2026-11-12T08:00:00Z');

function respondDto(): AdmissionsRespondOfferDto {
  return Object.assign(new AdmissionsRespondOfferDto(), {
    intent_id: 'intent-us043-respond',
    organization_id: SCHOOL,
    response: 'DECLINED',
    offer_version: 1,
  });
}

function matchesFilter(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, expected]) => {
    const actual = row[key];
    if (
      expected &&
      typeof expected === 'object' &&
      !(expected instanceof Date)
    ) {
      const filter = expected as { in?: unknown[]; gt?: Date };
      if (filter.in) return filter.in.includes(actual);
      if (filter.gt) {
        return actual instanceof Date && actual.getTime() > filter.gt.getTime();
      }
    }
    return actual === expected;
  });
}

function tableDelegate(rows: () => Row[]) {
  return {
    findFirst: async (args: { where?: Row }) =>
      rows().find((row) => matchesFilter(row, args.where)) ?? null,
    updateMany: async (args: { where?: Row; data: Row }) => {
      const targets = rows().filter((row) => matchesFilter(row, args.where));
      for (const row of targets) {
        for (const [key, value] of Object.entries(args.data)) {
          row[key] =
            value && typeof value === 'object' && 'increment' in value
              ? Number(row[key]) +
                Number((value as { increment: number }).increment)
              : value;
        }
      }
      return { count: targets.length };
    },
    create: async (args: { data: Row }) => {
      const row: Row = {
        id: `row-${rows().length + 1}`,
        created_at: NOW,
        ...args.data,
      };
      rows().push(row);
      return row;
    },
  };
}

/**
 * The real AdmissionsOfferResponseService over an in-memory double with
 * transaction rollback. `failure` makes the audit or the outbox write of the
 * response's own fact fail, after the offer, reservation and application moved.
 */
async function offerResponseHarness(failure: 'audit' | 'outbox' | null) {
  const tables: Record<string, Row[]> = {
    admission_offers: [
      {
        id: OFFER,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: APPLICATION,
        offer_state: 'ISSUED',
        offer_version: 1,
        expires_at: new Date('2026-11-30T00:00:00Z'),
      },
    ],
    admission_applications: [
      {
        id: APPLICATION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state: 'OFFERED',
        version: 3,
      },
    ],
    admission_capacity_reservations: [
      {
        id: RESERVATION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offer_id: OFFER,
        state: 'RESERVED',
        released_at: null,
      },
    ],
    admission_offer_responses: [],
    admission_withdrawals: [],
    admission_outbox: [],
  };
  const outbox = outboxDelegate(() => tables.admission_outbox);
  const prisma: Row = {
    user_roles: userRolesDouble(TENANT, [
      { role: UserRole.REGISTRAR, organization_id: SCHOOL },
    ]),
    admission_offers: tableDelegate(() => tables.admission_offers),
    admission_applications: tableDelegate(() => tables.admission_applications),
    admission_capacity_reservations: tableDelegate(
      () => tables.admission_capacity_reservations,
    ),
    admission_offer_responses: tableDelegate(
      () => tables.admission_offer_responses,
    ),
    admission_withdrawals: tableDelegate(() => tables.admission_withdrawals),
    admission_outbox: {
      ...outbox,
      create: (args: { data: Row }) =>
        failure === 'outbox' &&
        args.data.event_type === 'ADMISSION_OFFER_RESPONSE_RECORDED'
          ? Promise.reject(new Error('outbox unavailable'))
          : outbox.create(args),
    },
  };
  prisma.$transaction = async <T>(fn: (tx: unknown) => Promise<T>) => {
    const snapshot = structuredClone(tables);
    try {
      return await fn(prisma);
    } catch (error) {
      for (const name of Object.keys(tables)) {
        tables[name].splice(0, tables[name].length, ...snapshot[name]);
      }
      throw error;
    }
  };
  const audit = {
    logAwait: jest.fn(async (fact: { resourceType?: string }) => {
      if (
        failure === 'audit' &&
        fact.resourceType === 'AdmissionOfferResponse'
      ) {
        throw new Error('audit unavailable');
      }
    }),
  };
  const moduleRef = await Test.createTestingModule({
    providers: [
      AdmissionsOfferResponseService,
      { provide: PrismaService, useValue: prisma },
      ...admissionsScopeProviders(prisma as never),
      { provide: AuditService, useValue: audit },
      {
        provide: ADMISSIONS_RESPONDENT_AUTHORITY,
        useValue: {
          resolve: async () => ({ allowed: true, basis: 'APPLICANT' }),
        },
      },
    ],
  }).compile();
  return {
    service: moduleRef.get(AdmissionsOfferResponseService),
    tables,
  };
}

/** The production pipe options (app-setup.ts) applied to a raw decision body. */
function validateBody(body: Row): Promise<unknown> {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  return pipe.transform(body, { type: 'body', metatype: RecordDecisionDto });
}

function rawBody(over: Row = {}): Row {
  return {
    intent_id: INTENT,
    organization_id: SCHOOL,
    outcome: 'ADMIT',
    reasons: ['Meets published criterion 2.1'],
    base_versions: {
      application_version: 1,
      capacity_version_id: CAPACITY_V1,
      policy_version_id: POLICY_V1,
    },
    conflict_declaration: false,
    ...over,
  };
}

const FOREIGN_AGGREGATES = [
  'admission_offers',
  'admission_capacity_reservations',
  'enrollments',
  'enrolments',
  'students',
  'invoices',
  'payments',
];

describe('BPA-ADMISSIONS US-04.3 one authorized, reasoned admission decision', () => {
  it('BP-ADMISSION-DECIDE-AC-001: Admission decision: stale evidence, conflicts, unauthorized reviewers and duplicates keep one appealable decision', async () => {
    // Unauthorized: a caller holding only the review capability cannot decide.
    const unauthorized = await harness({ only: ['admissions.review'] });
    await expect(
      unauthorized.controller.recordDecision(decider(), APPLICATION, dto()),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(unauthorized.double.tables.admission_decisions).toHaveLength(0);

    const { controller, double } = await harness();
    // Stale evidence: a decision from an older application version is refused.
    await expect(
      controller.recordDecision(
        decider(),
        APPLICATION,
        dto({
          intent_id: 'intent-us043-stale',
          base_versions: {
            application_version: 0,
            capacity_version_id: CAPACITY_V1,
            policy_version_id: POLICY_V1,
          },
        }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_DECISION_STALE_EVIDENCE,
    });

    const decision = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto(),
    );
    // Duplicate: a second decision, even with another intent, is refused.
    await expect(
      controller.recordDecision(
        decider(),
        APPLICATION,
        dto({ intent_id: 'intent-us043-second', outcome: 'REJECT' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ADMISSIONS_DECISION_DUPLICATE });

    // Exactly one decision; its notice is PENDING (not delivered) and nothing
    // was enrolled, offered or reserved.
    expect(double.tables.admission_decisions).toHaveLength(1);
    expect(decision).toMatchObject({
      outcome: 'ADMIT',
      notice_state: 'PENDING',
    });
    expect(double.tables.admission_applications[0].state).toBe('DECIDED');
    for (const name of FOREIGN_AGGREGATES) {
      expect(double.prisma).not.toHaveProperty(name);
    }
  });

  it('BP-ADMISSION-DECIDE-AC-001: a decider with a declared or recorded conflict is denied at decision time and nothing is written', async () => {
    // The conflict declaration is a required boolean on the body.
    await expect(
      validateBody(rawBody({ conflict_declaration: undefined })),
    ).rejects.toBeInstanceOf(BadRequestException);

    const { controller, double, audit } = await harness();
    await expect(
      controller.recordDecision(
        decider(),
        APPLICATION,
        dto({ conflict_declaration: true }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_REVIEW_CONFLICT_DECLARED,
    });

    // A conflict already on record for this decider and application also denies.
    double.tables.admission_reviews.push({
      id: 'review-us043-conflicted',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      application_id: APPLICATION,
      reviewer_id: DECIDER,
      review_state: 'IN_REVIEW',
      conflict_declared: true,
    });
    await expect(
      controller.recordDecision(decider(), APPLICATION, dto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_REVIEW_CONFLICT_DECLARED,
    });

    expect(double.tables.admission_decisions).toHaveLength(0);
    expect(double.tables.admission_outbox).toHaveLength(0);
    expect(audit.logAwait).not.toHaveBeenCalled();
    expect(double.tables.admission_applications[0]).toMatchObject({
      state: 'UNDER_REVIEW',
      version: 1,
    });
  });

  it('BP-ADMISSION-DECIDE-AC-001: a capacity version superseded after the packet was read is refused as STALE_CAPACITY', async () => {
    const { controller, double } = await harness();
    double.tables.admission_capacity_versions.push({
      id: CAPACITY_V2,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      programme_id: PROGRAMME,
      period_id: PERIOD,
      version: 2,
      capacity: 25,
    });
    await expect(
      controller.recordDecision(decider(), APPLICATION, dto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_DECISION_STALE_CAPACITY,
    });
    // The in-transaction check rolled every write back.
    expect(double.tables.admission_decisions).toHaveLength(0);
    expect(double.tables.admission_outbox).toHaveLength(0);
    expect(double.tables.admission_applications[0]).toMatchObject({
      state: 'UNDER_REVIEW',
      version: 1,
    });

    // An unknown capacity version is never a current basis either.
    await expect(
      controller.recordDecision(
        decider(),
        APPLICATION,
        dto({
          intent_id: 'intent-us043-unknown-capacity',
          base_versions: {
            application_version: 1,
            capacity_version_id: '60000000-0000-4000-8000-0000000a04ff',
            policy_version_id: POLICY_V1,
          },
        }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_DECISION_STALE_CAPACITY,
    });

    // Re-reading the current packet (capacity v2) decides once.
    const decision = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto({
        intent_id: 'intent-us043-current-capacity',
        base_versions: {
          application_version: 1,
          capacity_version_id: CAPACITY_V2,
          policy_version_id: POLICY_V1,
        },
      }),
    );
    expect(decision.outcome).toBe('ADMIT');
    expect(double.tables.admission_decisions[0].base_versions).toMatchObject({
      capacity_version_id: CAPACITY_V2,
      capacity_version: 2,
    });
  });

  it('BP-BLUEPRINT-0193-R02-AC-001: Admission decision: Applications retain distinct versioned review and offer states', async () => {
    const { controller, double } = await harness();
    await controller.recordDecision(decider(), APPLICATION, dto());

    // The application moved one step (UNDER_REVIEW -> DECIDED) with a version
    // bump; the review row keeps its own state and is untouched.
    expect(double.tables.admission_applications[0]).toMatchObject({
      state: 'DECIDED',
      version: 2,
    });
    expect(double.tables.admission_reviews[0].review_state).toBe(
      'READY_FOR_DECISION',
    );

    // An expired or withdrawn offer cannot be treated as accepted: it cannot even
    // hold a place, the first step toward acceptance.
    for (const offerState of ['EXPIRED', 'WITHDRAWN']) {
      const capacity = await buildCapacity({ capacity: 2, offerState });
      const error = await capacity.controller
        .reserve(capacityRequestAs(CAPACITY_TENANT), offerId(1), capacityDto())
        .catch((caught: unknown) => caught);
      expect(codeOf(error)).toBe(
        ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
      );
      expect(capacity.double.tables.admission_capacity_reservations).toEqual(
        [],
      );
      expect(capacity.double.tables.admission_offers[0].offer_state).toBe(
        offerState,
      );
    }
  });

  it('BP-BLUEPRINT-0195-R02-AC-001: Admission decision: Application validation uses current identity, capacity and evidence versions', async () => {
    const { controller, double } = await harness();
    // The application changed after the packet was read (version 1 -> 2).
    double.tables.admission_applications[0].version = 2;

    await expect(
      controller.recordDecision(decider(), APPLICATION, dto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_DECISION_STALE_EVIDENCE,
    });
    expect(double.tables.admission_decisions).toHaveLength(0);

    // A current scoped review of the current version is then required and works;
    // the decision records the exact version it was made from.
    const current = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto({
        intent_id: 'intent-us043-current',
        base_versions: {
          application_version: 2,
          capacity_version_id: CAPACITY_V1,
          policy_version_id: POLICY_V1,
        },
      }),
    );
    expect(current.application_id).toBe(APPLICATION);
    expect(double.tables.admission_decisions[0].base_versions).toEqual({
      application_version: 2,
      capacity_version_id: CAPACITY_V1,
      capacity_version: 1,
      policy_version_id: POLICY_V1,
      policy_version: 1,
    });
    // No other application (a possible duplicate candidate) was touched.
    expect(double.tables.admission_applications[1]).toMatchObject({
      id: SUBMITTED,
      state: 'SUBMITTED',
      version: 1,
    });
  });

  it('BP-BLUEPRINT-0195-R02-AC-001: duplicate or shared-contact candidates are flagged by application id only and never merged; no source means not evaluated', async () => {
    // No reviewed candidate source is bound: the decision says so instead of guessing.
    const plain = await harness();
    const unevaluated = await plain.controller.recordDecision(
      decider(),
      APPLICATION,
      dto(),
    );
    expect(unevaluated.candidate_warning).toEqual({
      evaluated: false,
      status: 'NO_CANDIDATE_SOURCE',
      candidate_application_ids: [],
    });

    // A bound source answers application ids; the decision flags them and the
    // candidate application is left exactly as it was (no merge, no link).
    const flagged = await harness({ candidates: [SUBMITTED, APPLICATION] });
    const decision = await flagged.controller.recordDecision(
      decider(),
      APPLICATION,
      dto(),
    );
    expect(decision.candidate_warning).toEqual({
      evaluated: true,
      status: 'CANDIDATES_PRESENT',
      candidate_application_ids: [SUBMITTED],
    });
    expect(flagged.double.tables.admission_applications[1]).toEqual({
      id: SUBMITTED,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      state: 'SUBMITTED',
      version: 1,
    });
    expect(flagged.double.tables.admission_decisions).toHaveLength(1);
    // The warning carries no contact field of any kind.
    expect(JSON.stringify(decision.candidate_warning)).not.toMatch(
      /email|phone|contact/i,
    );
  });

  it('BP-BLUEPRINT-0195-R02-AC-001: a policy change after the packet was read invalidates the decision basis (STALE_POLICY) until the current packet is reviewed', async () => {
    const { controller, double } = await harness();
    double.tables.admission_policy_versions.push({
      id: POLICY_V2,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      policy_kind: 'ADMISSION_CRITERIA',
      version: 2,
    });
    await expect(
      controller.recordDecision(decider(), APPLICATION, dto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_DECISION_STALE_POLICY,
    });
    expect(double.tables.admission_decisions).toHaveLength(0);
    expect(double.tables.admission_applications[0].state).toBe('UNDER_REVIEW');

    const current = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto({
        intent_id: 'intent-us043-current-policy',
        base_versions: {
          application_version: 1,
          capacity_version_id: CAPACITY_V1,
          policy_version_id: POLICY_V2,
        },
      }),
    );
    expect(current.application_id).toBe(APPLICATION);
    expect(double.tables.admission_decisions[0].base_versions).toMatchObject({
      policy_version_id: POLICY_V2,
      policy_version: 2,
    });
  });

  it('BP-BLUEPRINT-0196-R01-AC-001: Admission decisions remain human-authorized, reasoned and appealable', async () => {
    // An opaque or transparent score has no field: the production pipe refuses a
    // body that tries to supply one as the basis, and a decision needs reasons.
    await expect(validateBody(rawBody({ score: 87 }))).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      validateBody(rawBody({ auto_decide: true })),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(validateBody(rawBody({ reasons: [] }))).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(validateBody(rawBody())).resolves.toBeInstanceOf(
      RecordDecisionDto,
    );

    // A valid human decider records source-linked reasons; the decision names
    // who decided and which version it read, and creates no notice or placement.
    const { controller, double, audit } = await harness();
    const decision = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto(),
    );
    expect(decision.reasons).toEqual([
      'Meets published criterion 2.1 (evidence request v2)',
    ]);
    expect(double.tables.admission_decisions[0]).toMatchObject({
      decided_by: DECIDER,
      base_versions: { application_version: 1, capacity_version: 1 },
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ userId: DECIDER, action: 'CREATE' }),
      expect.anything(),
    );
    expect(decision.notice_state).toBe('PENDING');
  });

  it('BP-BLUEPRINT-0196-R01-AC-001: a conflicted decider is denied while a valid decider records source-linked reasons', async () => {
    const { controller, double } = await harness();
    await expect(
      controller.recordDecision(
        decider(),
        APPLICATION,
        dto({
          intent_id: 'intent-us043-conflicted',
          conflict_declaration: true,
        }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_REVIEW_CONFLICT_DECLARED,
    });
    expect(double.tables.admission_decisions).toHaveLength(0);

    const valid = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto(),
    );
    expect(valid.reasons).toEqual([
      'Meets published criterion 2.1 (evidence request v2)',
    ]);
  });

  it('BP-BLUEPRINT-0196-R01-AC-001: a transparent score is stored labelled evidence only and can never be the only basis', async () => {
    const score = { value: 87, scale_max: 100, source_ref: 'entry-test-v3' };
    // A score-only basis is refused and nothing is written.
    const { controller, double, audit } = await harness();
    for (const reasons of [
      ['Score 87 of 100'],
      ['Ranked third in the cohort'],
      ['Result of entry-test-v3'],
    ]) {
      await expect(
        controller.recordDecision(
          decider(),
          APPLICATION,
          dto({ reasons, score_evidence: score }),
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.ADMISSIONS_DECISION_SCORE_ONLY_BASIS,
      });
    }
    expect(double.tables.admission_decisions).toHaveLength(0);

    // With a human reason the score is kept as labelled evidence only.
    const decision = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto({
        reasons: [
          'Meets published criterion 2.1 (evidence request v2)',
          'Score 87 of 100 noted as supporting evidence',
        ],
        score_evidence: score,
      }),
    );
    expect(decision.score_evidence).toEqual({
      label: 'EVIDENCE_ONLY',
      ...score,
    });
    expect(double.tables.admission_decisions[0].score_evidence).toEqual({
      label: 'EVIDENCE_ONLY',
      ...score,
    });
    // The score never reaches the audit or outbox fact (FR-020).
    expect(JSON.stringify(double.tables.admission_outbox)).not.toContain(
      'entry-test-v3',
    );
    const auditFacts = audit.logAwait.mock.calls.map((call) => call[0]);
    expect(JSON.stringify(auditFacts)).not.toContain('entry-test-v3');
    expect(JSON.stringify(auditFacts)).not.toMatch(/"value":87|"score/);
  });

  it('BP-BLUEPRINT-0197-R01-AC-001: Admission decision: Admission notice preserves version, local deadline and appeal rights', async () => {
    const { controller, double } = await harness();
    const original = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto(),
    );

    // A recorded decision is never overwritten: a later different decision is
    // refused and the original terms stay as recorded, with their version.
    await expect(
      controller.recordDecision(
        decider(),
        APPLICATION,
        dto({ intent_id: 'intent-us043-overwrite', outcome: 'REJECT' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ADMISSIONS_DECISION_DUPLICATE });
    expect(double.tables.admission_decisions).toEqual([
      expect.objectContaining({
        id: original.id,
        outcome: 'ADMIT',
        decision_version: 1,
      }),
    ]);
  });

  it('BP-BLUEPRINT-0197-R01-AC-001: the accessible notice identifies the current decision and offer version and the appeal right', () => {
    const notice = composeAdmissionNotice({
      kind: 'OFFER',
      decision: { id: 'decision-1', decision_version: 1, outcome: 'ADMIT' },
      currentOffer: {
        id: 'offer-v2',
        offer_version: 2,
        offer_state: 'ISSUED',
        expires_at: new Date('2026-11-19T09:00:00Z'),
        local_deadline: new Date('2026-11-20T00:00:00Z'),
      },
      eventOfferVersion: 1,
      timezone: 'Africa/Nairobi',
    });
    expect(notice).toMatchObject({
      format: 'PLAIN_TEXT',
      decision_id: 'decision-1',
      decision_version: 1,
      offer_id: 'offer-v2',
      offer_version: 2,
      supersedes_earlier_version: true,
      appeal: {
        available: true,
        decision_id: 'decision-1',
        decision_version: 1,
      },
    });
    expect(notice.lines).toEqual(
      expect.arrayContaining([
        'Admission decision version 1: Admitted.',
        'Current offer version 2 (issued).',
        'This notice replaces earlier offer terms. Earlier versions stay in your record.',
        'You can appeal this decision. Quote decision reference decision-1, version 1.',
      ]),
    );
  });

  it('BP-BLUEPRINT-0197-R01-AC-001: the school-local deadline renders identically across device offsets', () => {
    const offer = {
      id: 'offer-1',
      offer_version: 1,
      offer_state: 'ISSUED',
      expires_at: new Date('2026-11-19T09:00:00Z'),
      local_deadline: new Date('2026-11-20T00:00:00Z'),
    };
    const compose = () =>
      composeAdmissionNotice({
        kind: 'OFFER',
        decision: { id: 'decision-1', decision_version: 1, outcome: 'ADMIT' },
        currentOffer: offer,
        eventOfferVersion: 1,
        timezone: 'Africa/Nairobi',
      });
    const originalTz = process.env.TZ;
    const rendered: unknown[] = [];
    try {
      for (const deviceZone of ['UTC', 'America/Los_Angeles', 'Asia/Tokyo']) {
        process.env.TZ = deviceZone;
        rendered.push(compose().deadline);
      }
    } finally {
      process.env.TZ = originalTz;
    }
    // 20 Nov in Nairobi (UTC+3) ends at 21:00Z, shown as 23:59 school time; the
    // later of that and the expiry instant is the last moment to respond.
    expect(rendered[0]).toEqual({
      timezone: 'Africa/Nairobi',
      local_date: '2026-11-20',
      respond_by_local: '2026-11-20 23:59',
      respond_by_utc: '2026-11-20T21:00:00.000Z',
    });
    expect(rendered[1]).toEqual(rendered[0]);
    expect(rendered[2]).toEqual(rendered[0]);
  });

  it('BP-BLUEPRINT-0199-R01-AC-001: Admission decision: Notification failure cannot change an admission decision', async () => {
    const { controller, double } = await harness();
    const decision = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto(),
    );
    const [fact] = double.tables.admission_outbox;
    expect(fact).toMatchObject({
      event_type: 'ADMISSION_DECISION_RECORDED',
      aggregate_id: decision.id,
      delivery_state: 'PENDING',
    });

    // A channel/recipient fails: delivery is external work recorded on the
    // outbox fact, never on the decision.
    fact.delivery_state = 'FAILED';
    fact.attempts = 1;

    // Retrying the same intent returns the same decision; no new decision and
    // no new outbox fact is issued.
    const retried = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto(),
    );
    expect(retried.id).toBe(decision.id);
    expect(retried.outcome).toBe('ADMIT');
    expect(double.tables.admission_decisions).toHaveLength(1);
    expect(double.tables.admission_outbox).toHaveLength(1);
    expect(double.tables.admission_applications[0].state).toBe('DECIDED');
  });

  it('BP-BLUEPRINT-0199-R01-AC-001: a failing channel is recorded truthfully per attempt and retried without issuing another decision', async () => {
    const { controller, double } = await harness();
    const decision = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto(),
    );
    const results: AdmissionsChannelResult[] = [
      { outcome: 'FAILED', failure_code: 'RECIPIENT_UNREACHABLE' },
      { outcome: 'DELIVERED', failure_code: null },
    ];
    const channel: AdmissionsNotificationChannelAdapter = {
      channel: 'SANDBOX',
      deliver: jest.fn(async () => results.shift()!),
    };
    const relay = new AdmissionsOutboxRelayService(
      relayPrisma(double) as never,
      [channel],
    );

    const first = await relay.sweep(new Date('2026-11-10T14:00:00Z'));
    expect(first).toMatchObject({ examined: 1, failed: 1, delivered: 0 });
    expect(double.tables.admission_outbox[0]).toMatchObject({
      delivery_state: 'FAILED',
      attempts: 1,
      delivered_at: null,
    });
    expect(double.tables.admission_notice_delivery_attempts).toEqual([
      expect.objectContaining({
        attempt_no: 1,
        channel: 'SANDBOX',
        outcome: 'FAILED',
        failure_code: 'RECIPIENT_UNREACHABLE',
      }),
    ]);
    expect(double.tables.admission_decisions[0]).toMatchObject({
      id: decision.id,
      outcome: 'ADMIT',
      notice_state: 'FAILED',
    });

    const second = await relay.sweep(new Date('2026-11-10T15:00:00Z'));
    expect(second).toMatchObject({ examined: 1, delivered: 1 });
    expect(double.tables.admission_outbox[0]).toMatchObject({
      delivery_state: 'DELIVERED',
      attempts: 2,
    });
    expect(double.tables.admission_decisions).toEqual([
      expect.objectContaining({
        id: decision.id,
        outcome: 'ADMIT',
        decision_version: 1,
        notice_state: 'DELIVERED',
      }),
    ]);
    expect(double.tables.admission_outbox).toHaveLength(1);

    // A delivered fact is never picked up again.
    const third = await relay.sweep(new Date('2026-11-10T16:00:00Z'));
    expect(third.examined).toBe(0);
    expect(channel.deliver).toHaveBeenCalledTimes(2);
  });

  it('BP-BLUEPRINT-0200-R02-AC-001: Admission decision: Admission transitions commit required audit and intent atomically', async () => {
    // Audit failure at the decision boundary rolls every write back.
    const auditDown = await harness();
    auditDown.audit.logAwait.mockRejectedValueOnce(
      new Error('audit unavailable'),
    );
    await expect(
      auditDown.controller.recordDecision(decider(), APPLICATION, dto()),
    ).rejects.toThrow('audit unavailable');
    expect(auditDown.double.tables.admission_decisions).toHaveLength(0);
    expect(auditDown.double.tables.admission_outbox).toHaveLength(0);
    expect(auditDown.double.tables.admission_applications[0]).toMatchObject({
      state: 'UNDER_REVIEW',
      version: 1,
    });

    // Outbox failure at the decision boundary rolls every write back too.
    const outboxDown = await harness({ outboxFails: true });
    await expect(
      outboxDown.controller.recordDecision(decider(), APPLICATION, dto()),
    ).rejects.toThrow('outbox unavailable');
    expect(outboxDown.double.tables.admission_decisions).toHaveLength(0);
    expect(outboxDown.double.tables.admission_applications[0]).toMatchObject({
      state: 'UNDER_REVIEW',
      version: 1,
    });

    // Outbox failure at the reservation boundary holds no place.
    const reservation = await buildCapacity({ capacity: 1, outboxFails: true });
    await expect(
      reservation.controller.reserve(
        capacityRequestAs(CAPACITY_TENANT),
        offerId(1),
        capacityDto(),
      ),
    ).rejects.toThrow('outbox unavailable');
    expect(reservation.double.tables.admission_capacity_reservations).toEqual(
      [],
    );

    // After recovery the same intent commits once, with exactly one PENDING fact:
    // external delivery stays explicit pending work, never an admission.
    const recovered = await harness();
    await recovered.controller.recordDecision(decider(), APPLICATION, dto());
    expect(recovered.double.tables.admission_outbox).toEqual([
      expect.objectContaining({ delivery_state: 'PENDING' }),
    ]);
    expect(recovered.double.tables.admission_applications[0].state).toBe(
      'DECIDED',
    );
  });

  it('BP-BLUEPRINT-0200-R02-AC-001: audit or outbox failure at the offer-response boundary rolls the response, offer, reservation and application back', async () => {
    for (const failure of ['audit', 'outbox'] as const) {
      const h = await offerResponseHarness(failure);
      await expect(
        h.service.respond(TENANT, OFFER, respondDto(), RESPONDENT, NOW),
      ).rejects.toThrow(`${failure} unavailable`);
      expect(h.tables.admission_offer_responses).toEqual([]);
      expect(h.tables.admission_offers[0].offer_state).toBe('ISSUED');
      expect(h.tables.admission_capacity_reservations[0].state).toBe(
        'RESERVED',
      );
      expect(h.tables.admission_applications[0]).toMatchObject({
        state: 'OFFERED',
        version: 3,
      });
      expect(h.tables.admission_outbox).toEqual([]);
    }

    // After recovery the same intent records one response with its fact.
    const ok = await offerResponseHarness(null);
    const response = await ok.service.respond(
      TENANT,
      OFFER,
      respondDto(),
      RESPONDENT,
      NOW,
    );
    expect(response.response).toBe('DECLINED');
    expect(ok.tables.admission_offer_responses).toHaveLength(1);
    expect(ok.tables.admission_outbox.map((row) => row.event_type)).toEqual(
      expect.arrayContaining(['ADMISSION_OFFER_RESPONSE_RECORDED']),
    );
  });

  // OPEN (unproven, tracked in workers/open-questions/backend-it-todo-2026-11-18.md): BP-BLUEPRINT-0200-R02-AC-001: DEPENDENCY feature 05 (BP-APPLICATION-SUBMIT-001) owns application submission; audit/outbox injection at the submission boundary waits for that service

  it('BP-BLUEPRINT-0202-R03-AC-001: Admission decision: Application fees cannot silently decide admission or prove payment', async () => {
    // A client redirect or prompt cannot be offered as proof of fee settlement:
    // the production pipe refuses any fee or payment field on the decision body.
    for (const proof of [
      { fee_paid: true },
      { payment_redirect: 'https://pay.example.test/return?status=ok' },
      { payment_reference: 'AMBIGUOUS-123' },
    ]) {
      await expect(validateBody(rawBody(proof))).rejects.toBeInstanceOf(
        BadRequestException,
      );
    }

    // Nonpayment never auto-rejects: an application under review stays under
    // review until a human records a decision, and the decision path touches no
    // payment or invoice aggregate.
    const { controller, double } = await harness();
    expect(double.tables.admission_applications[0].state).toBe('UNDER_REVIEW');
    const decision = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto(),
    );
    expect(decision.outcome).toBe('ADMIT');
    expect(double.prisma).not.toHaveProperty('payments');
    expect(double.prisma).not.toHaveProperty('invoices');
  });

  it('BP-BLUEPRINT-0202-R03-AC-001: no decision or notice path reads payment, invoice or fee state', () => {
    for (const source of [
      readFileSync(join(__dirname, 'admissions-decision.service.ts'), 'utf8'),
      readFileSync(join(__dirname, 'admissions-decision-helper.ts'), 'utf8'),
      readFileSync(
        join(__dirname, 'admissions-outbox-relay.service.ts'),
        'utf8',
      ),
      readFileSync(
        join(__dirname, 'admissions-outbox-relay-helper.ts'),
        'utf8',
      ),
      readFileSync(
        join(__dirname, 'admissions-notice-composer.helper.ts'),
        'utf8',
      ),
    ]) {
      expect(source).not.toMatch(
        /\.(payments|invoices|fee_\w*|application_fees)\b/,
      );
    }
  });

  it('BP-BLUEPRINT-0202-R03-AC-001 behaviour: deciding, composing and relaying the notice touch no payment, invoice or fee model', async () => {
    const touched = new Set<string>();
    const record = <T extends object>(target: T): T =>
      new Proxy(target, {
        get(t, key, receiver) {
          const value: unknown = Reflect.get(t, key, receiver);
          if (typeof key !== 'string') return value;
          touched.add(key);
          if (key === '$transaction' && typeof value === 'function') {
            return (fn: (tx: object) => unknown) =>
              value.call(t, (tx: object) => fn(record(tx)));
          }
          return value;
        },
      });
    const { scope, double, audit } = await harness({}, record);
    const db = record(double.prisma);
    await expect(
      loadDecidableApplication(
        db as never,
        {
          tenantId: TENANT,
          organizationId: SCHOOL,
          applicationId: APPLICATION,
        },
        dto().base_versions,
      ),
    ).resolves.toMatchObject({ version: 1 });
    const service = new AdmissionsDecisionService(
      db as never,
      audit as never,
      scope,
    );
    const decision = await service.recordDecision(
      TENANT,
      APPLICATION,
      dto(),
      DECIDER,
    );
    expect(decision.outcome).toBe('ADMIT');
    const relayDb = relayPrisma(double);
    const recordedRelayDb = record(relayDb);
    relayDb.$transaction = <T>(fn: (tx: unknown) => Promise<T>) =>
      fn(recordedRelayDb);
    await expect(
      composeNoticeFor(
        recordedRelayDb as never,
        double.tables.admission_outbox[0] as never,
        'Africa/Nairobi',
      ),
    ).resolves.not.toBeNull();
    const channel: AdmissionsNotificationChannelAdapter = {
      channel: 'SANDBOX',
      deliver: jest.fn(async () => ({
        outcome: 'DELIVERED' as const,
        failure_code: null,
      })),
    };
    const relay = new AdmissionsOutboxRelayService(recordedRelayDb as never, [
      channel,
    ]);
    await expect(
      relay.sweep(new Date('2026-11-10T14:00:00Z')),
    ).resolves.toMatchObject({
      examined: 1,
      delivered: 1,
    });
    // The recorder is live on both paths: it saw the decision and outbox models.
    expect(touched.has('admission_decisions')).toBe(true);
    expect(touched.has('admission_outbox')).toBe(true);
    expect(
      [...touched].filter((name) =>
        /^(payments|invoices|fee_\w*|application_fees)$/.test(name),
      ),
    ).toEqual([]);
  });

  // OPEN (unproven, tracked in workers/open-questions/backend-it-todo-2026-11-18.md): BP-BLUEPRINT-0202-R03-AC-001: DEPENDENCY feature 05 / finance own any application-fee operation; a nonpayment effect preserving waiver, hardship, notice and appeal paths waits for it

  it('BP-BLUEPRINT-0470-R02-AC-001: Admission decision: Separate application, assessment, offer and enrollment with human decisions and appeal', async () => {
    // ENROLLED is not a decision outcome, so a score cannot carry a move to it.
    await expect(
      validateBody(rawBody({ outcome: 'ENROLLED', score: 99 })),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      validateBody(rawBody({ outcome: 'ENROLLED' })),
    ).rejects.toBeInstanceOf(BadRequestException);

    // A submitted application that skipped review cannot be decided, let alone
    // enrolled: the move is refused and nothing is written.
    const { controller, double } = await harness();
    await expect(
      controller.recordDecision(decider(), SUBMITTED, dto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
    });
    expect(double.tables.admission_decisions).toHaveLength(0);
    expect(double.tables.admission_applications[1]).toMatchObject({
      state: 'SUBMITTED',
      version: 1,
    });
    for (const name of FOREIGN_AGGREGATES) {
      expect(double.prisma).not.toHaveProperty(name);
    }
  });

  it('BP-BLUEPRINT-0545-R02-AC-001: Admission decision: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps', async () => {
    // Waitlist, inquiry and equivalency outcomes stay closed until their own
    // criteria are supplied: the decision contract admits only ADMIT or REJECT.
    for (const outcome of ['WAITLIST', 'INQUIRY', 'EQUIVALENCY', 'DEFER']) {
      await expect(validateBody(rawBody({ outcome }))).rejects.toBeInstanceOf(
        BadRequestException,
      );
    }
    for (const outcome of ['ADMIT', 'REJECT']) {
      await expect(validateBody(rawBody({ outcome }))).resolves.toMatchObject({
        outcome,
      });
    }
  });

  // OPEN (unproven, tracked in workers/open-questions/backend-it-todo-2026-11-18.md): BP-BLUEPRINT-0545-R02-AC-001: OPEN tertiary inquiry, equivalency and waitlist operations (no exact criteria supplied by the spec or BLUEPRINT; kept disabled)
});
