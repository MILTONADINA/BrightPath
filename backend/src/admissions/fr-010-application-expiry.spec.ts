import { Test } from '@nestjs/testing';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { PrismaService } from '../prisma/prisma.service';
import { capacityReservationsDelegate } from './testing/admissions-capacity-test-double';
import { outboxDelegate } from './testing/admissions-outbox-test-double';
import { AdmissionsExpiryService } from './admissions-expiry.service';
import { AdmissionsExpiryCronController } from './admissions-expiry-cron.controller';
import {
  ADMISSIONS_ACCOMMODATION_STATE,
  AccommodationState,
  UnevaluatedAccommodationState,
} from './admissions-expiry-hold';
import {
  ADMISSIONS_ROW_KEY,
  AdmissionsReleaseGuard,
} from './admissions-release.guard';
import { isAdmissionsRowAdmitted } from './admissions-release-profile';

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
  pendingAppeal?: boolean;
  accommodation?: AccommodationState;
  unevaluatedPort?: boolean;
  extraOffers?: Row[];
  reservations?: Row[];
}

function matchValue(actual: unknown, expected: unknown): boolean {
  if (expected && typeof expected === 'object' && 'in' in expected) {
    return (expected as { in: unknown[] }).in.includes(actual);
  }
  if (expected && typeof expected === 'object' && 'lte' in expected) {
    return (
      (actual as Date).getTime() <= (expected as { lte: Date }).lte.getTime()
    );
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
    admission_offers: [
      baseOffer(seed.offerState ?? 'ISSUED'),
      ...(seed.extraOffers ?? []),
    ],
    admission_appeals: seed.pendingAppeal
      ? [
          {
            id: 'appeal-f010',
            tenant_id: TENANT,
            organization_id: SCHOOL,
            application_id: APPLICATION,
            appeal_state: 'PENDING',
          },
        ]
      : [],
    admission_expiry_policy_versions: [...(seed.policies ?? [])],
    admission_capacity_reservations: [...(seed.reservations ?? [])],
    tenants: [{ id: TENANT, timezone: seed.timezone ?? TIMEZONE }],
  };
  const reads = { anyRead: 0 };

  const prisma = {
    admission_outbox: outboxDelegate(),
    tenants: {
      findUnique: async (args: { where?: Row }) => {
        reads.anyRead += 1;
        return tables.tenants.find((row) => matches(row, args.where)) ?? null;
      },
    },
    admission_capacity_reservations: capacityReservationsDelegate(
      () => tables.admission_capacity_reservations,
    ),
    admission_appeals: {
      findFirst: async (args: { where?: Row }) =>
        tables.admission_appeals.find((row) => matches(row, args.where)) ??
        null,
    },
    admission_offers: {
      findMany: async (args: { where?: Row; take?: number }) =>
        tables.admission_offers
          .filter((row) => matches(row, args.where))
          .sort(
            (a, b) =>
              (a.expires_at as Date).getTime() -
              (b.expires_at as Date).getTime(),
          )
          .slice(0, args.take ?? 100),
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
      seed.unevaluatedPort
        ? {
            provide: ADMISSIONS_ACCOMMODATION_STATE,
            useClass: UnevaluatedAccommodationState,
          }
        : {
            provide: ADMISSIONS_ACCOMMODATION_STATE,
            useValue: { evaluate: async () => seed.accommodation ?? 'CLEAR' },
          },
    ],
  }).compile();
  return { service: moduleRef.get(AdmissionsExpiryService), double, audit };
}

function domainCode(error: unknown): string | undefined {
  return error instanceof DomainException ? error.code : undefined;
}

describe('BP-APPLICATION-EXPIRE-001 (FR-010)', () => {
  it('a replacement policy affects later evaluations, never issued dates or earlier expiry facts', async () => {
    const laterOffer = { ...baseOffer('ISSUED'), id: 'later-offer' };
    const { service, double, audit } = await buildService({
      policies: [POLICY_V1],
      extraOffers: [laterOffer],
    });
    await service.evaluateOfferExpiry(TENANT, SCHOOL, OFFER, LOCAL_DAY_ENDED);
    const firstFact = structuredClone(audit.logAwait.mock.calls[0][0]);
    double.tables.admission_expiry_policy_versions.push(POLICY_V2);
    await service.evaluateOfferExpiry(
      TENANT,
      SCHOOL,
      'later-offer',
      LOCAL_DAY_ENDED,
    );
    expect(audit.logAwait.mock.calls[0][0]).toEqual(firstFact);
    expect(firstFact.changes).toMatchObject({
      deadline_policy_version: 1,
      deadline_policy_ref: 'EXPIRY-POLICY-1',
    });
    expect(audit.logAwait.mock.calls[1][0].changes).toMatchObject({
      deadline_policy_version: 2,
      deadline_policy_ref: 'EXPIRY-POLICY-2',
    });
    for (const offer of double.tables.admission_offers) {
      expect(offer.expires_at).toEqual(EXPIRES_AT);
      expect(offer.local_deadline).toEqual(LOCAL_DAY);
      expect(offer.terms_version).toBe('TERMS-2026-1');
    }
  });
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
    // FR-021: the outbox fact commits with the transition, PENDING until relayed.
    expect(double.prisma.admission_outbox.all()).toEqual([
      expect.objectContaining({
        event_type: 'ADMISSION_OFFER_EXPIRED',
        aggregate_type: 'AdmissionOffer',
        delivery_state: 'PENDING',
      }),
    ]);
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

  it('releases the offer place as EXPIRED in the same transaction and only once (FR-005)', async () => {
    const { service, double, audit } = await buildService({
      policies: [POLICY_V1],
      reservations: [
        {
          id: 'reservation-expiring',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          offer_id: OFFER,
          slot_no: 1,
          state: 'RESERVED',
          released_at: null,
        },
      ],
    });

    await service.evaluateOfferExpiry(TENANT, SCHOOL, OFFER, LOCAL_DAY_ENDED);
    await service.evaluateOfferExpiry(
      TENANT,
      SCHOOL,
      OFFER,
      new Date('2026-11-12T00:00:00Z'),
    );

    expect(double.tables.admission_capacity_reservations[0]).toMatchObject({
      state: 'EXPIRED',
      released_at: LOCAL_DAY_ENDED,
    });
    const released = audit.logAwait.mock.calls.filter(
      ([fact]) => fact.resourceType === 'AdmissionCapacityReservation',
    );
    expect(released).toHaveLength(1);
  });

  it('keeps the place reserved when the offer is held from expiry (FR-005)', async () => {
    const { service, double } = await buildService({
      policies: [POLICY_V1],
      pendingAppeal: true,
      reservations: [
        {
          id: 'reservation-held-by-appeal',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          offer_id: OFFER,
          slot_no: 1,
          state: 'RESERVED',
          released_at: null,
        },
      ],
    });

    await service.evaluateOfferExpiry(TENANT, SCHOOL, OFFER, LOCAL_DAY_ENDED);

    expect(double.tables.admission_capacity_reservations[0].state).toBe(
      'RESERVED',
    );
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

  it('holds a due offer while a pending appeal exists, and writes nothing', async () => {
    const { service, double, audit } = await buildService({
      policies: [POLICY_V1],
      pendingAppeal: true,
    });

    const result = await service.evaluateOfferExpiry(
      TENANT,
      SCHOOL,
      OFFER,
      LOCAL_DAY_ENDED,
    );

    expect(result).toMatchObject({
      transitioned: false,
      held_by: 'PENDING_APPEAL',
    });
    expect(double.tables.admission_offers[0].offer_state).toBe('ISSUED');
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('fails closed while the accommodation state cannot be evaluated (no source bound)', async () => {
    const { service, double, audit } = await buildService({
      policies: [POLICY_V1],
      unevaluatedPort: true,
    });

    const result = await service.evaluateOfferExpiry(
      TENANT,
      SCHOOL,
      OFFER,
      LOCAL_DAY_ENDED,
    );

    expect(result).toMatchObject({
      transitioned: false,
      held_by: 'ACCOMMODATION_NOT_CLEAR',
    });
    expect(double.tables.admission_offers[0].offer_state).toBe('ISSUED');
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('holds a due offer whose accommodation state is HELD', async () => {
    const { service, double } = await buildService({
      policies: [POLICY_V1],
      accommodation: 'HELD',
    });

    const result = await service.evaluateOfferExpiry(
      TENANT,
      SCHOOL,
      OFFER,
      LOCAL_DAY_ENDED,
    );

    expect(result.held_by).toBe('ACCOMMODATION_NOT_CLEAR');
    expect(double.tables.admission_offers[0].offer_state).toBe('ISSUED');
  });

  it('sweeps only due offers, oldest first and within the limit; a repeat sweep changes nothing', async () => {
    const earlier = new Date('2026-11-10T09:00:00Z');
    const future = new Date('2026-11-11T12:00:00Z');
    const extra = (id: string, expires: Date): Row => ({
      ...baseOffer('ISSUED'),
      id,
      expires_at: expires,
    });
    const { service, double, audit } = await buildService({
      policies: [POLICY_V1],
      extraOffers: [
        extra('70000000-0000-0000-0000-00000000fa11', earlier),
        extra('70000000-0000-0000-0000-00000000fa12', future),
      ],
    });

    const first = await service.sweepDueOffers(LOCAL_DAY_ENDED, 1);
    const second = await service.sweepDueOffers(LOCAL_DAY_ENDED, 100);
    const repeat = await service.sweepDueOffers(LOCAL_DAY_ENDED, 100);

    expect(first).toEqual({ examined: 1, expired: 1 });
    expect(second).toEqual({ examined: 1, expired: 1 });
    expect(repeat).toEqual({ examined: 0, expired: 0 });
    expect(
      double.tables.admission_offers.map((row) => row.offer_state),
    ).toEqual(['EXPIRED', 'EXPIRED', 'ISSUED']);
    expect(audit.logAwait).toHaveBeenCalledTimes(2);
    expect(audit.logAwait.mock.calls[0][0]).toMatchObject({ userId: null });
  });

  it('expires nothing for a school with no published policy and the sweep continues', async () => {
    const earlier = new Date('2026-11-10T09:00:00Z');
    const { service, double } = await buildService({
      policies: [POLICY_V1],
      extraOffers: [
        {
          ...baseOffer('ISSUED'),
          id: '70000000-0000-0000-0000-00000000fa13',
          organization_id: OTHER_SCHOOL,
          expires_at: earlier,
        },
      ],
    });

    const result = await service.sweepDueOffers(LOCAL_DAY_ENDED, 100);

    expect(result).toEqual({ examined: 2, expired: 1 });
    expect(double.tables.admission_offers[1].offer_state).toBe('ISSUED');
    expect(double.tables.admission_offers[0].offer_state).toBe('EXPIRED');
  });
});

describe('BP-APPLICATION-EXPIRE-001 scheduled sweep route (FR-010, FR-017)', () => {
  it('guards the internal cron route with the cron secret, then the release guard', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      AdmissionsExpiryCronController,
    ) as unknown[];

    expect(guards).toEqual([CronSecretGuard, AdmissionsReleaseGuard]);
  });

  it('binds the cron route to the expiry row, which the active profile does not admit', () => {
    expect(
      Reflect.getMetadata(
        ADMISSIONS_ROW_KEY,
        AdmissionsExpiryCronController.prototype.run,
      ),
    ).toBe('BP-APPLICATION-EXPIRE-001');
    expect(isAdmissionsRowAdmitted('BP-APPLICATION-EXPIRE-001')).toBe(false);
  });
});
