import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '../auth/roles.decorator';
import {
  admissionsScopeProviders,
  userRolesDouble,
} from './testing/admissions-scope-test-double';
import { outboxDelegate } from './testing/admissions-outbox-test-double';
import { AdmissionsDecisionController } from './admissions-decision.controller';
import { AdmissionsDecisionService } from './admissions-decision.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import { RecordDecisionDto } from './dto/record-decision.dto';

// BP-ADMISSION-DECIDE-001 (FR-004, features/feature-04-admissions.md). Drives the
// real controller and service against an in-memory Prisma double that honours
// where clauses, `in`, version compare-and-set and increment, rolls back failed
// transactions and raises P2002. The release guard denies the HTTP route under
// FIRST_SCHOOL_PORTAL_V1 (FR-017).

const TENANT = '10000000-0000-0000-0000-00000000f403';
const OTHER_TENANT = '10000000-0000-0000-0000-00000000f404';
const SCHOOL = '20000000-0000-0000-0000-00000000f403';
const OTHER_SCHOOL = '20000000-0000-0000-0000-00000000f404';
const APPLICATION = '30000000-0000-0000-0000-00000000f403';
const UNREVIEWED = '30000000-0000-0000-0000-00000000f405';
const DECIDER = '50000000-0000-0000-0000-00000000f403';
const INTENT = 'intent-decision-f004-01';
const CAPACITY_V1 = '60000000-0000-0000-0000-00000000f403';
const POLICY_V1 = '70000000-0000-0000-0000-00000000f403';
const PROGRAMME = '80000000-0000-0000-0000-00000000f403';
const PERIOD = '90000000-0000-0000-0000-00000000f403';
const BASE_VERSIONS = {
  application_version: 1,
  capacity_version_id: CAPACITY_V1,
  policy_version_id: POLICY_V1,
};

type Row = Record<string, unknown>;

interface Seed {
  applications?: Row[];
  reviews?: Row[];
  decisions?: Row[];
  loseNextCompareAndSet?: boolean;
  hideNextDecisionLookup?: boolean;
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (value && typeof value === 'object' && 'in' in value) {
      return (value as { in: unknown[] }).in.includes(row[key]);
    }
    return row[key] === value;
  });
}

function createPrismaDouble(seed: Seed = {}) {
  const tables: Record<string, Row[]> = {
    admission_applications: (seed.applications ?? []).map((row) => ({
      version: 1,
      ...row,
    })),
    admission_reviews: [...(seed.reviews ?? [])],
    admission_decisions: [...(seed.decisions ?? [])],
  };
  // Published capacity and policy versions the decision basis is checked against
  // (FR-004 staleness). Kept out of `tables`, which lists only written aggregates.
  const versions: Record<string, Row[]> = {
    admission_capacity_versions: [
      {
        id: CAPACITY_V1,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        programme_id: PROGRAMME,
        period_id: PERIOD,
        version: 1,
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
  };
  const findVersioned = (rows: Row[], args: { where?: Row; orderBy?: Row }) => {
    const found = rows.filter((row) => matches(row, args.where));
    if (args.orderBy?.version === 'desc') {
      found.sort((a, b) => Number(b.version) - Number(a.version));
    }
    return found[0] ?? null;
  };
  let loseCas = seed.loseNextCompareAndSet === true;
  let hideDecision = seed.hideNextDecisionLookup === true;
  const reads = { anyRead: 0 };
  let nextId = 1;

  const prisma = {
    admission_outbox: outboxDelegate(),
    user_roles: userRolesDouble(TENANT, [
      { role: UserRole.REGISTRAR, organization_id: SCHOOL },
    ]),
    admission_applications: {
      findFirst: async (args: { where?: Row }) => {
        reads.anyRead += 1;
        return tables.admission_applications.find((row) =>
          matches(row, args.where),
        );
      },
      updateMany: async (args: { where?: Row; data: Row }) => {
        if (loseCas) {
          loseCas = false;
          return { count: 0 };
        }
        const targets = tables.admission_applications.filter((row) =>
          matches(row, args.where),
        );
        for (const row of targets) {
          for (const [key, value] of Object.entries(args.data)) {
            if (value && typeof value === 'object' && 'increment' in value) {
              row[key] = Number(row[key]) + Number(value.increment);
            } else {
              row[key] = value;
            }
          }
        }
        return { count: targets.length };
      },
    },
    admission_reviews: {
      findFirst: async (args: { where?: Row }) => {
        reads.anyRead += 1;
        return tables.admission_reviews.find((row) => matches(row, args.where));
      },
    },
    admission_capacity_versions: {
      findFirst: async (args: { where?: Row; orderBy?: Row }) =>
        findVersioned(versions.admission_capacity_versions, args),
    },
    admission_policy_versions: {
      findFirst: async (args: { where?: Row; orderBy?: Row }) =>
        findVersioned(versions.admission_policy_versions, args),
    },
    admission_decisions: {
      findFirst: async (args: { where?: Row }) => {
        reads.anyRead += 1;
        if (hideDecision) {
          hideDecision = false;
          return null;
        }
        return tables.admission_decisions.find((row) =>
          matches(row, args.where),
        );
      },
      create: async (args: { data: Row }) => {
        const clash = tables.admission_decisions.some(
          (row) =>
            row.tenant_id === args.data.tenant_id &&
            (row.intent_id === args.data.intent_id ||
              row.application_id === args.data.application_id),
        );
        if (clash) {
          throw new Prisma.PrismaClientKnownRequestError('Unique constraint', {
            code: 'P2002',
            clientVersion: 'test',
          });
        }
        const row: Row = {
          id: `decision-${nextId++}`,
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
        Object.assign(tables, JSON.parse(snapshot) as Record<string, Row[]>);
        throw error;
      }
    },
  };
  return { prisma, tables, reads };
}

const READY_REVIEW: Row = {
  id: 'review-f004',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  application_id: APPLICATION,
  review_state: 'READY_FOR_DECISION',
};

function baseSeed(): Seed {
  return {
    applications: [
      {
        id: APPLICATION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state: 'UNDER_REVIEW',
      },
      {
        id: UNREVIEWED,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state: 'UNDER_REVIEW',
      },
    ],
    reviews: [READY_REVIEW],
  };
}

function dto(overrides: Partial<RecordDecisionDto> = {}): RecordDecisionDto {
  return Object.assign(new RecordDecisionDto(), {
    intent_id: INTENT,
    organization_id: SCHOOL,
    outcome: 'ADMIT',
    reasons: ['Meets the published criteria'],
    base_versions: { ...BASE_VERSIONS },
    conflict_declaration: false,
    ...overrides,
  });
}

function requestAs(tenantId: string): Request {
  return { user: { sub: DECIDER, tenant_id: tenantId } } as Request;
}

async function buildHandler(seed: Seed) {
  const double = createPrismaDouble(seed);
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const moduleRef = await Test.createTestingModule({
    controllers: [AdmissionsDecisionController],
    providers: [
      AdmissionsDecisionService,
      AdmissionsReleaseGuard,
      { provide: PrismaService, useValue: double.prisma },
      ...admissionsScopeProviders(double.prisma),
      { provide: AuditService, useValue: audit },
    ],
  }).compile();
  return {
    controller: moduleRef.get(AdmissionsDecisionController),
    double,
    audit,
  };
}

function domainCode(error: unknown): string | undefined {
  return error instanceof DomainException ? error.code : undefined;
}

describe('BP-ADMISSION-DECIDE-001 (FR-004)', () => {
  it('records one reasoned decision, moves the application to DECIDED, and creates no enrolment or offer', async () => {
    const { controller, double, audit } = await buildHandler(baseSeed());

    const result = await controller.recordDecision(
      requestAs(TENANT),
      APPLICATION,
      dto(),
    );

    expect(result).toMatchObject({
      application_id: APPLICATION,
      outcome: 'ADMIT',
      reasons: ['Meets the published criteria'],
      notice_state: 'PENDING',
    });
    expect(double.tables.admission_decisions).toHaveLength(1);
    // FR-021: the outbox fact commits with the transition, PENDING until relayed.
    expect(double.prisma.admission_outbox.all()).toEqual([
      expect.objectContaining({
        event_type: 'ADMISSION_DECISION_RECORDED',
        aggregate_type: 'AdmissionDecision',
        delivery_state: 'PENDING',
      }),
    ]);
    const application = double.tables.admission_applications.find(
      (row) => row.id === APPLICATION,
    );
    expect(application).toMatchObject({ state: 'DECIDED', version: 2 });
    expect(Object.keys(double.tables).sort()).toEqual([
      'admission_applications',
      'admission_decisions',
      'admission_reviews',
    ]);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        userId: DECIDER,
        action: 'CREATE',
        resourceType: 'AdmissionDecision',
        schoolId: SCHOOL,
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
  });

  it('refuses a decision without a current review marked ready for decision', async () => {
    const { controller, double } = await buildHandler({
      ...baseSeed(),
      reviews: [],
    });

    await expect(
      controller.recordDecision(requestAs(TENANT), APPLICATION, dto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_DECISION_REVIEW_REQUIRED,
    });
    expect(double.tables.admission_decisions).toHaveLength(0);
  });

  it('refuses a decision made from stale application evidence and writes nothing', async () => {
    const { controller, double } = await buildHandler(baseSeed());

    await expect(
      controller.recordDecision(
        requestAs(TENANT),
        APPLICATION,
        dto({ base_versions: { ...BASE_VERSIONS, application_version: 2 } }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_DECISION_STALE_EVIDENCE,
    });
    expect(double.tables.admission_decisions).toHaveLength(0);
    expect(double.tables.admission_applications[0].state).toBe('UNDER_REVIEW');
  });

  it('keeps one decision per application: a second decision is a duplicate', async () => {
    const { controller, double } = await buildHandler(baseSeed());
    await controller.recordDecision(requestAs(TENANT), APPLICATION, dto());

    await expect(
      controller.recordDecision(
        requestAs(TENANT),
        APPLICATION,
        dto({ intent_id: 'intent-decision-f004-02', outcome: 'REJECT' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ADMISSIONS_DECISION_DUPLICATE });
    expect(double.tables.admission_decisions).toHaveLength(1);
  });

  it('answers an unknown, cross-tenant and cross-school application with one identical not-found body', async () => {
    const { controller } = await buildHandler(baseSeed());
    const unknown = await controller
      .recordDecision(
        requestAs(TENANT),
        '30000000-0000-0000-0000-0000000000ff',
        dto(),
      )
      .catch((error: unknown) => error);
    const otherTenant = await controller
      .recordDecision(requestAs(OTHER_TENANT), APPLICATION, dto())
      .catch((error: unknown) => error);
    const otherSchool = await controller
      .recordDecision(
        requestAs(TENANT),
        APPLICATION,
        dto({ organization_id: OTHER_SCHOOL }),
      )
      .catch((error: unknown) => error);

    expect(domainCode(unknown)).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(domainCode(otherTenant)).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(domainCode(otherSchool)).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    const body = (error: unknown) =>
      JSON.stringify((error as DomainException).getResponse());
    expect(body(otherTenant)).toBe(body(unknown));
    expect(body(otherSchool)).toBe(body(unknown));
  });

  it('replays the same intent to the original decision and refuses a different outcome', async () => {
    const { controller, double } = await buildHandler(baseSeed());
    const first = await controller.recordDecision(
      requestAs(TENANT),
      APPLICATION,
      dto(),
    );

    const replay = await controller.recordDecision(
      requestAs(TENANT),
      APPLICATION,
      dto(),
    );

    expect(replay.id).toBe(first.id);
    await expect(
      controller.recordDecision(
        requestAs(TENANT),
        APPLICATION,
        dto({ outcome: 'REJECT' }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    expect(double.tables.admission_decisions).toHaveLength(1);
  });

  it('rolls the decision back when the application moved under it', async () => {
    const { controller, double } = await buildHandler({
      ...baseSeed(),
      loseNextCompareAndSet: true,
    });

    await expect(
      controller.recordDecision(requestAs(TENANT), APPLICATION, dto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
    });
    expect(double.tables.admission_decisions).toHaveLength(0);
    expect(double.tables.admission_applications[0].state).toBe('UNDER_REVIEW');
  });

  it('returns the committed decision when a concurrent replay loses the unique race', async () => {
    const winner: Row = {
      id: 'decision-winner',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      application_id: APPLICATION,
      decided_by: DECIDER,
      outcome: 'ADMIT',
      reasons: ['Meets the published criteria'],
      base_versions: { application_version: 1 },
      decision_version: 1,
      notice_state: 'PENDING',
      intent_id: INTENT,
      created_at: new Date('2026-11-10T13:00:00Z'),
    };
    const { controller, double } = await buildHandler({
      ...baseSeed(),
      decisions: [winner],
      hideNextDecisionLookup: true,
    });

    const result = await controller.recordDecision(
      requestAs(TENANT),
      APPLICATION,
      dto(),
    );

    expect(result.id).toBe('decision-winner');
    expect(double.tables.admission_decisions).toHaveLength(1);
  });

  it('rolls the decision back when the audit write fails', async () => {
    const { controller, double, audit } = await buildHandler(baseSeed());
    audit.logAwait.mockRejectedValueOnce(new Error('audit unavailable'));

    await expect(
      controller.recordDecision(requestAs(TENANT), APPLICATION, dto()),
    ).rejects.toThrow('audit unavailable');
    expect(double.tables.admission_decisions).toHaveLength(0);
    expect(double.tables.admission_applications[0].state).toBe('UNDER_REVIEW');
  });

  describe('HTTP route under FIRST_SCHOOL_PORTAL_V1', () => {
    let app: INestApplication;
    let reads: { anyRead: number };

    beforeAll(async () => {
      const double = createPrismaDouble(baseSeed());
      reads = double.reads;
      const moduleRef = await Test.createTestingModule({
        controllers: [AdmissionsDecisionController],
        providers: [
          AdmissionsDecisionService,
          AdmissionsReleaseGuard,
          { provide: PrismaService, useValue: double.prisma },
          ...admissionsScopeProviders(double.prisma),
          { provide: AuditService, useValue: { logAwait: jest.fn() } },
        ],
      }).compile();
      app = moduleRef.createNestApplication();
      await app.init();
    });

    afterAll(async () => {
      await app.close();
    });

    it('denies with RELEASE.OPERATION.DISABLED before any domain read', async () => {
      const res = await request(app.getHttpServer())
        .post(`/admissions/applications/${UNREVIEWED}/decision`)
        .send({
          intent_id: INTENT,
          organization_id: SCHOOL,
          outcome: 'ADMIT',
          reasons: ['Meets the published criteria'],
          base_versions: BASE_VERSIONS,
          conflict_declaration: false,
        })
        .expect(404);

      expect(res.body).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
        details: { operation: 'BP-ADMISSION-DECIDE-001' },
      });
      expect(reads.anyRead).toBe(0);
    });
  });
});
