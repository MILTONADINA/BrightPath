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
import { AdmissionsWithdrawalController } from './admissions-withdrawal.controller';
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

// BP-APPLICATION-WITHDRAW-001 (FR-009, features/feature-04-admissions.md). Drives
// the real AdmissionsWithdrawalService against the in-memory double above. The
// HTTP route stays denied by AdmissionsReleaseGuard under FIRST_SCHOOL_PORTAL_V1,
// and the production authority bindings deny every principal.

describe('BPA-ADMISSIONS FR-009 application withdrawal (BP-APPLICATION-WITHDRAW-001)', () => {
  it('BP-APPLICATION-WITHDRAW-AC-001: the applicant withdraws an offered application; the offer is withdrawn, the place released once and decision history kept', async () => {
    const { db, withdrawals, audit } = build();
    const decisionBefore = structuredClone(db.rows('admission_decisions'));

    const view = await withdrawals.withdraw(
      TENANT,
      APPLICATION,
      withdrawDto(),
      APPLICANT,
      NOW,
    );

    expect(view).toMatchObject({
      application_id: APPLICATION,
      authority_basis: 'APPLICANT',
      offer_id: OFFER,
      capacity_outcome: 'RELEASED',
    });
    expect(db.rows('admission_applications')[0]).toMatchObject({
      state: 'WITHDRAWN',
      version: 4,
    });
    expect(db.rows('admission_offers')).toHaveLength(1);
    expect(db.rows('admission_offers')[0]).toMatchObject({
      offer_state: 'WITHDRAWN',
      terms_version: 'TERMS-2026-1',
      offer_version: 2,
    });
    expect(db.rows('admission_capacity_reservations')[0].state).toBe(
      'RELEASED',
    );
    expect(db.rows('admission_decisions')).toEqual(decisionBefore);
    expect(events(db).sort()).toEqual([
      'ADMISSION_APPLICATION_WITHDRAWN',
      'ADMISSION_CAPACITY_RELEASED',
    ]);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        userId: APPLICANT,
        resourceType: 'AdmissionWithdrawal',
        schoolId: SCHOOL,
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
  });

  it('BP-APPLICATION-WITHDRAW-AC-001: an unrelated guardian, a payer or staff cannot withdraw and see only not-found', async () => {
    for (const principal of [GUARDIAN, PAYER, REGISTRAR]) {
      const { db, withdrawals } = build();
      await expect(
        withdrawals.withdraw(
          TENANT,
          APPLICATION,
          withdrawDto(),
          principal,
          NOW,
        ),
      ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
      expect(db.rows('admission_applications')[0].state).toBe('OFFERED');
      expect(db.rows('admission_withdrawals')).toHaveLength(0);
      expect(db.rows('admission_capacity_reservations')[0].state).toBe(
        'RESERVED',
      );
    }
  });

  it('BP-APPLICATION-WITHDRAW-AC-001: a repeated withdrawal is idempotent under the same or a new intent', async () => {
    const { db, withdrawals, audit } = build();

    const first = await withdrawals.withdraw(
      TENANT,
      APPLICATION,
      withdrawDto(),
      APPLICANT,
      NOW,
    );
    const calls = audit.logAwait.mock.calls.length;
    const replay = await withdrawals.withdraw(
      TENANT,
      APPLICATION,
      withdrawDto(),
      APPLICANT,
      NOW,
    );
    const repeat = await withdrawals.withdraw(
      TENANT,
      APPLICATION,
      withdrawDto({ intent_id: 'intent-withdraw-f009-02' }),
      REPRESENTATIVE,
      NOW,
    );

    expect(replay).toEqual(first);
    expect(repeat).toEqual(first);
    expect(audit.logAwait.mock.calls.length).toBe(calls);
    expect(db.rows('admission_withdrawals')).toHaveLength(1);
    expect(db.rows('admission_outbox')).toHaveLength(2);
  });

  it('BP-APPLICATION-WITHDRAW-AC-001: the same intent for another principal is IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST', async () => {
    const { db, withdrawals } = build();
    await withdrawals.withdraw(
      TENANT,
      APPLICATION,
      withdrawDto(),
      APPLICANT,
      NOW,
    );

    await expect(
      withdrawals.withdraw(
        TENANT,
        APPLICATION,
        withdrawDto(),
        REPRESENTATIVE,
        NOW,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    expect(db.rows('admission_withdrawals')).toHaveLength(1);
  });

  it('BP-APPLICATION-WITHDRAW-AC-001: an accepted application is refused, never cascaded into a separate enrolment', async () => {
    const { db, withdrawals } = build(
      seed({ applicationState: 'ACCEPTED', offerState: 'ACCEPTED' }),
    );
    const before = structuredClone({
      applications: db.rows('admission_applications'),
      offers: db.rows('admission_offers'),
      reservations: db.rows('admission_capacity_reservations'),
    });

    await expect(
      withdrawals.withdraw(TENANT, APPLICATION, withdrawDto(), APPLICANT, NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_WITHDRAWAL_ACCEPTED_ENROLMENT,
    });
    expect({
      applications: db.rows('admission_applications'),
      offers: db.rows('admission_offers'),
      reservations: db.rows('admission_capacity_reservations'),
    }).toEqual(before);
    expect(db.rows('admission_withdrawals')).toHaveLength(0);
    expect(db.rows('admission_outbox')).toHaveLength(0);
  });

  it('BP-APPLICATION-WITHDRAW-AC-001: a draft, declined or expired application is refused with a typed state conflict', async () => {
    for (const state of ['DRAFT', 'DECLINED', 'EXPIRED']) {
      const { db, withdrawals } = build(seed({ applicationState: state }));
      await expect(
        withdrawals.withdraw(
          TENANT,
          APPLICATION,
          withdrawDto(),
          APPLICANT,
          NOW,
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
      });
      expect(db.rows('admission_withdrawals')).toHaveLength(0);
    }
  });

  it('BP-APPLICATION-WITHDRAW-AC-001: a submitted application with no offer is withdrawn with no capacity effect', async () => {
    const tables = seed({ applicationState: 'SUBMITTED', reservation: false });
    tables.admission_offers = [];
    const { db, withdrawals } = build(tables);

    const view = await withdrawals.withdraw(
      TENANT,
      APPLICATION,
      withdrawDto(),
      APPLICANT,
      NOW,
    );

    expect(view).toMatchObject({ offer_id: null, capacity_outcome: 'NONE' });
    expect(events(db)).toEqual(['ADMISSION_APPLICATION_WITHDRAWN']);
  });

  it('BP-APPLICATION-WITHDRAW-AC-001: a concurrent withdrawal by the representative converges on one withdrawal', async () => {
    // The representative's withdrawal commits after this request's last read and
    // before its transaction, so this one loses the application compare-and-set
    // and must converge on the winner rather than write a second withdrawal.
    let withdrawalReads = 0;
    const holder: { db?: ReturnType<typeof createDb> } = {};
    const { db, withdrawals } = build(seed(), {
      afterRead: (table) => {
        if (table !== 'admission_withdrawals' || !holder.db) return;
        withdrawalReads += 1;
        if (withdrawalReads !== 2) return;
        const rows = holder.db.rows.bind(holder.db);
        Object.assign(rows('admission_applications')[0], {
          state: 'WITHDRAWN',
          version: 4,
        });
        Object.assign(rows('admission_offers')[0], {
          offer_state: 'WITHDRAWN',
        });
        Object.assign(rows('admission_capacity_reservations')[0], {
          state: 'RELEASED',
          released_at: NOW,
        });
        rows('admission_withdrawals').push({
          id: 'withdrawal-representative',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          application_id: APPLICATION,
          withdrawn_by: REPRESENTATIVE,
          authority_basis: 'REPRESENTATIVE',
          offer_id: OFFER,
          capacity_outcome: 'RELEASED',
          intent_id: 'intent-withdraw-representative',
          created_at: NOW,
        });
      },
    });
    holder.db = db;

    const view = await withdrawals.withdraw(
      TENANT,
      APPLICATION,
      withdrawDto(),
      APPLICANT,
      NOW,
    );

    expect(view.id).toBe('withdrawal-representative');
    expect(db.rows('admission_withdrawals')).toHaveLength(1);
    // Released once, by the winner; the loser wrote no second fact.
    expect(db.rows('admission_outbox')).toHaveLength(0);
  });

  it('BP-APPLICATION-WITHDRAW-AC-001: a foreign tenant or sibling school answers the same not-found', async () => {
    const { db, withdrawals } = build();
    await expect(
      withdrawals.withdraw(
        OTHER_TENANT,
        APPLICATION,
        withdrawDto(),
        APPLICANT,
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    await expect(
      withdrawals.withdraw(
        TENANT,
        APPLICATION,
        withdrawDto({ organization_id: OTHER_SCHOOL }),
        APPLICANT,
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(db.rows('admission_withdrawals')).toHaveLength(0);
  });

  it('BP-APPLICATION-WITHDRAW-AC-001: the production bindings deny every principal (deny by default)', async () => {
    const db = createDb(seed());
    const production = new AdmissionsWithdrawalService(
      db.prisma,
      auditDouble() as unknown as AuditService,
      new AdmissionsSchoolScope(new NoAdmissionsCapabilityGrants()),
      new NoAdmissionsRespondentAuthority(),
    );
    await expect(
      production.withdraw(TENANT, APPLICATION, withdrawDto(), APPLICANT, NOW),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      new NoAdmissionsRespondentAuthority().resolve(),
    ).resolves.toEqual({ allowed: false });
    expect(db.rows('admission_withdrawals')).toHaveLength(0);
  });

  it('BP-APPLICATION-WITHDRAW-AC-001: FIRST_SCHOOL_PORTAL_V1 keeps the withdrawal route disabled behind the release guard', () => {
    expect(isAdmissionsRowAdmitted('BP-APPLICATION-WITHDRAW-001')).toBe(false);
    const handler = Object.getOwnPropertyDescriptor(
      AdmissionsWithdrawalController.prototype,
      'withdraw',
    )?.value as object;
    expect(Reflect.getMetadata(ADMISSIONS_ROW_KEY, handler)).toBe(
      'BP-APPLICATION-WITHDRAW-001',
    );
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      AdmissionsWithdrawalController,
    ) as unknown[];
    expect(guards[0]).toBe(AdmissionsReleaseGuard);
    expect(guards).toContain(AdmissionsIdempotencyKeyGuard);
  });
});
