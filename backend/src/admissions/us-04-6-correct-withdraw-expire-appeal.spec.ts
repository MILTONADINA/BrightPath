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
import { AdmissionsCorrectionService } from './admissions-correction.service';
import { AdmissionsAppealService } from './admissions-appeal.service';
import { AdmissionsExpiryService } from './admissions-expiry.service';
import { AccommodationState } from './admissions-expiry-hold';
import { CorrectApplicationDto } from './dto/correct-application.dto';
import { FileAppealDto, ResolveAppealDto } from './dto/appeal.dto';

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

// US-04.6 (features/feature-04-admissions.md, "Correct, withdraw, expire or appeal
// without rewriting history"). Composes the real FR-008 correction, FR-009
// withdrawal, FR-010 expiry and FR-011 appeal services over the double above.

const APPEALS_REVIEWER = '50000000-0000-0000-0000-0000000000c2';
const EXPIRY_POLICY = {
  id: 'expiry-policy-f046',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  version: 1,
  deadline_policy_ref: 'EXPIRY-POLICY-1',
};

function correctionFor(db: ReturnType<typeof createDb>) {
  return new AdmissionsCorrectionService(
    db.prisma,
    auditDouble() as unknown as AuditService,
    new AdmissionsSchoolScope(grantsInSchool()),
  );
}

function appealFor(db: ReturnType<typeof createDb>) {
  return new AdmissionsAppealService(
    db.prisma,
    auditDouble() as unknown as AuditService,
    new AdmissionsSchoolScope(grantsInSchool()),
  );
}

function expiryFor(
  db: ReturnType<typeof createDb>,
  accommodation: AccommodationState = 'CLEAR',
) {
  return new AdmissionsExpiryService(
    db.prisma,
    auditDouble() as unknown as AuditService,
    { evaluate: () => Promise.resolve(accommodation) },
  );
}

function correctionDto(
  overrides: Partial<CorrectApplicationDto> = {},
): CorrectApplicationDto {
  return Object.assign(new CorrectApplicationDto(), {
    intent_id: 'intent-correct-f046-01',
    organization_id: SCHOOL,
    base_version: 3,
    correction_kind: 'EVIDENCE_CHANGED',
    reason: 'Evidence was replaced after the offer was accepted.',
    ...overrides,
  });
}

function dueSeed(): Partial<Tables> {
  return {
    ...seed({ expiresAt: PAST, localDeadline: new Date('2026-10-30') }),
    admission_expiry_policy_versions: [EXPIRY_POLICY],
  };
}

describe('BPA-ADMISSIONS US-04.6 correct, withdraw, expire or appeal without rewriting history', () => {
  it('BP-APPLICATION-CORRECT-AC-001: Application correction: corrections cannot silently change an accepted offer or reservation', async () => {
    // After an accepted offer the correction is refused; offer and place are untouched.
    const accepted = build(
      seed({ applicationState: 'ACCEPTED', offerState: 'ACCEPTED' }),
    );
    const before = structuredClone({
      offers: accepted.db.rows('admission_offers'),
      reservations: accepted.db.rows('admission_capacity_reservations'),
    });
    await expect(
      correctionFor(accepted.db).correctApplication(
        TENANT,
        APPLICATION,
        correctionDto(),
        REGISTRAR,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
    });
    expect({
      offers: accepted.db.rows('admission_offers'),
      reservations: accepted.db.rows('admission_capacity_reservations'),
    }).toEqual(before);

    // A live ISSUED offer is a dependent that must be revalidated, not rewritten.
    const decided = build(seed({ applicationState: 'DECIDED' }));
    await expect(
      correctionFor(decided.db).correctApplication(
        TENANT,
        APPLICATION,
        correctionDto({ correction_kind: 'IDENTITY_MISTAKEN' }),
        REGISTRAR,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_CORRECTION_DEPENDENT_OFFER_ACTIVE,
    });

    // A stale base is refused.
    const stale = seed({ applicationState: 'SUBMITTED', reservation: false });
    stale.admission_offers = [];
    const submitted = build(stale);
    await expect(
      correctionFor(submitted.db).correctApplication(
        TENANT,
        APPLICATION,
        correctionDto({ base_version: 1 }),
        REGISTRAR,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_CORRECTION_STALE_BASE,
    });
    for (const harness of [accepted, decided, submitted]) {
      expect(harness.db.rows('admission_corrections')).toHaveLength(0);
    }
  });

  it('BP-APPLICATION-WITHDRAW-AC-001: Application withdrawal: only applicant authority withdraws and repeats are idempotent', async () => {
    const { db, withdrawals } = build();
    for (const principal of [GUARDIAN, PAYER]) {
      await expect(
        withdrawals.withdraw(
          TENANT,
          APPLICATION,
          withdrawDto(),
          principal,
          NOW,
        ),
      ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    }
    expect(db.rows('admission_applications')[0].state).toBe('OFFERED');

    const first = await withdrawals.withdraw(
      TENANT,
      APPLICATION,
      withdrawDto(),
      APPLICANT,
      NOW,
    );
    const repeat = await withdrawals.withdraw(
      TENANT,
      APPLICATION,
      withdrawDto({ intent_id: 'intent-withdraw-f046-02' }),
      APPLICANT,
      NOW,
    );
    expect(repeat).toEqual(first);
    // Lawful records are kept: decision and offer rows remain, offer terms intact.
    expect(db.rows('admission_decisions')).toHaveLength(1);
    expect(db.rows('admission_offers')[0]).toMatchObject({
      offer_version: 2,
      terms_version: 'TERMS-2026-1',
    });

    // A separate accepted enrolment is never revoked silently.
    const accepted = build(
      seed({ applicationState: 'ACCEPTED', offerState: 'ACCEPTED' }),
    );
    await expect(
      accepted.withdrawals.withdraw(
        TENANT,
        APPLICATION,
        withdrawDto(),
        APPLICANT,
        NOW,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_WITHDRAWAL_ACCEPTED_ENROLMENT,
    });
    expect(accepted.db.rows('admission_applications')[0].state).toBe(
      'ACCEPTED',
    );
  });

  it('BP-APPLICATION-EXPIRE-AC-001: Application expiry: a device clock or delivery failure cannot expire an application', async () => {
    // Neither request body carries a clock: the server instant is the only input.
    for (const key of ['now', 'device_time', 'client_time', 'expires_at']) {
      expect(Object.keys(respondDto())).not.toContain(key);
    }
    expect(Object.keys(withdrawDto())).toEqual([
      'intent_id',
      'organization_id',
    ]);

    // A failed notice delivery is not a deadline; the server clock says not due.
    const tables = {
      ...seed(),
      admission_expiry_policy_versions: [EXPIRY_POLICY],
      admission_outbox: [
        {
          id: 'outbox-notice-failed',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          event_type: 'ADMISSION_OFFER_ISSUED',
          aggregate_type: 'AdmissionOffer',
          aggregate_id: OFFER,
          delivery_state: 'FAILED',
        },
      ],
    };
    const notDue = build(tables);
    const result = await expiryFor(notDue.db).evaluateOfferExpiry(
      TENANT,
      SCHOOL,
      OFFER,
      NOW,
    );
    expect(result.transitioned).toBe(false);
    expect(notDue.db.rows('admission_offers')[0].offer_state).toBe('ISSUED');

    // A due offer with a pending appeal or an unevaluated accommodation is held.
    const appealHeld = build({
      ...dueSeed(),
      admission_appeals: [
        {
          id: 'appeal-pending-f046',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          application_id: APPLICATION,
          decision_id: DECISION,
          appeal_state: 'PENDING',
          filed_by: APPLICANT,
          intent_id: 'intent-appeal-pending',
        },
      ],
    });
    await expect(
      expiryFor(appealHeld.db).evaluateOfferExpiry(TENANT, SCHOOL, OFFER, NOW),
    ).resolves.toMatchObject({
      transitioned: false,
      held_by: 'PENDING_APPEAL',
    });

    const accommodationHeld = build(dueSeed());
    await expect(
      expiryFor(accommodationHeld.db, 'UNEVALUATED').evaluateOfferExpiry(
        TENANT,
        SCHOOL,
        OFFER,
        NOW,
      ),
    ).resolves.toMatchObject({
      transitioned: false,
      held_by: 'ACCOMMODATION_NOT_CLEAR',
    });
    expect(
      accommodationHeld.db.rows('admission_capacity_reservations')[0].state,
    ).toBe('RESERVED');
  });

  it('BP-APPLICATION-APPEAL-AC-001: Admission appeal: an appeal is not automatic admission or rejection', async () => {
    const { db } = build();
    const appeals = appealFor(db);
    const decisionBefore = structuredClone(db.rows('admission_decisions'));

    const filed = await appeals.fileAppeal(
      TENANT,
      DECISION,
      Object.assign(new FileAppealDto(), {
        intent_id: 'intent-appeal-f046-01',
        organization_id: SCHOOL,
        reason: 'The evidence was not considered.',
      }),
      APPLICANT,
    );
    expect(db.rows('admission_applications')[0].state).toBe('OFFERED');

    const resolveDto = (intent: string) =>
      Object.assign(new ResolveAppealDto(), {
        intent_id: intent,
        organization_id: SCHOOL,
        resolution: 'CONFIRMED',
        reason: 'Original decision confirmed on the evidence.',
      });
    // The original decision-maker is conflicted.
    await expect(
      appeals.resolveAppeal(
        TENANT,
        filed.id,
        resolveDto('intent-appeal-f046-02'),
        REGISTRAR,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_APPEAL_REVIEWER_CONFLICTED,
    });
    await appeals.resolveAppeal(
      TENANT,
      filed.id,
      resolveDto('intent-appeal-f046-03'),
      APPEALS_REVIEWER,
    );

    expect(db.rows('admission_appeals')[0]).toMatchObject({
      appeal_state: 'RESOLVED',
      resolution: 'CONFIRMED',
      resolved_by: APPEALS_REVIEWER,
    });
    // Neither filing nor resolving rewrote the decision or moved the application.
    expect(db.rows('admission_decisions')).toEqual(decisionBefore);
    expect(db.rows('admission_applications')[0].state).toBe('OFFERED');
    expect(db.rows('admission_offers')[0].offer_state).toBe('ISSUED');
  });
});
