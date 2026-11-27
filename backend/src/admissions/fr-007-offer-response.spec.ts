import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AdmissionsCapability } from '../common/capabilities/admissions.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { later } from './testing/admissions-later';
import {
  AdmissionsCapabilityGrantSource,
  AdmissionsSchoolScope,
  NoAdmissionsCapabilityGrants,
} from './admissions-school-scope.helper';
import {
  AdmissionsRespondentAuthorityPort,
  NoAdmissionsRespondentAuthority,
  RespondentAuthorityBasis,
} from './admissions-respondent-authority';
import { AdmissionsOfferResponseService } from './admissions-offer-response.service';
import { AdmissionsWithdrawalService } from './admissions-withdrawal.service';
import { AdmissionsRespondOfferDto } from './dto/respond-offer.dto';
import { AdmissionsWithdrawApplicationDto } from './dto/withdraw-application.dto';
import { AdmissionsOfferResponseController } from './admissions-offer-response.controller';
import { AdmissionsIdempotencyKeyGuard } from './admissions-idempotency-key.guard';
import {
  ADMISSIONS_ROW_KEY,
  AdmissionsReleaseGuard,
} from './admissions-release.guard';
import { isAdmissionsRowAdmitted } from './admissions-release-profile';

// ---- In-memory Prisma double (inline: this row owns no shared testing file) ----
// It honours tenant/school where clauses, `in` and `gt` filters, version
// compare-and-set with `increment`, the migrations' unique rules (P2002) and
// transaction rollback, so the real services run unchanged.

type Row = Record<string, unknown>;

function matchValue(actual: unknown, expected: unknown): boolean {
  if (expected && typeof expected === 'object' && !(expected instanceof Date)) {
    const filter = expected as { in?: unknown[]; gt?: Date };
    if (filter.in) return filter.in.includes(actual);
    if (filter.gt) {
      return actual instanceof Date && actual.getTime() > filter.gt.getTime();
    }
  }
  return actual === expected;
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) =>
    matchValue(row[key], value),
  );
}

function p2002(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('unique constraint', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

interface UniqueRule {
  keys: string[];
  when?: (row: Row) => boolean;
}

const UNIQUES: Record<string, UniqueRule[]> = {
  admission_offers: [
    { keys: ['tenant_id', 'intent_id'] },
    {
      keys: ['tenant_id', 'organization_id', 'application_id'],
      when: (row) => row.offer_state === 'ISSUED',
    },
  ],
  admission_capacity_reservations: [
    { keys: ['tenant_id', 'intent_id'] },
    {
      keys: ['tenant_id', 'organization_id', 'offer_id'],
      when: (row) => row.state === 'RESERVED',
    },
  ],
  admission_offer_responses: [
    { keys: ['tenant_id', 'intent_id'] },
    { keys: ['tenant_id', 'organization_id', 'offer_id'] },
  ],
  admission_withdrawals: [
    { keys: ['tenant_id', 'intent_id'] },
    { keys: ['tenant_id', 'organization_id', 'application_id'] },
  ],
  admission_outbox: [
    { keys: ['tenant_id', 'aggregate_type', 'aggregate_id', 'event_type'] },
  ],
};

type Tables = Record<string, Row[]>;

/** Column defaults the migrations declare, applied on create as the database would. */
const DEFAULTS: Record<string, Row> = {
  admission_offers: {
    offer_state: 'ISSUED',
    superseded_at: null,
    expired_at: null,
  },
  admission_capacity_reservations: { state: 'RESERVED', released_at: null },
  admission_appeals: {
    appeal_state: 'PENDING',
    resolution: null,
    resolution_reason: null,
    resolved_by: null,
    resolved_at: null,
  },
  admission_outbox: { delivery_state: 'PENDING', attempts: 0 },
};

interface Hooks {
  /**
   * Runs after a committed read outside any transaction step, so a test can let a
   * concurrent writer (expiry, another respondent) commit between the service's
   * read and its compare-and-set.
   */
  afterRead?: (table: string) => void;
  /** Runs before an updateMany; returning true makes it lose the race (count 0). */
  beforeUpdate?: (table: string, where: Row) => boolean;
  /** Throws inside the transaction when the named outbox event is written. */
  failOutboxEvent?: string;
}

function delegate(state: { tables: Tables }, name: string, hooks: Hooks) {
  let nextId = 1;
  const rows = () => state.tables[name];
  return {
    findFirst: (args: { where?: Row }) =>
      later(() => {
        const found = rows().find((row) => matches(row, args.where));
        const copy = found ? { ...found } : null;
        hooks.afterRead?.(name);
        return copy;
      }),
    findMany: (args: { where?: Row; take?: number }) =>
      later(() =>
        rows()
          .filter((row) => matches(row, args.where))
          .slice(0, args.take ?? 100)
          .map((row) => ({ ...row })),
      ),
    create: (args: { data: Row }) =>
      later(() => {
        const data = args.data;
        if (
          name === 'admission_outbox' &&
          hooks.failOutboxEvent === data.event_type
        ) {
          throw new Error('injected outbox failure');
        }
        const candidate: Row = {
          id: `${name}-${nextId++}`,
          created_at: new Date('2026-11-12T08:00:00Z'),
          ...DEFAULTS[name],
          ...data,
        };
        for (const rule of UNIQUES[name] ?? []) {
          if (rule.when && !rule.when(candidate)) continue;
          const clash = rows().some(
            (row) =>
              (!rule.when || rule.when(row)) &&
              rule.keys.every((key) => row[key] === candidate[key]),
          );
          if (clash) throw p2002();
        }
        rows().push(candidate);
        return candidate;
      }),
    updateMany: (args: { where?: Row; data: Row }) =>
      later(() => {
        if (hooks.beforeUpdate?.(name, args.where ?? {})) return { count: 0 };
        const targets = rows().filter((row) => matches(row, args.where));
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
      }),
  };
}

const TABLE_NAMES = [
  'admission_applications',
  'admission_decisions',
  'admission_policy_versions',
  'admission_offers',
  'admission_capacity_reservations',
  'admission_offer_responses',
  'admission_withdrawals',
  'admission_corrections',
  'admission_appeals',
  'admission_expiry_policy_versions',
  'admission_outbox',
];

function createDb(seed: Partial<Tables> = {}, hooks: Hooks = {}) {
  const state: { tables: Tables } = { tables: {} };
  for (const name of TABLE_NAMES) {
    state.tables[name] = (seed[name] ?? []).map((row) => ({ ...row }));
  }
  const prisma: Record<string, unknown> = {};
  for (const name of TABLE_NAMES) prisma[name] = delegate(state, name, hooks);
  // The tenant timezone the expiry evaluation reads (server-side, never a device).
  prisma.tenants = {
    findUnique: () => later(() => ({ timezone: 'Africa/Nairobi' })),
  };
  prisma.$transaction = async <T>(fn: (tx: unknown) => Promise<T>) => {
    const snapshot = structuredClone(state.tables);
    try {
      return await fn(prisma);
    } catch (error) {
      state.tables = snapshot;
      throw error;
    }
  };
  return {
    prisma: prisma as unknown as PrismaService,
    rows: (name: string) => state.tables[name],
  };
}
// ---- end of double ----

// ---- Fixtures ----
const TENANT = '10000000-0000-0000-0000-00000000f007';
const OTHER_TENANT = '10000000-0000-0000-0000-00000000f008';
const SCHOOL = '20000000-0000-0000-0000-00000000f007';
const OTHER_SCHOOL = '20000000-0000-0000-0000-00000000f008';
const APPLICATION = '30000000-0000-0000-0000-00000000f007';
const DECISION = '60000000-0000-0000-0000-00000000f007';
const OFFER = '70000000-0000-0000-0000-00000000f007';
const APPLICANT = '50000000-0000-0000-0000-0000000000a1';
const REPRESENTATIVE = '50000000-0000-0000-0000-0000000000a2';
const GUARDIAN = '50000000-0000-0000-0000-0000000000b1';
const PAYER = '50000000-0000-0000-0000-0000000000b2';
const REGISTRAR = '50000000-0000-0000-0000-0000000000c1';
const NOW = new Date('2026-11-12T09:00:00.000Z');
const FUTURE = new Date('2099-12-31T00:00:00.000Z');
const PAST = new Date('2026-11-01T00:00:00.000Z');

/**
 * Stand-in grant source: every listed capability in SCHOOL of TENANT only.
 * Production binds NoAdmissionsCapabilityGrants (deny-all, OWNER-GRANT-001).
 */
function grantsInSchool(
  only?: readonly AdmissionsCapability[],
): AdmissionsCapabilityGrantSource {
  return {
    grantedScope: (tenantId, _actorId, capability) =>
      later(() =>
        tenantId === TENANT && (!only || only.includes(capability))
          ? { tenantWide: false, organizationIds: [SCHOOL] }
          : null,
      ),
  };
}

/**
 * Stand-in applicant authority: only the applicant and their authorized
 * representative answer for APPLICATION. An unrelated guardian, a payer and staff
 * are never in the map. Production binds NoAdmissionsRespondentAuthority.
 */
function applicantAuthority(): AdmissionsRespondentAuthorityPort {
  const allowed: Record<string, RespondentAuthorityBasis> = {
    [APPLICANT]: 'APPLICANT',
    [REPRESENTATIVE]: 'REPRESENTATIVE',
  };
  return {
    resolve: (tenantId, organizationId, applicationId, principalId) =>
      later(() => {
        const basis = allowed[principalId];
        return tenantId === TENANT &&
          organizationId === SCHOOL &&
          applicationId === APPLICATION &&
          basis
          ? { allowed: true as const, basis }
          : { allowed: false as const };
      }),
  };
}

interface SeedOptions {
  applicationState?: string;
  offerState?: string;
  expiresAt?: Date;
  localDeadline?: Date;
  reservation?: boolean;
}

function seed(options: SeedOptions = {}): Partial<Tables> {
  return {
    admission_applications: [
      {
        id: APPLICATION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state: options.applicationState ?? 'OFFERED',
        version: 3,
      },
    ],
    admission_decisions: [
      {
        id: DECISION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: APPLICATION,
        decided_by: REGISTRAR,
        outcome: 'ADMIT',
        reasons: { summary: 'criteria met' },
        decision_version: 1,
      },
    ],
    admission_offers: [
      {
        id: OFFER,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: APPLICATION,
        decision_id: DECISION,
        offer_version: 2,
        terms_version: 'TERMS-2026-1',
        offer_state: options.offerState ?? 'ISSUED',
        expires_at: options.expiresAt ?? FUTURE,
        local_deadline: options.localDeadline ?? new Date('2099-12-15'),
        superseded_at: null,
        expired_at: null,
        issued_by: REGISTRAR,
        intent_id: 'intent-offer-issue-f007',
      },
    ],
    admission_capacity_reservations:
      options.reservation === false
        ? []
        : [
            {
              id: 'reservation-f007',
              tenant_id: TENANT,
              organization_id: SCHOOL,
              offer_id: OFFER,
              application_id: APPLICATION,
              programme_id: '80000000-0000-0000-0000-00000000f007',
              period_id: '90000000-0000-0000-0000-00000000f007',
              slot_no: 1,
              state: 'RESERVED',
              released_at: null,
              intent_id: 'intent-reserve-f007',
            },
          ],
  };
}

function auditDouble() {
  return { logAwait: jest.fn().mockResolvedValue(undefined) };
}

function build(
  tables: Partial<Tables> = seed(),
  hooks: Hooks = {},
  authority: AdmissionsRespondentAuthorityPort = applicantAuthority(),
) {
  const db = createDb(tables, hooks);
  const audit = auditDouble();
  const scope = new AdmissionsSchoolScope(grantsInSchool());
  const responses = new AdmissionsOfferResponseService(
    db.prisma,
    audit as unknown as AuditService,
    scope,
    authority,
  );
  const withdrawals = new AdmissionsWithdrawalService(
    db.prisma,
    audit as unknown as AuditService,
    scope,
    authority,
  );
  return { db, audit, scope, responses, withdrawals };
}

function respondDto(
  overrides: Partial<AdmissionsRespondOfferDto> = {},
): AdmissionsRespondOfferDto {
  return Object.assign(new AdmissionsRespondOfferDto(), {
    intent_id: 'intent-respond-f007-01',
    organization_id: SCHOOL,
    response: 'ACCEPTED',
    offer_version: 2,
    ...overrides,
  });
}

function withdrawDto(
  overrides: Partial<AdmissionsWithdrawApplicationDto> = {},
): AdmissionsWithdrawApplicationDto {
  return Object.assign(new AdmissionsWithdrawApplicationDto(), {
    intent_id: 'intent-withdraw-f009-01',
    organization_id: SCHOOL,
    ...overrides,
  });
}

function events(db: ReturnType<typeof createDb>): string[] {
  return db.rows('admission_outbox').map((row) => String(row.event_type));
}
// ---- end of fixtures ----

// BP-OFFER-RESPOND-001 (FR-007, features/feature-04-admissions.md). Drives the real
// AdmissionsOfferResponseService against the in-memory double above. The HTTP
// route stays denied by AdmissionsReleaseGuard under FIRST_SCHOOL_PORTAL_V1, and
// the production authority bindings deny every principal.

describe('BPA-ADMISSIONS FR-007 offer response (BP-OFFER-RESPOND-001)', () => {
  it('BP-OFFER-RESPOND-AC-001: an acceptance records one response, keeps the held place and creates no membership, payment or guardian authority', async () => {
    const { db, responses, audit } = build();

    const view = await responses.respond(
      TENANT,
      OFFER,
      respondDto(),
      APPLICANT,
      NOW,
    );

    expect(view).toMatchObject({
      offer_id: OFFER,
      application_id: APPLICATION,
      response: 'ACCEPTED',
      offer_version: 2,
      authority_basis: 'APPLICANT',
      capacity_outcome: 'HELD_FOR_ACCEPTANCE',
    });
    expect(db.rows('admission_offer_responses')).toHaveLength(1);
    expect(db.rows('admission_offers')[0].offer_state).toBe('ACCEPTED');
    expect(db.rows('admission_applications')[0]).toMatchObject({
      state: 'ACCEPTED',
      version: 4,
    });
    expect(db.rows('admission_capacity_reservations')[0].state).toBe(
      'RESERVED',
    );
    expect(events(db)).toEqual(['ADMISSION_OFFER_RESPONSE_RECORDED']);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        userId: APPLICANT,
        resourceType: 'AdmissionOfferResponse',
        schoolId: SCHOOL,
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
    // The double exposes only admissions tables: any membership, enrolment,
    // invoice, payment or guardian write would have thrown.
    for (const name of [
      'enrollments',
      'student_guardians',
      'invoices',
      'payments',
    ]) {
      expect((db.prisma as unknown as Record<string, unknown>)[name]).toBe(
        undefined,
      );
    }
  });

  it('BP-OFFER-RESPOND-AC-001: a decline releases the reservation exactly once, including on replay', async () => {
    const { db, responses } = build();
    const dto = respondDto({ response: 'DECLINED' });

    const first = await responses.respond(TENANT, OFFER, dto, APPLICANT, NOW);
    const replay = await responses.respond(TENANT, OFFER, dto, APPLICANT, NOW);

    expect(replay).toEqual(first);
    expect(first.capacity_outcome).toBe('RELEASED');
    expect(db.rows('admission_capacity_reservations')[0]).toMatchObject({
      state: 'RELEASED',
      released_at: NOW,
    });
    expect(db.rows('admission_applications')[0].state).toBe('DECLINED');
    expect(
      events(db).filter((e) => e === 'ADMISSION_CAPACITY_RELEASED'),
    ).toHaveLength(1);
    expect(db.rows('admission_offer_responses')).toHaveLength(1);
  });

  it('BP-OFFER-RESPOND-AC-001: a withdrawal response withdraws the application once and releases the place once', async () => {
    const { db, responses, withdrawals } = build();

    const view = await responses.respond(
      TENANT,
      OFFER,
      respondDto({ response: 'WITHDRAWN' }),
      REPRESENTATIVE,
      NOW,
    );

    expect(view).toMatchObject({
      response: 'WITHDRAWN',
      authority_basis: 'REPRESENTATIVE',
      capacity_outcome: 'RELEASED',
    });
    expect(db.rows('admission_applications')[0].state).toBe('WITHDRAWN');
    expect(db.rows('admission_withdrawals')).toEqual([
      expect.objectContaining({
        offer_id: OFFER,
        capacity_outcome: 'RELEASED',
      }),
    ]);
    // A later application withdrawal converges on the same one withdrawal.
    const repeat = await withdrawals.withdraw(
      TENANT,
      APPLICATION,
      withdrawDto({ intent_id: 'intent-withdraw-after-response' }),
      APPLICANT,
      NOW,
    );
    expect(repeat.id).toBe(db.rows('admission_withdrawals')[0].id);
    expect(db.rows('admission_withdrawals')).toHaveLength(1);
  });

  it('BP-OFFER-RESPOND-AC-001: replay after a lost acknowledgement returns the original response with no second effect', async () => {
    const { db, responses, audit } = build();

    const first = await responses.respond(
      TENANT,
      OFFER,
      respondDto(),
      APPLICANT,
      NOW,
    );
    const calls = audit.logAwait.mock.calls.length;
    const retried = await responses.respond(
      TENANT,
      OFFER,
      respondDto(),
      APPLICANT,
      NOW,
    );

    expect(retried).toEqual(first);
    expect(audit.logAwait.mock.calls.length).toBe(calls);
    expect(db.rows('admission_offer_responses')).toHaveLength(1);
    expect(db.rows('admission_outbox')).toHaveLength(1);
  });

  it('BP-OFFER-RESPOND-AC-001: the same intent with a different request is IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST', async () => {
    const { db, responses } = build();
    await responses.respond(TENANT, OFFER, respondDto(), APPLICANT, NOW);

    await expect(
      responses.respond(
        TENANT,
        OFFER,
        respondDto({ response: 'DECLINED' }),
        APPLICANT,
        NOW,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    await expect(
      responses.respond(TENANT, OFFER, respondDto(), REPRESENTATIVE, NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    expect(db.rows('admission_offer_responses')).toHaveLength(1);
  });

  it('BP-OFFER-RESPOND-AC-001: a concurrent expiry that wins the compare-and-set leaves one EXPIRED state and no response', async () => {
    let raced = false;
    const holder: { db?: ReturnType<typeof createDb> } = {};
    const { db, responses } = build(seed(), {
      // The expiry sweep commits after the service read the application and
      // before the response compare-and-set runs.
      afterRead: (table) => {
        if (table !== 'admission_applications' || raced || !holder.db) return;
        raced = true;
        Object.assign(holder.db.rows('admission_offers')[0], {
          offer_state: 'EXPIRED',
          expired_at: NOW,
        });
        Object.assign(holder.db.rows('admission_capacity_reservations')[0], {
          state: 'EXPIRED',
          released_at: NOW,
        });
      },
    });
    holder.db = db;

    await expect(
      responses.respond(TENANT, OFFER, respondDto(), APPLICANT, NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_OFFER_NOT_CURRENT,
      details: { offer_state: 'EXPIRED' },
    });
    expect(db.rows('admission_offer_responses')).toHaveLength(0);
    expect(db.rows('admission_applications')[0].state).toBe('OFFERED');
    expect(db.rows('admission_capacity_reservations')[0].state).toBe('EXPIRED');
  });

  it('BP-OFFER-RESPOND-AC-001: a second response under another intent converges on the first response state', async () => {
    const { db, responses } = build();
    await responses.respond(TENANT, OFFER, respondDto(), APPLICANT, NOW);

    const second = responses.respond(
      TENANT,
      OFFER,
      respondDto({
        intent_id: 'intent-respond-f007-02',
        response: 'WITHDRAWN',
      }),
      REPRESENTATIVE,
      NOW,
    );

    await expect(second).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_OFFER_NOT_CURRENT,
      details: { offer_state: 'ACCEPTED' },
    });
    expect(db.rows('admission_offer_responses')).toHaveLength(1);
    expect(db.rows('admission_withdrawals')).toHaveLength(0);
    expect(db.rows('admission_capacity_reservations')[0].state).toBe(
      'RESERVED',
    );
  });

  it('BP-OFFER-RESPOND-AC-001: an offer past its expiry on the server clock, superseded or of another version is refused', async () => {
    const pastExpiry = build(seed({ expiresAt: PAST }));
    await expect(
      pastExpiry.responses.respond(TENANT, OFFER, respondDto(), APPLICANT, NOW),
    ).rejects.toMatchObject({ code: ErrorCode.ADMISSIONS_OFFER_NOT_CURRENT });

    const superseded = build(seed({ offerState: 'SUPERSEDED' }));
    await expect(
      superseded.responses.respond(TENANT, OFFER, respondDto(), APPLICANT, NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_OFFER_NOT_CURRENT,
      details: { offer_state: 'SUPERSEDED' },
    });

    const stale = build();
    await expect(
      stale.responses.respond(
        TENANT,
        OFFER,
        respondDto({ offer_version: 1 }),
        APPLICANT,
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ADMISSIONS_OFFER_STALE_BASE });

    for (const harness of [pastExpiry, superseded, stale]) {
      expect(harness.db.rows('admission_offer_responses')).toHaveLength(0);
    }
  });

  it('BP-OFFER-RESPOND-AC-001: identity mismatch (unrelated guardian, payer or staff) answers not-found and writes nothing', async () => {
    for (const principal of [GUARDIAN, PAYER, REGISTRAR]) {
      const { db, responses } = build();
      await expect(
        responses.respond(TENANT, OFFER, respondDto(), principal, NOW),
      ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
      expect(db.rows('admission_offer_responses')).toHaveLength(0);
      expect(db.rows('admission_offers')[0].offer_state).toBe('ISSUED');
    }
  });

  it('BP-OFFER-RESPOND-AC-001: a foreign tenant or sibling school answers the same not-found', async () => {
    const { db, responses } = build();
    await expect(
      responses.respond(OTHER_TENANT, OFFER, respondDto(), APPLICANT, NOW),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    await expect(
      responses.respond(
        TENANT,
        OFFER,
        respondDto({ organization_id: OTHER_SCHOOL }),
        APPLICANT,
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(db.rows('admission_offer_responses')).toHaveLength(0);
  });

  it('BP-OFFER-RESPOND-AC-001: an acceptance with no held place is refused and rolls back', async () => {
    const { db, responses } = build(seed({ reservation: false }));

    await expect(
      responses.respond(TENANT, OFFER, respondDto(), APPLICANT, NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_OFFER_RESPONSE_CAPACITY_NOT_HELD,
    });
    expect(db.rows('admission_offers')[0].offer_state).toBe('ISSUED');
    expect(db.rows('admission_applications')[0].state).toBe('OFFERED');
    expect(db.rows('admission_offer_responses')).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0200-R03-AC-001: an outbox failure at the response boundary rolls every reversible change back', async () => {
    const { db, responses } = build(seed(), {
      failOutboxEvent: 'ADMISSION_OFFER_RESPONSE_RECORDED',
    });

    await expect(
      responses.respond(
        TENANT,
        OFFER,
        respondDto({ response: 'DECLINED' }),
        APPLICANT,
        NOW,
      ),
    ).rejects.toThrow('injected outbox failure');
    expect(db.rows('admission_offers')[0].offer_state).toBe('ISSUED');
    expect(db.rows('admission_capacity_reservations')[0].state).toBe(
      'RESERVED',
    );
    expect(db.rows('admission_applications')[0].state).toBe('OFFERED');
    expect(db.rows('admission_offer_responses')).toHaveLength(0);
    expect(db.rows('admission_outbox')).toHaveLength(0);
  });

  it('BP-OFFER-RESPOND-AC-001: the production bindings deny every principal (deny by default)', async () => {
    const db = createDb(seed());
    const audit = auditDouble() as unknown as AuditService;
    const production = new AdmissionsOfferResponseService(
      db.prisma,
      audit,
      new AdmissionsSchoolScope(new NoAdmissionsCapabilityGrants()),
      new NoAdmissionsRespondentAuthority(),
    );
    await expect(
      production.respond(TENANT, OFFER, respondDto(), APPLICANT, NOW),
    ).rejects.toBeInstanceOf(DomainException);

    const authorityOnly = new AdmissionsOfferResponseService(
      db.prisma,
      audit,
      new AdmissionsSchoolScope(grantsInSchool()),
      new NoAdmissionsRespondentAuthority(),
    );
    await expect(
      authorityOnly.respond(TENANT, OFFER, respondDto(), APPLICANT, NOW),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(db.rows('admission_offer_responses')).toHaveLength(0);
  });

  it('BP-OFFER-RESPOND-AC-001: FIRST_SCHOOL_PORTAL_V1 keeps the response route disabled behind the release guard', () => {
    expect(isAdmissionsRowAdmitted('BP-OFFER-RESPOND-001')).toBe(false);
    const handler = Object.getOwnPropertyDescriptor(
      AdmissionsOfferResponseController.prototype,
      'respond',
    )?.value as object;
    expect(Reflect.getMetadata(ADMISSIONS_ROW_KEY, handler)).toBe(
      'BP-OFFER-RESPOND-001',
    );
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      AdmissionsOfferResponseController,
    ) as unknown[];
    expect(guards[0]).toBe(AdmissionsReleaseGuard);
    expect(guards).toContain(AdmissionsIdempotencyKeyGuard);
  });
});
