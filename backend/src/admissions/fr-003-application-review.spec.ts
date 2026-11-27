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
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import { AdmissionsReviewController } from './admissions-review.controller';
import { AdmissionsReviewService } from './admissions-review.service';
import { RecordReviewDto } from './dto/record-review.dto';

// BP-APPLICATION-REVIEW-001 (FR-003, features/feature-04-admissions.md). Drives
// the real controller and service against an in-memory Prisma double that honours
// where clauses, `in` and increment, rolls back failed transactions and raises the
// P2002 unique violation. The release guard denies the HTTP route under
// FIRST_SCHOOL_PORTAL_V1 (FR-017).

const TENANT = '10000000-0000-0000-0000-00000000f103';
const OTHER_TENANT = '10000000-0000-0000-0000-00000000f104';
const SCHOOL = '20000000-0000-0000-0000-00000000f103';
const OTHER_SCHOOL = '20000000-0000-0000-0000-00000000f104';
const APPLICATION = '30000000-0000-0000-0000-00000000f103';
const DECIDED_APPLICATION = '30000000-0000-0000-0000-00000000f105';
const REVIEWER = '50000000-0000-0000-0000-00000000f103';
const INTENT = 'intent-review-f003-01';

type Row = Record<string, unknown>;

interface Seed {
  applications?: Row[];
  reviews?: Row[];
  loseNextCompareAndSet?: boolean;
  hideNextReviewLookup?: boolean;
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
  };
  let loseCas = seed.loseNextCompareAndSet === true;
  let hideReview = seed.hideNextReviewLookup === true;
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
        if (hideReview) {
          hideReview = false;
          return null;
        }
        return tables.admission_reviews.find((row) => matches(row, args.where));
      },
      create: async (args: { data: Row }) => {
        const duplicate = tables.admission_reviews.some(
          (row) =>
            row.tenant_id === args.data.tenant_id &&
            row.intent_id === args.data.intent_id,
        );
        if (duplicate) {
          throw new Prisma.PrismaClientKnownRequestError('Unique constraint', {
            code: 'P2002',
            clientVersion: 'test',
          });
        }
        const row: Row = {
          id: `review-${nextId++}`,
          created_at: new Date('2026-11-10T12:30:00Z'),
          ...args.data,
        };
        tables.admission_reviews.push(row);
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

function baseSeed(): Seed {
  return {
    applications: [
      {
        id: APPLICATION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state: 'SUBMITTED',
      },
      {
        id: DECIDED_APPLICATION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state: 'DECIDED',
      },
    ],
  };
}

function dto(overrides: Partial<RecordReviewDto> = {}): RecordReviewDto {
  return Object.assign(new RecordReviewDto(), {
    intent_id: INTENT,
    organization_id: SCHOOL,
    state: 'IN_REVIEW',
    source_versions: { evidence_request_version: 1 },
    conflict_declaration: false,
    ...overrides,
  });
}

function requestAs(tenantId: string): Request {
  return { user: { sub: REVIEWER, tenant_id: tenantId } } as Request;
}

async function buildHandler(seed: Seed) {
  const double = createPrismaDouble(seed);
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const moduleRef = await Test.createTestingModule({
    controllers: [AdmissionsReviewController],
    providers: [
      AdmissionsReviewService,
      AdmissionsReleaseGuard,
      { provide: PrismaService, useValue: double.prisma },
      ...admissionsScopeProviders(double.prisma),
      { provide: AuditService, useValue: audit },
    ],
  }).compile();
  return {
    controller: moduleRef.get(AdmissionsReviewController),
    double,
    audit,
  };
}

function domainCode(error: unknown): string | undefined {
  return error instanceof DomainException ? error.code : undefined;
}

describe('BP-APPLICATION-REVIEW-001 (FR-003)', () => {
  it('records one conflict-checked review and moves the application to UNDER_REVIEW without deciding', async () => {
    const { controller, double, audit } = await buildHandler(baseSeed());

    const result = await controller.recordReview(
      requestAs(TENANT),
      APPLICATION,
      dto(),
    );

    expect(result).toMatchObject({
      application_id: APPLICATION,
      review_state: 'IN_REVIEW',
      source_versions: { evidence_request_version: 1 },
      intent_id: INTENT,
    });
    expect(Object.keys(result)).not.toEqual(
      expect.arrayContaining(['verified', 'accepted', 'outcome', 'offer_id']),
    );
    expect(double.tables.admission_reviews).toHaveLength(1);
    // FR-021: the outbox fact commits with the transition, PENDING until relayed.
    expect(double.prisma.admission_outbox.all()).toEqual([
      expect.objectContaining({
        event_type: 'ADMISSION_REVIEW_RECORDED',
        aggregate_type: 'AdmissionReview',
        delivery_state: 'PENDING',
      }),
    ]);
    const application = double.tables.admission_applications[0];
    expect(application.state).toBe('UNDER_REVIEW');
    expect(application.version).toBe(2);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        userId: REVIEWER,
        action: 'CREATE',
        resourceType: 'AdmissionReview',
        schoolId: SCHOOL,
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
  });

  it('refuses a reviewer who declared a conflict with 403 and records nothing', async () => {
    const { controller, double } = await buildHandler(baseSeed());

    const attempt = controller.recordReview(
      requestAs(TENANT),
      APPLICATION,
      dto({ conflict_declaration: true }),
    );

    await expect(attempt).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_REVIEW_CONFLICT_DECLARED,
    });
    expect(double.tables.admission_reviews).toHaveLength(0);
    expect(double.tables.admission_applications[0].state).toBe('SUBMITTED');
  });

  it('refuses a review of an application that already has a decision', async () => {
    const { controller, double } = await buildHandler(baseSeed());

    await expect(
      controller.recordReview(requestAs(TENANT), DECIDED_APPLICATION, dto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
    });
    expect(double.tables.admission_reviews).toHaveLength(0);
  });

  it('answers an unknown, cross-tenant and cross-school application with one identical not-found body', async () => {
    const { controller } = await buildHandler(baseSeed());
    const unknown = await controller
      .recordReview(
        requestAs(TENANT),
        '30000000-0000-0000-0000-0000000000ff',
        dto(),
      )
      .catch((error: unknown) => error);
    const otherTenant = await controller
      .recordReview(requestAs(OTHER_TENANT), APPLICATION, dto())
      .catch((error: unknown) => error);
    const otherSchool = await controller
      .recordReview(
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

  it('replays the same intent to the original review and refuses reuse for another state', async () => {
    const { controller, double } = await buildHandler(baseSeed());

    const first = await controller.recordReview(
      requestAs(TENANT),
      APPLICATION,
      dto(),
    );
    const replay = await controller.recordReview(
      requestAs(TENANT),
      APPLICATION,
      dto(),
    );
    expect(replay.id).toBe(first.id);
    await expect(
      controller.recordReview(
        requestAs(TENANT),
        APPLICATION,
        dto({ state: 'READY_FOR_DECISION' }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    expect(double.tables.admission_reviews).toHaveLength(1);
  });

  it('rolls the review back when the application state moved under it', async () => {
    const { controller, double } = await buildHandler({
      ...baseSeed(),
      loseNextCompareAndSet: true,
    });

    await expect(
      controller.recordReview(requestAs(TENANT), APPLICATION, dto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
    });
    expect(double.tables.admission_reviews).toHaveLength(0);
    expect(double.tables.admission_applications[0].state).toBe('SUBMITTED');
  });

  it('returns the committed review when a concurrent replay loses the unique race', async () => {
    const winner: Row = {
      id: 'review-winner',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      application_id: APPLICATION,
      reviewer_id: REVIEWER,
      review_state: 'IN_REVIEW',
      conflict_declared: false,
      source_versions: { evidence_request_version: 1 },
      intent_id: INTENT,
      created_at: new Date('2026-11-10T12:30:00Z'),
    };
    const { controller, double } = await buildHandler({
      ...baseSeed(),
      reviews: [winner],
      hideNextReviewLookup: true,
    });

    const result = await controller.recordReview(
      requestAs(TENANT),
      APPLICATION,
      dto(),
    );

    expect(result.id).toBe('review-winner');
    expect(double.tables.admission_reviews).toHaveLength(1);
  });

  it('rolls the review back when the audit write fails', async () => {
    const { controller, double, audit } = await buildHandler(baseSeed());
    audit.logAwait.mockRejectedValueOnce(new Error('audit unavailable'));

    await expect(
      controller.recordReview(requestAs(TENANT), APPLICATION, dto()),
    ).rejects.toThrow('audit unavailable');
    expect(double.tables.admission_reviews).toHaveLength(0);
    expect(double.tables.admission_applications[0].state).toBe('SUBMITTED');
  });

  describe('HTTP route under FIRST_SCHOOL_PORTAL_V1', () => {
    let app: INestApplication;
    let reads: { anyRead: number };

    beforeAll(async () => {
      const double = createPrismaDouble(baseSeed());
      reads = double.reads;
      const moduleRef = await Test.createTestingModule({
        controllers: [AdmissionsReviewController],
        providers: [
          AdmissionsReviewService,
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
        .post(`/admissions/applications/${APPLICATION}/reviews`)
        .send({
          intent_id: INTENT,
          organization_id: SCHOOL,
          state: 'IN_REVIEW',
          source_versions: {},
          conflict_declaration: false,
        })
        .expect(404);

      expect(res.body).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
        details: { operation: 'BP-APPLICATION-REVIEW-001' },
      });
      expect(reads.anyRead).toBe(0);
    });
  });
});
