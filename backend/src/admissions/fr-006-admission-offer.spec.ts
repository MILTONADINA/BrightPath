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
import { capacityReservationsDelegate } from './testing/admissions-capacity-test-double';
import { AdmissionsOfferController } from './admissions-offer.controller';
import { AdmissionsOfferService } from './admissions-offer.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import { IssueOfferDto } from './dto/issue-offer.dto';

// BP-ADMISSION-OFFER-ISSUE-001 (FR-006, features/feature-04-admissions.md). Drives
// the real controller and service against an in-memory Prisma double that honours
// where clauses, version compare-and-set, supersession, the one-ISSUED partial
// index, rollback and P2002. The release guard denies the HTTP route under
// FIRST_SCHOOL_PORTAL_V1 (FR-017).

const TENANT = '10000000-0000-0000-0000-00000000f603';
const OTHER_TENANT = '10000000-0000-0000-0000-00000000f604';
const SCHOOL = '20000000-0000-0000-0000-00000000f603';
const OTHER_SCHOOL = '20000000-0000-0000-0000-00000000f604';
const APPLICATION = '30000000-0000-0000-0000-00000000f603';
const DECISION = '60000000-0000-0000-0000-00000000f603';
const REJECTED_DECISION = '60000000-0000-0000-0000-00000000f604';
const POLICY = '40000000-0000-0000-0000-00000000f603';
const ISSUER = '50000000-0000-0000-0000-00000000f603';
const TERMS = 'TERMS-2026-1';
const INTENT = 'intent-offer-f006-01';
const FUTURE = '2099-12-31T00:00:00.000Z';

type Row = Record<string, unknown>;

interface Seed {
  applications?: Row[];
  decisions?: Row[];
  policies?: Row[];
  offers?: Row[];
  reservations?: Row[];
  loseNextSupersession?: boolean;
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => row[key] === value);
}

function createPrismaDouble(seed: Seed = {}) {
  const tables: Record<string, Row[]> = {
    admission_applications: (seed.applications ?? []).map((row) => ({
      version: 1,
      ...row,
    })),
    admission_decisions: [...(seed.decisions ?? [])],
    admission_policy_versions: [...(seed.policies ?? [])],
    admission_offers: [...(seed.offers ?? [])],
    admission_capacity_reservations: [...(seed.reservations ?? [])],
  };
  let loseSupersession = seed.loseNextSupersession === true;
  const reads = { anyRead: 0 };
  const offerUpdateWheres: Row[] = [];
  let nextId = 1;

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
    admission_policy_versions: {
      findFirst: async (args: { where?: Row; orderBy?: unknown }) => {
        reads.anyRead += 1;
        const found = tables.admission_policy_versions
          .filter((row) => matches(row, args.where))
          .sort((a, b) => Number(b.version) - Number(a.version));
        return found[0] ?? null;
      },
    },
    admission_capacity_reservations: capacityReservationsDelegate(
      () => tables.admission_capacity_reservations,
    ),
    admission_offers: {
      findFirst: async (args: { where?: Row }) => {
        reads.anyRead += 1;
        return tables.admission_offers.find((row) => matches(row, args.where));
      },
      updateMany: async (args: { where?: Row; data: Row }) => {
        offerUpdateWheres.push({ ...args.where });
        if (loseSupersession) {
          loseSupersession = false;
          return { count: 0 };
        }
        const targets = tables.admission_offers.filter((row) =>
          matches(row, args.where),
        );
        for (const row of targets) Object.assign(row, args.data);
        return { count: targets.length };
      },
      create: async (args: { data: Row }) => {
        const d = args.data;
        const sameIntent = tables.admission_offers.some(
          (row) =>
            row.tenant_id === d.tenant_id && row.intent_id === d.intent_id,
        );
        const issuedElsewhere = tables.admission_offers.some(
          (row) =>
            row.tenant_id === d.tenant_id &&
            row.organization_id === d.organization_id &&
            row.application_id === d.application_id &&
            row.offer_state === 'ISSUED',
        );
        if (sameIntent || issuedElsewhere) {
          throw new Prisma.PrismaClientKnownRequestError('Unique constraint', {
            code: 'P2002',
            clientVersion: 'test',
          });
        }
        const row: Row = {
          id: `offer-${nextId++}`,
          offer_state: 'ISSUED',
          superseded_at: null,
          created_at: new Date('2026-11-10T14:00:00Z'),
          ...d,
        };
        tables.admission_offers.push(row);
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
  return { prisma, tables, reads, offerUpdateWheres };
}

function baseSeed(): Seed {
  return {
    applications: [
      {
        id: APPLICATION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state: 'DECIDED',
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
      {
        id: REJECTED_DECISION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: APPLICATION,
        outcome: 'REJECT',
      },
    ],
    policies: [
      {
        id: POLICY,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        policy_kind: 'OFFER_TERMS',
        version: 1,
        terms_version: TERMS,
        deadline_policy_ref: 'DEADLINE-POLICY-1',
      },
    ],
  };
}

function dto(overrides: Partial<IssueOfferDto> = {}): IssueOfferDto {
  return Object.assign(new IssueOfferDto(), {
    intent_id: INTENT,
    organization_id: SCHOOL,
    terms_version: TERMS,
    expires_at: FUTURE,
    local_deadline: '2099-12-15',
    base_offer_version: 0,
    ...overrides,
  });
}

function requestAs(tenantId: string): Request {
  return { user: { sub: ISSUER, tenant_id: tenantId } } as Request;
}

async function buildHandler(seed: Seed) {
  const double = createPrismaDouble(seed);
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const moduleRef = await Test.createTestingModule({
    controllers: [AdmissionsOfferController],
    providers: [
      AdmissionsOfferService,
      AdmissionsReleaseGuard,
      { provide: PrismaService, useValue: double.prisma },
      ...admissionsScopeProviders(double.prisma),
      { provide: AuditService, useValue: audit },
    ],
  }).compile();
  return {
    controller: moduleRef.get(AdmissionsOfferController),
    double,
    audit,
  };
}

function domainCode(error: unknown): string | undefined {
  return error instanceof DomainException ? error.code : undefined;
}

describe('BP-ADMISSION-OFFER-ISSUE-001 (FR-006)', () => {
  it('issues version 1 from an ADMIT decision, moves the application to OFFERED, and creates no enrolment', async () => {
    const { controller, double, audit } = await buildHandler(baseSeed());

    const result = await controller.issueOffer(
      requestAs(TENANT),
      DECISION,
      dto(),
    );

    expect(result).toMatchObject({
      decision_id: DECISION,
      application_id: APPLICATION,
      offer_version: 1,
      terms_version: TERMS,
      offer_state: 'ISSUED',
    });
    expect(result.expires_at.toISOString()).toBe(FUTURE);
    expect(double.tables.admission_offers).toHaveLength(1);
    // FR-021: the outbox fact commits with the transition, PENDING until relayed.
    expect(double.prisma.admission_outbox.all()).toEqual([
      expect.objectContaining({
        event_type: 'ADMISSION_OFFER_ISSUED',
        aggregate_type: 'AdmissionOffer',
        delivery_state: 'PENDING',
      }),
    ]);
    expect(double.tables.admission_applications[0]).toMatchObject({
      state: 'OFFERED',
      version: 2,
    });
    expect(Object.keys(double.tables).sort()).toEqual([
      'admission_applications',
      'admission_capacity_reservations',
      'admission_decisions',
      'admission_offers',
      'admission_policy_versions',
    ]);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        userId: ISSUER,
        action: 'CREATE',
        resourceType: 'AdmissionOffer',
        schoolId: SCHOOL,
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
  });

  it('refuses an offer from a rejection and writes nothing', async () => {
    const { controller, double } = await buildHandler(baseSeed());

    await expect(
      controller.issueOffer(requestAs(TENANT), REJECTED_DECISION, dto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_OFFER_DECISION_NOT_ADMIT,
    });
    expect(double.tables.admission_offers).toHaveLength(0);
  });

  it('refuses until the school configures current offer terms', async () => {
    const { controller, double } = await buildHandler({
      ...baseSeed(),
      policies: [],
    });

    await expect(
      controller.issueOffer(requestAs(TENANT), DECISION, dto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_POLICY_NOT_CONFIGURED,
    });
    expect(double.tables.admission_offers).toHaveLength(0);
  });

  it('refuses terms that are not the current version', async () => {
    const { controller, double } = await buildHandler(baseSeed());

    await expect(
      controller.issueOffer(
        requestAs(TENANT),
        DECISION,
        dto({ terms_version: 'TERMS-2025-9' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ADMISSIONS_OFFER_STALE_BASE });
    expect(double.tables.admission_offers).toHaveLength(0);
  });

  it('refuses an expiry that is not in the future (server clock, not a client clock)', async () => {
    const { controller, double } = await buildHandler(baseSeed());

    await expect(
      controller.issueOffer(
        requestAs(TENANT),
        DECISION,
        dto({ expires_at: '2001-01-01T00:00:00.000Z' }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_OFFER_EXPIRY_INVALID,
    });
    expect(double.tables.admission_offers).toHaveLength(0);
  });

  it('supersedes the current version and keeps its terms; a stale base is refused', async () => {
    const { controller, double } = await buildHandler(baseSeed());
    await controller.issueOffer(requestAs(TENANT), DECISION, dto());

    await expect(
      controller.issueOffer(
        requestAs(TENANT),
        DECISION,
        dto({ intent_id: 'intent-offer-f006-02', base_offer_version: 0 }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ADMISSIONS_OFFER_STALE_BASE });

    const second = await controller.issueOffer(
      requestAs(TENANT),
      DECISION,
      dto({ intent_id: 'intent-offer-f006-02', base_offer_version: 1 }),
    );

    expect(second.offer_version).toBe(2);
    const versions = [...double.tables.admission_offers].sort(
      (a, b) => Number(a.offer_version) - Number(b.offer_version),
    );
    expect(versions.map((row) => row.offer_state)).toEqual([
      'SUPERSEDED',
      'ISSUED',
    ]);
    expect(versions[0].terms_version).toBe(TERMS);
    expect(versions[0].superseded_at).toBeInstanceOf(Date);
  });

  it('supersedes only the current version of the caller tenant and school (INV-TENANCY-001)', async () => {
    const { controller, double } = await buildHandler(baseSeed());
    const first = await controller.issueOffer(
      requestAs(TENANT),
      DECISION,
      dto(),
    );
    await controller.issueOffer(
      requestAs(TENANT),
      DECISION,
      dto({ intent_id: 'intent-offer-f006-02', base_offer_version: 1 }),
    );

    expect(double.offerUpdateWheres).toEqual([
      {
        id: first.id,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offer_state: 'ISSUED',
      },
    ]);
  });

  it('releases the place held by a superseded offer in the same transaction (FR-005)', async () => {
    const { controller, double, audit } = await buildHandler(baseSeed());
    const first = await controller.issueOffer(
      requestAs(TENANT),
      DECISION,
      dto(),
    );
    double.tables.admission_capacity_reservations.push({
      id: 'reservation-held',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      offer_id: first.id,
      slot_no: 1,
      state: 'RESERVED',
      released_at: null,
    });

    await controller.issueOffer(
      requestAs(TENANT),
      DECISION,
      dto({ intent_id: 'intent-offer-f006-release', base_offer_version: 1 }),
    );

    const [reservation] = double.tables.admission_capacity_reservations;
    expect(reservation.state).toBe('RELEASED');
    expect(reservation.released_at).toBeInstanceOf(Date);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'AdmissionCapacityReservation',
        resourceId: 'reservation-held',
        changes: { state: 'RELEASED' },
      }),
      expect.anything(),
    );
  });

  it('answers an unknown, cross-tenant and cross-school decision with one identical not-found body', async () => {
    const { controller } = await buildHandler(baseSeed());
    const unknown = await controller
      .issueOffer(
        requestAs(TENANT),
        '60000000-0000-0000-0000-0000000000ff',
        dto(),
      )
      .catch((error: unknown) => error);
    const otherTenant = await controller
      .issueOffer(requestAs(OTHER_TENANT), DECISION, dto())
      .catch((error: unknown) => error);
    const otherSchool = await controller
      .issueOffer(
        requestAs(TENANT),
        DECISION,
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

  it('replays the same intent to the original offer and refuses reuse with other terms', async () => {
    const { controller, double } = await buildHandler(baseSeed());
    const first = await controller.issueOffer(
      requestAs(TENANT),
      DECISION,
      dto(),
    );

    const replay = await controller.issueOffer(
      requestAs(TENANT),
      DECISION,
      dto(),
    );

    expect(replay.id).toBe(first.id);
    expect(double.tables.admission_offers).toHaveLength(1);
    await expect(
      controller.issueOffer(
        requestAs(TENANT),
        DECISION,
        dto({ local_deadline: '2099-12-20' }),
      ),
    ).resolves.toMatchObject({ id: first.id });
    await expect(
      controller.issueOffer(
        requestAs(TENANT),
        DECISION,
        dto({ organization_id: OTHER_SCHOOL }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    await expect(
      controller.issueOffer(requestAs(TENANT), REJECTED_DECISION, dto()),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
  });

  it('rolls the new version back when the current version was superseded under it', async () => {
    const { controller, double } = await buildHandler({
      ...baseSeed(),
      offers: [
        {
          id: 'offer-current',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          application_id: APPLICATION,
          decision_id: DECISION,
          policy_version_id: POLICY,
          offer_version: 1,
          terms_version: TERMS,
          expires_at: new Date(FUTURE),
          local_deadline: new Date('2099-12-15'),
          offer_state: 'ISSUED',
          superseded_at: null,
          issued_by: ISSUER,
          intent_id: 'intent-offer-f006-00',
          created_at: new Date('2026-11-10T14:00:00Z'),
        },
      ],
      loseNextSupersession: true,
    });

    await expect(
      controller.issueOffer(
        requestAs(TENANT),
        DECISION,
        dto({ base_offer_version: 1 }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ADMISSIONS_OFFER_STALE_BASE });
    expect(double.tables.admission_offers).toHaveLength(1);
    expect(double.tables.admission_offers[0].offer_state).toBe('ISSUED');
  });

  it('rolls the offer back when the audit write fails', async () => {
    const { controller, double, audit } = await buildHandler(baseSeed());
    audit.logAwait.mockRejectedValueOnce(new Error('audit unavailable'));

    await expect(
      controller.issueOffer(requestAs(TENANT), DECISION, dto()),
    ).rejects.toThrow('audit unavailable');
    expect(double.tables.admission_offers).toHaveLength(0);
    expect(double.tables.admission_applications[0].state).toBe('DECIDED');
  });

  describe('HTTP route under FIRST_SCHOOL_PORTAL_V1', () => {
    let app: INestApplication;
    let reads: { anyRead: number };

    beforeAll(async () => {
      const double = createPrismaDouble(baseSeed());
      reads = double.reads;
      const moduleRef = await Test.createTestingModule({
        controllers: [AdmissionsOfferController],
        providers: [
          AdmissionsOfferService,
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
        .post(`/admissions/decisions/${DECISION}/offers`)
        .send({
          intent_id: INTENT,
          organization_id: SCHOOL,
          terms_version: TERMS,
          expires_at: FUTURE,
          local_deadline: '2099-12-15',
          base_offer_version: 0,
        })
        .expect(404);

      expect(res.body).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
        details: { operation: 'BP-ADMISSION-OFFER-ISSUE-001' },
      });
      expect(reads.anyRead).toBe(0);
    });
  });
});
