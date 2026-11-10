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
import { AdmissionsCorrectionController } from './admissions-correction.controller';
import { AdmissionsCorrectionService } from './admissions-correction.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import { CorrectApplicationDto } from './dto/correct-application.dto';

// BP-APPLICATION-CORRECT-001 (FR-008, features/feature-04-admissions.md). Drives the
// real controller and service against an in-memory Prisma double that honours
// where clauses, version compare-and-set, the append-only correction rows, the
// dependent ISSUED offer check, rollback and P2002. The release guard denies the
// HTTP route under FIRST_SCHOOL_PORTAL_V1 (FR-017).

const TENANT = '10000000-0000-0000-0000-00000000f803';
const OTHER_TENANT = '10000000-0000-0000-0000-00000000f804';
const SCHOOL = '20000000-0000-0000-0000-00000000f803';
const OTHER_SCHOOL = '20000000-0000-0000-0000-00000000f804';
const APPLICATION = '30000000-0000-0000-0000-00000000f803';
const OTHER_APPLICATION = '30000000-0000-0000-0000-00000000f804';
const DECISION = '60000000-0000-0000-0000-00000000f803';
const CORRECTOR = '50000000-0000-0000-0000-00000000f803';
const INTENT = 'intent-correct-f008-01';
const REASON = 'Evidence file replaced by the registrar';

type Row = Record<string, unknown>;

interface Seed {
  applications?: Row[];
  decisions?: Row[];
  offers?: Row[];
  corrections?: Row[];
  auditFails?: boolean;
  losePrimaryRace?: boolean;
}

function matchValue(actual: unknown, expected: unknown): boolean {
  if (expected && typeof expected === 'object' && 'in' in expected) {
    return (expected as { in: unknown[] }).in.includes(actual);
  }
  return actual === expected;
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) =>
    matchValue(row[key], value),
  );
}

function createPrismaDouble(seed: Seed = {}) {
  const tables: Record<string, Row[]> = {
    admission_applications: (seed.applications ?? []).map((row) => ({
      version: 1,
      ...row,
    })),
    admission_decisions: [...(seed.decisions ?? [])],
    admission_offers: [...(seed.offers ?? [])],
    admission_corrections: [...(seed.corrections ?? [])],
  };
  let nextId = 1;
  let loseRace = seed.losePrimaryRace === true;
  const external: Row[] = [];
  const reads = { anyRead: 0 };

  const prisma = {
    admission_outbox: outboxDelegate(),
    user_roles: userRolesDouble(TENANT, [
      { role: UserRole.REGISTRAR, organization_id: SCHOOL },
    ]),
    admission_decisions: {
      findFirst: async (args: { where?: Row }) => {
        reads.anyRead += 1;
        return tables.admission_decisions.find((row) =>
          matches(row, args.where),
        );
      },
    },
    admission_applications: {
      findFirst: async (args: { where?: Row }) => {
        reads.anyRead += 1;
        return tables.admission_applications.find((row) =>
          matches(row, args.where),
        );
      },
      updateMany: async (args: { where?: Row; data: Row }) => {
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
    admission_offers: {
      findFirst: async (args: { where?: Row }) => {
        reads.anyRead += 1;
        return tables.admission_offers.find((row) => matches(row, args.where));
      },
    },
    admission_corrections: {
      findFirst: async (args: { where?: Row; orderBy?: unknown }) => {
        reads.anyRead += 1;
        const found = tables.admission_corrections
          .filter((row) => matches(row, args.where))
          .sort(
            (a, b) =>
              Number(b.correction_version ?? 0) -
              Number(a.correction_version ?? 0),
          );
        return found[0] ?? null;
      },
      create: async (args: { data: Row }) => {
        const d = args.data;
        const sameIntent = tables.admission_corrections.some(
          (row) =>
            row.tenant_id === d.tenant_id && row.intent_id === d.intent_id,
        );
        const sameVersion = tables.admission_corrections.some(
          (row) =>
            row.tenant_id === d.tenant_id &&
            row.organization_id === d.organization_id &&
            row.application_id === d.application_id &&
            row.correction_version === d.correction_version,
        );
        if (sameIntent || sameVersion) {
          throw new Prisma.PrismaClientKnownRequestError('Unique constraint', {
            code: 'P2002',
            clientVersion: 'test',
          });
        }
        const row: Row = {
          id: `correction-${nextId++}`,
          created_at: new Date('2026-11-10T16:00:00Z'),
          ...d,
        };
        tables.admission_corrections.push(row);
        return row;
      },
    },
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      const snapshot = JSON.stringify(tables);
      try {
        return await fn(prisma);
      } catch (error) {
        Object.assign(tables, JSON.parse(snapshot) as Record<string, Row[]>);
        // A concurrent winner commits outside this transaction; a rollback here
        // must not erase it.
        tables.admission_corrections.push(...external);
        throw error;
      }
    },
  };

  // A race winner: a concurrent request committed this intent first, so the
  // loser's findReplay ran before the write and the unique index refuses it.
  if (loseRace) {
    const original = prisma.admission_corrections.create;
    prisma.admission_corrections.create = async (args) => {
      loseRace = false;
      const winner: Row = {
        id: 'correction-winner',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: APPLICATION,
        correction_version: 1,
        base_version: 1,
        correction_kind: 'EVIDENCE_CHANGED',
        reason: REASON,
        corrected_by: CORRECTOR,
        intent_id: INTENT,
        created_at: new Date('2026-11-10T15:59:00Z'),
      };
      external.push(winner);
      tables.admission_corrections.push(winner);
      return original(args);
    };
  }
  return { prisma, tables, reads };
}

function baseSeed(): Seed {
  return {
    applications: [
      {
        id: APPLICATION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state: 'UNDER_REVIEW',
        version: 1,
      },
      {
        id: OTHER_APPLICATION,
        tenant_id: OTHER_TENANT,
        organization_id: OTHER_SCHOOL,
        state: 'UNDER_REVIEW',
        version: 1,
      },
    ],
    decisions: [
      {
        id: DECISION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: APPLICATION,
        outcome: 'ADMIT',
      },
    ],
  };
}

function dto(overrides: Partial<CorrectApplicationDto> = {}) {
  return Object.assign(new CorrectApplicationDto(), {
    intent_id: INTENT,
    organization_id: SCHOOL,
    base_version: 1,
    correction_kind: 'EVIDENCE_CHANGED',
    reason: REASON,
    ...overrides,
  });
}

function requestAs(tenantId: string): Request {
  return { user: { sub: CORRECTOR, tenant_id: tenantId } } as Request;
}

async function buildHandler(seed: Seed) {
  const double = createPrismaDouble(seed);
  const audit = {
    logAwait: jest
      .fn()
      .mockImplementation(() =>
        seed.auditFails
          ? Promise.reject(new Error('audit unavailable'))
          : Promise.resolve(undefined),
      ),
  };
  const moduleRef = await Test.createTestingModule({
    controllers: [AdmissionsCorrectionController],
    providers: [
      AdmissionsCorrectionService,
      AdmissionsReleaseGuard,
      { provide: PrismaService, useValue: double.prisma },
      ...admissionsScopeProviders(double.prisma),
      { provide: AuditService, useValue: audit },
    ],
  }).compile();
  return {
    controller: moduleRef.get(AdmissionsCorrectionController),
    double,
    audit,
  };
}

function domainCode(error: unknown): string | undefined {
  return error instanceof DomainException ? error.code : undefined;
}

describe('BP-APPLICATION-CORRECT-001 (FR-008)', () => {
  it('records correction version 1, moves the application version by compare-and-set, and leaves the decision unchanged', async () => {
    const { controller, double, audit } = await buildHandler(baseSeed());

    const result = await controller.correctApplication(
      requestAs(TENANT),
      APPLICATION,
      dto(),
    );

    expect(result).toMatchObject({
      application_id: APPLICATION,
      correction_version: 1,
      base_version: 1,
      correction_kind: 'EVIDENCE_CHANGED',
      reason: REASON,
      intent_id: INTENT,
    });
    expect(double.tables.admission_corrections).toHaveLength(1);
    // FR-021: the outbox fact commits with the transition, PENDING until relayed.
    expect(double.prisma.admission_outbox.all()).toEqual([
      expect.objectContaining({
        event_type: 'ADMISSION_CORRECTION_RECORDED',
        aggregate_type: 'AdmissionCorrection',
        delivery_state: 'PENDING',
      }),
    ]);
    expect(double.tables.admission_applications[0]).toMatchObject({
      state: 'UNDER_REVIEW',
      version: 2,
    });
    expect(double.tables.admission_decisions[0]).toMatchObject({
      id: DECISION,
      outcome: 'ADMIT',
    });
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
  });

  it('keeps an append-only history: the second correction needs the new base version and is version 2', async () => {
    const { controller, double } = await buildHandler(baseSeed());
    await controller.correctApplication(requestAs(TENANT), APPLICATION, dto());

    const stale = await controller
      .correctApplication(
        requestAs(TENANT),
        APPLICATION,
        dto({ intent_id: 'intent-correct-f008-02', base_version: 1 }),
      )
      .catch((error: unknown) => error);
    expect(domainCode(stale)).toBe(ErrorCode.ADMISSIONS_CORRECTION_STALE_BASE);

    const second = await controller.correctApplication(
      requestAs(TENANT),
      APPLICATION,
      dto({
        intent_id: 'intent-correct-f008-02',
        base_version: 2,
        correction_kind: 'IDENTITY_MISTAKEN',
        reason: 'Applicant name spelt wrongly on the form',
      }),
    );
    expect(second).toMatchObject({ correction_version: 2, base_version: 2 });
    expect(double.tables.admission_corrections).toHaveLength(2);
    expect(double.tables.admission_applications[0].version).toBe(3);
  });

  it('refuses a stale base with ADMISSIONS.CORRECTION.STALE_BASE and writes nothing', async () => {
    const { controller, double, audit } = await buildHandler(baseSeed());

    const error = await controller
      .correctApplication(
        requestAs(TENANT),
        APPLICATION,
        dto({ base_version: 7 }),
      )
      .catch((caught: unknown) => caught);

    expect(domainCode(error)).toBe(ErrorCode.ADMISSIONS_CORRECTION_STALE_BASE);
    expect(double.tables.admission_corrections).toHaveLength(0);
    expect(double.tables.admission_applications[0].version).toBe(1);
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('refuses while an ISSUED offer depends on the application, so an accepted offer never changes silently', async () => {
    const seed = baseSeed();
    seed.offers = [
      {
        id: 'offer-f008',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: APPLICATION,
        offer_state: 'ISSUED',
      },
    ];
    const { controller, double } = await buildHandler(seed);

    const error = await controller
      .correctApplication(requestAs(TENANT), APPLICATION, dto())
      .catch((caught: unknown) => caught);

    expect(domainCode(error)).toBe(
      ErrorCode.ADMISSIONS_CORRECTION_DEPENDENT_OFFER_ACTIVE,
    );
    expect(double.tables.admission_corrections).toHaveLength(0);
    expect(double.tables.admission_applications[0].version).toBe(1);
  });

  it('refuses an application that is not in a correctable state', async () => {
    const seed = baseSeed();
    seed.applications![0].state = 'OFFERED';
    const { controller, double } = await buildHandler(seed);

    const error = await controller
      .correctApplication(requestAs(TENANT), APPLICATION, dto())
      .catch((caught: unknown) => caught);

    expect(domainCode(error)).toBe(
      ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
    );
    expect(double.tables.admission_corrections).toHaveLength(0);
  });

  it('answers the identical not-found for a foreign school and for a foreign tenant', async () => {
    const { controller } = await buildHandler(baseSeed());

    const foreignSchool = await controller
      .correctApplication(
        requestAs(TENANT),
        APPLICATION,
        dto({ organization_id: OTHER_SCHOOL }),
      )
      .catch((caught: unknown) => caught);
    const foreignTenant = await controller
      .correctApplication(requestAs(OTHER_TENANT), APPLICATION, dto())
      .catch((caught: unknown) => caught);

    expect(domainCode(foreignSchool)).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(foreignSchool).toEqual(foreignTenant);
  });

  it('replays the original correction for the same intent and body without a second row', async () => {
    const { controller, double } = await buildHandler(baseSeed());
    const first = await controller.correctApplication(
      requestAs(TENANT),
      APPLICATION,
      dto(),
    );

    const replay = await controller.correctApplication(
      requestAs(TENANT),
      APPLICATION,
      dto(),
    );

    expect(replay).toEqual(first);
    expect(double.tables.admission_corrections).toHaveLength(1);
    expect(double.tables.admission_applications[0].version).toBe(2);
  });

  it('refuses a reused intent with a changed body as IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST', async () => {
    const { controller, double } = await buildHandler(baseSeed());
    await controller.correctApplication(requestAs(TENANT), APPLICATION, dto());

    const error = await controller
      .correctApplication(
        requestAs(TENANT),
        APPLICATION,
        dto({ reason: 'A different reason entirely' }),
      )
      .catch((caught: unknown) => caught);

    expect(domainCode(error)).toBe(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    );
    expect(double.tables.admission_corrections).toHaveLength(1);
  });

  it('rolls back the version move when the audit write fails', async () => {
    const seed = baseSeed();
    seed.auditFails = true;
    const { controller, double } = await buildHandler(seed);

    await expect(
      controller.correctApplication(requestAs(TENANT), APPLICATION, dto()),
    ).rejects.toThrow('audit unavailable');
    expect(double.tables.admission_corrections).toHaveLength(0);
    expect(double.tables.admission_applications[0].version).toBe(1);
  });

  it('returns the committed winner when a concurrent request takes the same intent first', async () => {
    const seed = baseSeed();
    seed.losePrimaryRace = true;
    const { controller, double } = await buildHandler(seed);

    const result = await controller.correctApplication(
      requestAs(TENANT),
      APPLICATION,
      dto(),
    );

    expect(result).toMatchObject({
      id: 'correction-winner',
      intent_id: INTENT,
    });
    expect(double.tables.admission_corrections).toHaveLength(1);
  });

  describe('HTTP route under FIRST_SCHOOL_PORTAL_V1', () => {
    let app: INestApplication;
    let reads: { anyRead: number };

    beforeAll(async () => {
      const double = createPrismaDouble(baseSeed());
      reads = double.reads;
      const moduleRef = await Test.createTestingModule({
        controllers: [AdmissionsCorrectionController],
        providers: [
          AdmissionsCorrectionService,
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
        .post(`/admissions/applications/${APPLICATION}/corrections`)
        .send({
          intent_id: INTENT,
          organization_id: SCHOOL,
          base_version: 1,
          correction_kind: 'EVIDENCE_CHANGED',
          reason: REASON,
        })
        .expect(404);

      expect(res.body).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
        details: { operation: 'BP-APPLICATION-CORRECT-001' },
      });
      expect(reads.anyRead).toBe(0);
    });
  });
});
