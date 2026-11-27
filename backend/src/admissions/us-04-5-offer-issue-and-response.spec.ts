import { validate } from 'class-validator';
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
import {
  ADMISSIONS_OFFER_RESPONSES,
  AdmissionsRespondOfferDto,
} from './dto/respond-offer.dto';
import { AdmissionsWithdrawApplicationDto } from './dto/withdraw-application.dto';
import { AdmissionsOfferService } from './admissions-offer.service';
import { AdmissionsExpiryService } from './admissions-expiry.service';
import { AccommodationStatePort } from './admissions-expiry-hold';
import {
  ADMISSIONS_ROW_IDS,
  isAdmissionsRowAdmitted,
} from './admissions-release-profile';
import { IssueOfferDto } from './dto/issue-offer.dto';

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

// US-04.5 (features/feature-04-admissions.md, "Issue an offer and record the
// applicant's response"). Composes the real FR-006 offer, FR-010 expiry, FR-007
// response and FR-009 withdrawal services over the in-memory double above.

const EXPIRY_POLICY = {
  id: 'expiry-policy-f045',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  version: 1,
  deadline_policy_ref: 'EXPIRY-POLICY-1',
};

function clearAccommodation(): AccommodationStatePort {
  return { evaluate: () => Promise.resolve('CLEAR' as const) };
}

function expiryFor(db: ReturnType<typeof createDb>) {
  return new AdmissionsExpiryService(
    db.prisma,
    auditDouble() as unknown as AuditService,
    clearAccommodation(),
  );
}

function dueSeed(): Partial<Tables> {
  return {
    ...seed({ expiresAt: PAST, localDeadline: new Date('2026-10-30') }),
    admission_expiry_policy_versions: [EXPIRY_POLICY],
  };
}

function issueDto(overrides: Partial<IssueOfferDto> = {}): IssueOfferDto {
  return Object.assign(new IssueOfferDto(), {
    intent_id: 'intent-offer-f045-01',
    organization_id: SCHOOL,
    terms_version: 'TERMS-2026-1',
    expires_at: FUTURE.toISOString(),
    local_deadline: '2099-12-15',
    base_offer_version: 0,
    ...overrides,
  });
}

describe('BPA-ADMISSIONS US-04.5 offer issue and response', () => {
  it('BP-ADMISSION-OFFER-ISSUE-AC-001: Offer issue: a decision or notice alone creates no accepted enrolment', async () => {
    const tables = seed({ applicationState: 'DECIDED', reservation: false });
    tables.admission_offers = [];
    tables.admission_policy_versions = [
      {
        id: 'policy-f045',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        policy_kind: 'OFFER_TERMS',
        version: 1,
        terms_version: 'TERMS-2026-1',
        deadline_policy_ref: 'DEADLINE-1',
      },
    ];
    const { db, responses, audit } = build(tables);
    const offers = new AdmissionsOfferService(
      db.prisma,
      audit as unknown as AuditService,
      new AdmissionsSchoolScope(grantsInSchool()),
    );

    const first = await offers.issueOffer(
      TENANT,
      DECISION,
      issueDto(),
      REGISTRAR,
    );
    expect(db.rows('admission_applications')[0].state).toBe('OFFERED');
    const second = await offers.issueOffer(
      TENANT,
      DECISION,
      issueDto({ intent_id: 'intent-offer-f045-02', base_offer_version: 1 }),
      REGISTRAR,
    );

    // Supersession keeps v1's exact terms, expiry, deadline and identity.
    const v1 = db.rows('admission_offers').find((row) => row.id === first.id);
    expect(v1).toMatchObject({
      offer_state: 'SUPERSEDED',
      offer_version: 1,
      terms_version: 'TERMS-2026-1',
      intent_id: 'intent-offer-f045-01',
    });
    // Neither issuing nor a notice accepts anything.
    expect(db.rows('admission_applications')[0].state).toBe('OFFERED');
    expect(db.rows('admission_offer_responses')).toHaveLength(0);

    await expect(
      responses.respond(
        TENANT,
        first.id,
        respondDto({ offer_version: 1 }),
        APPLICANT,
        NOW,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_OFFER_NOT_CURRENT,
      details: { offer_state: 'SUPERSEDED' },
    });
    // With no place held, the current version cannot be accepted either.
    await expect(
      responses.respond(
        TENANT,
        second.id,
        respondDto({ offer_version: 2 }),
        APPLICANT,
        NOW,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_OFFER_RESPONSE_CAPACITY_NOT_HELD,
    });
    expect(db.rows('admission_applications')[0].state).toBe('OFFERED');
  });

  it('BP-OFFER-RESPOND-AC-001: Offer response: expiry, replay, mismatch and races yield one response state', async () => {
    const { db, responses } = build(dueSeed());

    const expired = await expiryFor(db).evaluateOfferExpiry(
      TENANT,
      SCHOOL,
      OFFER,
      NOW,
    );
    expect(expired.transitioned).toBe(true);

    await expect(
      responses.respond(TENANT, OFFER, respondDto(), APPLICANT, NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_OFFER_NOT_CURRENT,
      details: { offer_state: 'EXPIRED' },
    });
    await expect(
      responses.respond(TENANT, OFFER, respondDto(), GUARDIAN, NOW),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(db.rows('admission_offers')[0].offer_state).toBe('EXPIRED');
    expect(db.rows('admission_offer_responses')).toHaveLength(0);
    expect(
      events(db).filter((e) => e.startsWith('ADMISSION_CAPACITY_')),
    ).toEqual(['ADMISSION_CAPACITY_EXPIRED']);
  });

  it('BP-BLUEPRINT-0193-R03-AC-001: Offer response: Applications retain distinct versioned review and offer states', async () => {
    const expiredCase = build(dueSeed());
    await expiryFor(expiredCase.db).evaluateOfferExpiry(
      TENANT,
      SCHOOL,
      OFFER,
      NOW,
    );
    expect(expiredCase.db.rows('admission_applications')[0].state).not.toBe(
      'ACCEPTED',
    );

    const withdrawnCase = build();
    await withdrawnCase.withdrawals.withdraw(
      TENANT,
      APPLICATION,
      withdrawDto(),
      APPLICANT,
      NOW,
    );
    await expect(
      withdrawnCase.responses.respond(
        TENANT,
        OFFER,
        respondDto(),
        APPLICANT,
        NOW,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_OFFER_NOT_CURRENT,
      details: { offer_state: 'WITHDRAWN' },
    });
    expect(withdrawnCase.db.rows('admission_applications')[0].state).toBe(
      'WITHDRAWN',
    );
  });

  it('BP-BLUEPRINT-0198-R01-AC-001: Offer response: Offer responses and capacity release reconcile to one outcome', async () => {
    const { db, responses, withdrawals } = build(seed());
    const accepted = await responses.respond(
      TENANT,
      OFFER,
      respondDto(),
      APPLICANT,
      NOW,
    );
    // The acknowledgement is lost; a withdrawal and the expiry sweep race in.
    await expect(
      withdrawals.withdraw(
        TENANT,
        APPLICATION,
        withdrawDto(),
        REPRESENTATIVE,
        NOW,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_WITHDRAWAL_ACCEPTED_ENROLMENT,
    });
    db.rows('admission_expiry_policy_versions').push(EXPIRY_POLICY);
    const sweep = await expiryFor(db).evaluateOfferExpiry(
      TENANT,
      SCHOOL,
      OFFER,
      new Date('2100-01-02T00:00:00Z'),
    );
    expect(sweep.transitioned).toBe(false);
    const retried = await responses.respond(
      TENANT,
      OFFER,
      respondDto(),
      APPLICANT,
      NOW,
    );

    expect(retried).toEqual(accepted);
    expect(db.rows('admission_offer_responses')).toHaveLength(1);
    expect(db.rows('admission_capacity_reservations')).toEqual([
      expect.objectContaining({ state: 'RESERVED' }),
    ]);
    expect(events(db)).toEqual(['ADMISSION_OFFER_RESPONSE_RECORDED']);
    expect(db.rows('admission_withdrawals')).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0200-R03-AC-001: Offer response: Admission transitions commit required audit and intent atomically', async () => {
    const response = build(seed(), {
      failOutboxEvent: 'ADMISSION_OFFER_RESPONSE_RECORDED',
    });
    await expect(
      response.responses.respond(TENANT, OFFER, respondDto(), APPLICANT, NOW),
    ).rejects.toThrow('injected outbox failure');
    expect(response.db.rows('admission_offers')[0].offer_state).toBe('ISSUED');
    expect(response.db.rows('admission_offer_responses')).toHaveLength(0);

    const withdrawal = build(seed(), {
      failOutboxEvent: 'ADMISSION_APPLICATION_WITHDRAWN',
    });
    await expect(
      withdrawal.withdrawals.withdraw(
        TENANT,
        APPLICATION,
        withdrawDto(),
        APPLICANT,
        NOW,
      ),
    ).rejects.toThrow('injected outbox failure');
    expect(withdrawal.db.rows('admission_applications')[0].state).toBe(
      'OFFERED',
    );
    expect(withdrawal.db.rows('admission_capacity_reservations')[0].state).toBe(
      'RESERVED',
    );
    expect(withdrawal.db.rows('admission_withdrawals')).toHaveLength(0);
    expect(withdrawal.db.rows('admission_outbox')).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0470-R03-AC-001: Offer response: Separate application, assessment, offer and enrollment with human decisions and appeal', async () => {
    // An application that skipped the decided/offered transitions cannot be
    // accepted, even when an offer row points at it.
    const { db, responses } = build(seed({ applicationState: 'SUBMITTED' }));
    await expect(
      responses.respond(TENANT, OFFER, respondDto(), APPLICANT, NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
    });
    expect(db.rows('admission_applications')[0].state).toBe('SUBMITTED');

    // No response kind is an enrolment.
    expect(ADMISSIONS_OFFER_RESPONSES).not.toContain('ENROLLED');
    const errors = await validate(
      Object.assign(new AdmissionsRespondOfferDto(), {
        ...respondDto(),
        response: 'ENROLLED',
      }),
    );
    expect(errors.map((error) => error.property)).toContain('response');
  });

  it('BP-BLUEPRINT-0545-R03-AC-001: Offer response: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps', () => {
    // The same offer response operation serves every institution type; inquiry,
    // equivalency and waitlist have no operation until their criteria exist.
    expect(ADMISSIONS_ROW_IDS).toContain('BP-OFFER-RESPOND-001');
    expect(
      ADMISSIONS_ROW_IDS.filter((row) =>
        /INQUIRY|EQUIVALENC|WAITLIST/.test(row),
      ),
    ).toEqual([]);
    expect(isAdmissionsRowAdmitted('BP-OFFER-RESPOND-001')).toBe(false);
  });
});
