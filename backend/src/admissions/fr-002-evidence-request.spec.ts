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
import { AdmissionsEvidenceController } from './admissions-evidence.controller';
import { AdmissionsEvidenceRequestService } from './admissions-evidence-request.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import { RequestEvidenceDto } from './dto/request-evidence.dto';

// BP-APPLICATION-EVIDENCE-REQUEST-001 (FR-002, features/feature-04-admissions.md).
// Drives the real controller and service. The Prisma double honours the where
// clauses the service sends, a rollback on a failed transaction, and the
// P2002 unique violation the database raises on a replayed intent. The
// release guard still denies the HTTP route under FIRST_SCHOOL_PORTAL_V1
// (FR-017), so the behaviour is proven on the handler and the denial over HTTP.

const TENANT = '10000000-0000-0000-0000-00000000f002';
const OTHER_TENANT = '10000000-0000-0000-0000-00000000f003';
const SCHOOL = '20000000-0000-0000-0000-00000000f002';
const OTHER_SCHOOL = '20000000-0000-0000-0000-00000000f003';
const APPLICATION = '30000000-0000-0000-0000-00000000f002';
const DECIDED_APPLICATION = '30000000-0000-0000-0000-00000000f004';
const POLICY = '40000000-0000-0000-0000-00000000f002';
const ACTOR = '50000000-0000-0000-0000-00000000f002';
const INTENT = 'intent-evidence-request-f002-01';

type Row = Record<string, unknown>;

interface Seed {
  applications?: Row[];
  policies?: Row[];
  requests?: Row[];
  raceOnce?: boolean;
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => row[key] === value);
}

function createPrismaDouble(seed: Seed = {}) {
  const tables: Record<string, Row[]> = {
    admission_applications: [...(seed.applications ?? [])],
    admission_policy_versions: [...(seed.policies ?? [])],
    admission_evidence_requests: [...(seed.requests ?? [])],
  };
  let hideOnFirstRequestLookup = seed.raceOnce === true;
  const reads = { evidenceLookups: 0, anyRead: 0 };
  let nextId = 1;

  const delegate = (name: string) => ({
    findFirst: async (args: { where?: Row; orderBy?: { version: 'desc' } }) => {
      reads.anyRead += 1;
      if (name === 'admission_evidence_requests') {
        reads.evidenceLookups += 1;
        if (hideOnFirstRequestLookup) {
          hideOnFirstRequestLookup = false;
          return null;
        }
      }
      let found = tables[name].filter((row) => matches(row, args.where));
      if (args.orderBy) {
        found = [...found].sort(
          (a, b) => Number(b.version) - Number(a.version),
        );
      }
      return found[0] ?? null;
    },
    create: async (args: { data: Row }) => {
      const duplicate = tables[name].some(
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
        id: `req-${nextId++}`,
        delivery_state: 'PENDING',
        created_at: new Date('2026-11-10T12:00:00Z'),
        ...args.data,
      };
      tables[name].push(row);
      return row;
    },
  });

  const prisma = {
    admission_outbox: outboxDelegate(),
    user_roles: userRolesDouble(TENANT, [
      { role: UserRole.REGISTRAR, organization_id: SCHOOL },
    ]),
    admission_applications: delegate('admission_applications'),
    admission_policy_versions: delegate('admission_policy_versions'),
    admission_evidence_requests: delegate('admission_evidence_requests'),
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
    policies: [
      {
        id: POLICY,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        policy_kind: 'EVIDENCE_CRITERIA',
        version: 1,
        allowed_evidence_purposes: ['BIRTH_CERTIFICATE'],
        deadline_policy_ref: 'DEADLINE-POLICY-1',
      },
    ],
  };
}

function dto(overrides: Partial<RequestEvidenceDto> = {}): RequestEvidenceDto {
  return Object.assign(new RequestEvidenceDto(), {
    intent_id: INTENT,
    organization_id: SCHOOL,
    purpose: 'BIRTH_CERTIFICATE',
    ...overrides,
  });
}

function requestAs(tenantId: string): Request {
  return { user: { sub: ACTOR, tenant_id: tenantId } } as Request;
}

async function buildHandler(seed: Seed) {
  const double = createPrismaDouble(seed);
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const moduleRef = await Test.createTestingModule({
    controllers: [AdmissionsEvidenceController],
    providers: [
      AdmissionsEvidenceRequestService,
      AdmissionsReleaseGuard,
      { provide: PrismaService, useValue: double.prisma },
      ...admissionsScopeProviders(double.prisma),
      { provide: AuditService, useValue: audit },
    ],
  }).compile();
  const controller = moduleRef.get(AdmissionsEvidenceController);
  return { controller, double, audit };
}

function domainCode(error: unknown): string | undefined {
  return error instanceof DomainException ? error.code : undefined;
}

describe('BP-APPLICATION-EVIDENCE-REQUEST-001 (FR-002)', () => {
  it('records one versioned request for an approved purpose and leaves the application state unchanged', async () => {
    const { controller, double, audit } = await buildHandler(baseSeed());

    const result = await controller.requestEvidence(
      requestAs(TENANT),
      APPLICATION,
      dto(),
    );

    expect(result).toMatchObject({
      application_id: APPLICATION,
      policy_version_id: POLICY,
      purpose: 'BIRTH_CERTIFICATE',
      deadline_policy_ref: 'DEADLINE-POLICY-1',
      delivery_state: 'PENDING',
      intent_id: INTENT,
    });
    // Receipt and delivery are recorded; no verification or acceptance fact is.
    expect(Object.keys(result)).not.toEqual(
      expect.arrayContaining(['verified', 'accepted', 'verification_state']),
    );
    expect(double.tables.admission_evidence_requests).toHaveLength(1);
    // FR-021: the outbox fact commits with the transition, PENDING until relayed.
    expect(double.prisma.admission_outbox.all()).toEqual([
      expect.objectContaining({
        event_type: 'ADMISSION_EVIDENCE_REQUESTED',
        aggregate_type: 'AdmissionEvidenceRequest',
        delivery_state: 'PENDING',
      }),
    ]);
    expect(double.tables.admission_applications[0].state).toBe('SUBMITTED');
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        userId: ACTOR,
        action: 'CREATE',
        resourceType: 'AdmissionEvidenceRequest',
        schoolId: SCHOOL,
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
  });

  it('refuses a purpose outside the approved criteria and writes nothing', async () => {
    const { controller, double } = await buildHandler(baseSeed());

    const attempt = controller.requestEvidence(
      requestAs(TENANT),
      APPLICATION,
      dto({ purpose: 'MEDICAL_HISTORY' }),
    );

    await expect(attempt).rejects.toBeInstanceOf(DomainException);
    await expect(attempt).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_EVIDENCE_OUTSIDE_CRITERIA,
    });
    expect(double.tables.admission_evidence_requests).toHaveLength(0);
  });

  it('refuses until a school configures an approved criteria version (no default)', async () => {
    const { controller, double } = await buildHandler({
      ...baseSeed(),
      policies: [],
    });

    const attempt = controller.requestEvidence(
      requestAs(TENANT),
      APPLICATION,
      dto(),
    );

    await expect(attempt).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_POLICY_NOT_CONFIGURED,
    });
    expect(double.tables.admission_evidence_requests).toHaveLength(0);
  });

  it('answers an unknown, cross-tenant and cross-school application with one identical not-found body', async () => {
    const { controller } = await buildHandler(baseSeed());
    const unknown = await controller
      .requestEvidence(
        requestAs(TENANT),
        '30000000-0000-0000-0000-0000000000ff',
        dto(),
      )
      .catch((error: unknown) => error);
    const otherTenant = await controller
      .requestEvidence(requestAs(OTHER_TENANT), APPLICATION, dto())
      .catch((error: unknown) => error);
    const otherSchool = await controller
      .requestEvidence(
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

  it('refuses a request against an application that already has a decision', async () => {
    const { controller, double } = await buildHandler(baseSeed());

    const attempt = controller.requestEvidence(
      requestAs(TENANT),
      DECIDED_APPLICATION,
      dto(),
    );

    await expect(attempt).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
    });
    expect(double.tables.admission_evidence_requests).toHaveLength(0);
    expect(
      double.tables.admission_applications.find(
        (row) => row.id === DECIDED_APPLICATION,
      )?.state,
    ).toBe('DECIDED');
  });

  it('replays the same intent to the original request and refuses reuse for another purpose', async () => {
    const { controller, double } = await buildHandler(baseSeed());

    const first = await controller.requestEvidence(
      requestAs(TENANT),
      APPLICATION,
      dto(),
    );
    const replay = await controller.requestEvidence(
      requestAs(TENANT),
      APPLICATION,
      dto(),
    );
    expect(replay.id).toBe(first.id);
    expect(double.tables.admission_evidence_requests).toHaveLength(1);
    // Same intent under another school, or for another purpose, is a conflict:
    // the original request stands and no second one is written.
    await expect(
      controller.requestEvidence(
        requestAs(TENANT),
        APPLICATION,
        dto({ organization_id: OTHER_SCHOOL }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    await expect(
      controller.requestEvidence(
        requestAs(TENANT),
        APPLICATION,
        dto({ purpose: 'OTHER_EVIDENCE' }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    expect(double.tables.admission_evidence_requests).toHaveLength(1);
  });

  it('returns the committed request when a concurrent replay loses the unique race', async () => {
    const seed = baseSeed();
    const winner: Row = {
      id: 'req-winner',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      application_id: APPLICATION,
      policy_version_id: POLICY,
      purpose: 'BIRTH_CERTIFICATE',
      deadline_policy_ref: 'DEADLINE-POLICY-1',
      delivery_state: 'PENDING',
      intent_id: INTENT,
      created_at: new Date('2026-11-10T12:00:00Z'),
    };
    const { controller, double } = await buildHandler({
      ...seed,
      requests: [winner],
      raceOnce: true,
    });

    const result = await controller.requestEvidence(
      requestAs(TENANT),
      APPLICATION,
      dto(),
    );

    expect(result.id).toBe('req-winner');
    expect(double.tables.admission_evidence_requests).toHaveLength(1);
  });

  it('rolls the request back when the audit write fails', async () => {
    const { controller, double, audit } = await buildHandler(baseSeed());
    audit.logAwait.mockRejectedValueOnce(new Error('audit unavailable'));

    await expect(
      controller.requestEvidence(requestAs(TENANT), APPLICATION, dto()),
    ).rejects.toThrow('audit unavailable');
    expect(double.tables.admission_evidence_requests).toHaveLength(0);
  });

  describe('HTTP route under FIRST_SCHOOL_PORTAL_V1', () => {
    let app: INestApplication;
    let reads: { anyRead: number };

    beforeAll(async () => {
      const double = createPrismaDouble(baseSeed());
      reads = double.reads;
      const moduleRef = await Test.createTestingModule({
        controllers: [AdmissionsEvidenceController],
        providers: [
          AdmissionsEvidenceRequestService,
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
        .post(`/admissions/applications/${APPLICATION}/evidence-requests`)
        .send({
          intent_id: INTENT,
          organization_id: SCHOOL,
          purpose: 'BIRTH_CERTIFICATE',
        })
        .expect(404);

      expect(res.body).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
        details: { operation: 'BP-APPLICATION-EVIDENCE-REQUEST-001' },
      });
      expect(reads.anyRead).toBe(0);
    });
  });
});
