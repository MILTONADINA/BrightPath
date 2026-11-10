import { Test } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { AdmissionsExpiryService } from './admissions-expiry.service';

// BP-APPLICATION-EXPIRE-001 (FR-010, features/feature-04-admissions.md). Drives the
// real expiry service against an in-memory Prisma double. The school-local deadline
// is evaluated in the tenant's zone (Africa/Nairobi, UTC+3), so the local day of
// 2026-11-10 ends at 2026-11-10T21:00Z. The server clock is the only time input.

const TENANT = '10000000-0000-0000-0000-00000000fa10';
const SCHOOL = '20000000-0000-0000-0000-00000000fa10';
const OTHER_SCHOOL = '20000000-0000-0000-0000-00000000fa11';
const OFFER = '70000000-0000-0000-0000-00000000fa10';
const APPLICATION = '30000000-0000-0000-0000-00000000fa10';
const DECISION = '60000000-0000-0000-0000-00000000fa10';
const POLICY = '40000000-0000-0000-0000-00000000fa10';
const TIMEZONE = 'Africa/Nairobi';
const EXPIRES_AT = new Date('2026-11-10T12:00:00Z');
const LOCAL_DAY = new Date('2026-11-10T00:00:00Z');
const BEFORE_LOCAL_DAY_ENDS = new Date('2026-11-10T20:59:59Z');
const LOCAL_DAY_ENDED = new Date('2026-11-10T21:00:00Z');

type Row = Record<string, unknown>;

interface Seed {
  offerState?: string;
  policies?: Row[];
  auditFails?: boolean;
  timezone?: string;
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

function baseOffer(state: string): Row {
  return {
    id: OFFER,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    application_id: APPLICATION,
    decision_id: DECISION,
    policy_version_id: POLICY,
    offer_version: 1,
    terms_version: 'TERMS-2026-1',
    expires_at: EXPIRES_AT,
    local_deadline: LOCAL_DAY,
    offer_state: state,
    superseded_at: null,
    expired_at: null,
    intent_id: 'intent-expire-f010-01',
    created_at: new Date('2026-11-01T08:00:00Z'),
  };
}

function createPrismaDouble(seed: Seed = {}) {
  const tables: Record<string, Row[]> = {
    admission_offers: [baseOffer(seed.offerState ?? 'ISSUED')],
    admission_expiry_policy_versions: [...(seed.policies ?? [])],
    tenants: [{ id: TENANT, timezone: seed.timezone ?? TIMEZONE }],
  };
  const reads = { anyRead: 0 };

  const prisma = {
    tenants: {
      findUnique: async (args: { where?: Row }) => {
        reads.anyRead += 1;
        return tables.tenants.find((row) => matches(row, args.where)) ?? null;
      },
    },
    admission_offers: {
      findFirst: async (args: { where?: Row }) => {
        reads.anyRead += 1;
        return tables.admission_offers.find((row) => matches(row, args.where));
      },
      updateMany: async (args: { where?: Row; data: Row }) => {
        const targets = tables.admission_offers.filter((row) =>
          matches(row, args.where),
        );
        for (const row of targets) Object.assign(row, args.data);
        return { count: targets.length };
      },
    },
    admission_expiry_policy_versions: {
      findFirst: async (args: { where?: Row; orderBy?: unknown }) => {
        reads.anyRead += 1;
        const found = tables.admission_expiry_policy_versions
          .filter((row) => matches(row, args.where))
          .sort((a, b) => Number(b.version) - Number(a.version));
        return found[0] ?? null;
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

const POLICY_V1: Row = {
  id: 'policy-v1',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  version: 1,
  deadline_policy_ref: 'EXPIRY-POLICY-1',
};
const POLICY_V2: Row = {
  ...POLICY_V1,
  id: 'policy-v2',
  version: 2,
  deadline_policy_ref: 'EXPIRY-POLICY-2',
};

async function buildService(seed: Seed) {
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
    providers: [
      AdmissionsExpiryService,
      { provide: PrismaService, useValue: double.prisma },
      { provide: AuditService, useValue: audit },
    ],
  }).compile();
  return { service: moduleRef.get(AdmissionsExpiryService), double, audit };
}

function domainCode(error: unknown): string | undefined {
  return error instanceof DomainException ? error.code : undefined;
}

describe('BP-APPLICATION-EXPIRE-001 (FR-010)', () => {
  it('expires an ISSUED offer once the expiry and the school-local deadline day have both ended, keeping expired_at and writing audit', async () => {
    const { service, double, audit } = await buildService({
      policies: [POLICY_V1],
    });

    const result = await service.evaluateOfferExpiry(
      TENANT,
      SCHOOL,
      OFFER,
      LOCAL_DAY_ENDED,
    );

    expect(result.transitioned).toBe(true);
    expect(result.offer).toMatchObject({
      id: OFFER,
      offer_state: 'EXPIRED',
      expired_at: LOCAL_DAY_ENDED,
    });
    expect(double.tables.admission_offers[0]).toMatchObject({
      offer_state: 'EXPIRED',
      expired_at: LOCAL_DAY_ENDED,
    });
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
    expect(audit.logAwait.mock.calls[0][0]).toMatchObject({
      userId: null,
      action: 'UPDATE',
      changes: {
        deadline_policy_version: 1,
        deadline_policy_ref: 'EXPIRY-POLICY-1',
      },
    });
  });

  it('does not expire while the school-local deadline day is still open, even after the absolute expiry', async () => {
    const { service, double, audit } = await buildService({
      policies: [POLICY_V1],
    });

    const result = await service.evaluateOfferExpiry(
      TENANT,
      SCHOOL,
      OFFER,
      BEFORE_LOCAL_DAY_ENDS,
    );

    expect(result.transitioned).toBe(false);
    expect(double.tables.admission_offers[0].offer_state).toBe('ISSUED');
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('does not expire before the absolute expiry, even when the school-local day has ended', async () => {
    const { service, double } = await buildService({ policies: [POLICY_V1] });
    const earlierLocalDay = new Date('2026-11-09T00:00:00Z');
    double.tables.admission_offers[0].local_deadline = earlierLocalDay;

    const result = await service.evaluateOfferExpiry(
      TENANT,
      SCHOOL,
      OFFER,
      new Date('2026-11-10T11:59:00Z'),
    );

    expect(result.transitioned).toBe(false);
    expect(double.tables.admission_offers[0].offer_state).toBe('ISSUED');
  });

  it('refuses with ADMISSIONS.POLICY.NOT_CONFIGURED and expires nothing when no expiry policy is published', async () => {
    const { service, double, audit } = await buildService({ policies: [] });

    const error = await service
      .evaluateOfferExpiry(TENANT, SCHOOL, OFFER, LOCAL_DAY_ENDED)
      .catch((caught: unknown) => caught);

    expect(domainCode(error)).toBe(ErrorCode.ADMISSIONS_POLICY_NOT_CONFIGURED);
    expect(double.tables.admission_offers[0].offer_state).toBe('ISSUED');
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('evaluates under the latest published expiry policy version', async () => {
    const { service, audit } = await buildService({
      policies: [POLICY_V1, POLICY_V2],
    });

    await service.evaluateOfferExpiry(TENANT, SCHOOL, OFFER, LOCAL_DAY_ENDED);

    expect(audit.logAwait.mock.calls[0][0].changes).toMatchObject({
      deadline_policy_version: 2,
      deadline_policy_ref: 'EXPIRY-POLICY-2',
    });
  });

  it('uses the tenant timezone for the school-local day, not UTC', async () => {
    const { service, double } = await buildService({
      policies: [POLICY_V1],
      timezone: 'UTC',
    });

    // Under UTC the local day ends at 2026-11-11T00:00Z, so 21:00Z is not yet due.
    const result = await service.evaluateOfferExpiry(
      TENANT,
      SCHOOL,
      OFFER,
      LOCAL_DAY_ENDED,
    );

    expect(result.transitioned).toBe(false);
    expect(double.tables.admission_offers[0].offer_state).toBe('ISSUED');
  });

  it('leaves a superseded offer alone and writes nothing', async () => {
    const { service, audit } = await buildService({
      offerState: 'SUPERSEDED',
      policies: [POLICY_V1],
    });

    const result = await service.evaluateOfferExpiry(
      TENANT,
      SCHOOL,
      OFFER,
      LOCAL_DAY_ENDED,
    );

    expect(result).toMatchObject({
      transitioned: false,
      offer: { offer_state: 'SUPERSEDED' },
    });
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('is idempotent: a second evaluation of an EXPIRED offer changes nothing and writes no second audit row', async () => {
    const { service, audit } = await buildService({ policies: [POLICY_V1] });
    await service.evaluateOfferExpiry(TENANT, SCHOOL, OFFER, LOCAL_DAY_ENDED);

    const again = await service.evaluateOfferExpiry(
      TENANT,
      SCHOOL,
      OFFER,
      new Date('2026-11-12T00:00:00Z'),
    );

    expect(again).toMatchObject({
      transitioned: false,
      offer: { offer_state: 'EXPIRED', expired_at: LOCAL_DAY_ENDED },
    });
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
  });

  it('answers the identical not-found for a foreign school', async () => {
    const { service } = await buildService({ policies: [POLICY_V1] });

    const error = await service
      .evaluateOfferExpiry(TENANT, OTHER_SCHOOL, OFFER, LOCAL_DAY_ENDED)
      .catch((caught: unknown) => caught);

    expect(domainCode(error)).toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });

  it('rolls back the EXPIRED move when the audit write fails', async () => {
    const { service, double } = await buildService({
      policies: [POLICY_V1],
      auditFails: true,
    });

    await expect(
      service.evaluateOfferExpiry(TENANT, SCHOOL, OFFER, LOCAL_DAY_ENDED),
    ).rejects.toThrow('audit unavailable');
    expect(double.tables.admission_offers[0]).toMatchObject({
      offer_state: 'ISSUED',
      expired_at: null,
    });
  });
});
