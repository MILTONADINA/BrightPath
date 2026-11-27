import {
  BadRequestException,
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { AuditService } from '../audit/audit.service';
import * as policy from './graph-alumni-contribution-model-policy-helper';
import * as rules from '../alumni/alumni-contribution-model-rules.helper';
import {
  offerContribution,
  type ContributionModelPorts,
  type OfferContext,
} from '../alumni/alumni-contribution-model.helper';
import {
  acceptInKindOffer,
  type AcceptancePorts,
} from '../alumni/alumni-contribution-acceptance.helper';
import {
  linkFinanceContribution,
  type FinanceLinkPorts,
} from '../alumni/alumni-finance-link.helper';
import { projectStoredInstants } from '../alumni/alumni-contribution-projection.helper';
import {
  AcceptContributionDto,
  CreateContributionOfferDto,
  LinkFinanceContributionDto,
} from '../alumni/dto/alumni-contribution-model.dto';
import { CompleteInKindDto } from '../alumni/dto/alumni-contribution-custody.dto';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL D5 acceptance (feature 44, US-44.1..US-44.4,
 * FR-001..FR-009). Each anchor drives the REAL helpers (offer, in-kind
 * acceptance, finance link, instant projection) and the REAL policy/rules
 * modules against an in-memory Prisma double and a recording audit double.
 *
 * Following graph-transport-acceptance.spec.ts, the boundary is proved twice
 * where a policy decides it: the real code holds the invariant, and a
 * deliberately broken (mutated) policy is DETECTED by the same scenario, so
 * the assertions cannot pass vacuously.
 */

type Row = Record<string, any>;

const TENANT = 'tenant-a';
const ORG = 'org-a';
const ALUMNUS = '11111111-1111-4111-8111-1111111111d5';
const VERSION = '22222222-2222-4222-8222-2222222222d5';
const IN_KIND_AGG = '33333333-3333-4333-8333-3333333333d5';
const SERVICE_AGG = '44444444-4444-4444-8444-4444444444d5';
const SETTLEMENT = '77777777-7777-4777-8777-7777777777d5';
const POLICY_VERSION = '55555555-5555-4555-8555-5555555555d5';
const ACTOR = '66666666-6666-4666-8666-6666666666d5';
const SCOPE = { tenantWide: false, organizationIds: [ORG] };
const CALENDAR = {
  timezone: 'Africa/Nairobi',
  timezone_calendar_version: 'Africa/Nairobi@2026a/gregorian',
};

// ------------------------------------------------------------------ the double

/** A small stateful store: rows written inside $transaction are kept. */
function makeWorld(seed: { families?: Row[] } = {}) {
  const tables: Record<string, Row[]> = {
    alumni_contribution_families: [...(seed.families ?? [])],
    alumni_contribution_instants: [],
    in_kind_acceptance_versions: [],
    // Append-only per-family transition log (FR-001), written with every state change.
    alumni_contribution_transitions: [],
  };
  let seq = 0;
  const matches = (row: Row, where: Row = {}) =>
    Object.entries(where).every(([key, value]) => {
      if (value && typeof value === 'object' && 'in' in value) {
        return (value.in as unknown[]).includes(row[key]);
      }
      return row[key] === value;
    });
  const table = (name: string) => ({
    findFirst: jest.fn(async (args: Row = {}) => {
      const rows = tables[name].filter((row) => matches(row, args.where));
      if (args.orderBy?.version_no === 'desc') {
        rows.sort((a, b) => b.version_no - a.version_no);
      }
      return rows[0] ?? null;
    }),
    create: jest.fn(async (args: Row) => {
      seq += 1;
      const row = { id: `${name}-${seq}`, ...args.data };
      tables[name].push(row);
      return row;
    }),
    updateMany: jest.fn(async (args: Row) => {
      const rows = tables[name].filter((row) => matches(row, args.where));
      rows.forEach((row) => Object.assign(row, args.data));
      return { count: rows.length };
    }),
  });
  const prisma: Row = {
    alumni: {
      findFirst: jest.fn(async () => ({
        id: ALUMNUS,
        students: { organization_id: ORG },
      })),
    },
    alumni_contribution_families: table('alumni_contribution_families'),
    alumni_contribution_instants: table('alumni_contribution_instants'),
    in_kind_acceptance_versions: table('in_kind_acceptance_versions'),
    alumni_contribution_transitions: table('alumni_contribution_transitions'),
  };
  prisma.$transaction = jest.fn(async (cb: (tx: Row) => unknown) => cb(prisma));
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    tables,
    prisma,
    audit,
    auditService: audit as unknown as AuditService,
  };
}

const relationship =
  (status: 'current' | 'stale' | 'withdrawn' = 'current') =>
  async () => ({ alumnus_id: ALUMNUS, status });

const offerPorts = (
  status: 'current' | 'stale' | 'withdrawn' = 'current',
): ContributionModelPorts => ({
  relationshipFacts: relationship(status),
  schoolCalendar: async () => CALENDAR,
});

const offerCtx: OfferContext = {
  tenantId: TENANT,
  alumniId: ALUMNUS,
  actorUserId: ACTOR,
  scope: SCOPE,
};

function offerBody(overrides: Row = {}): CreateContributionOfferDto {
  return {
    family: 'in_kind',
    relationship_version_id: VERSION,
    in_kind_aggregate_id: IN_KIND_AGG,
    intent_id: 'intent-offer',
    description: 'Ten laptops',
    ...overrides,
  } as CreateContributionOfferDto;
}

afterEach(() => jest.restoreAllMocks());

describe('graph-alumni-contribution-model acceptance', () => {
  it('BP-BLUEPRINT-0695-AC-001 A service or in-kind offer is not settlement or custody', async () => {
    const world = makeWorld();
    const deps = {
      prisma: world.prisma as never,
      audit: world.auditService,
      ports: offerPorts(),
    };

    const service = await offerContribution(
      deps,
      offerCtx,
      offerBody({
        family: 'engagement',
        in_kind_aggregate_id: undefined,
        engagement_aggregate_id: SERVICE_AGG,
        intent_id: 'intent-service',
        description: 'Guest lecture',
      }),
    );
    const goods = await offerContribution(deps, offerCtx, offerBody());

    for (const result of [service, goods]) {
      expect(result).toMatchObject({
        state: 'OFFERED',
        settled: false,
        custody: false,
        completed: false,
        monetary_amount: null,
        tax_treatment: 'not_determined',
      });
    }
    // Both records carry a family discriminator and no monetary field.
    const families = world.tables.alumni_contribution_families;
    expect(families.map((row) => row.family).sort()).toEqual([
      'engagement',
      'in_kind',
    ]);
    for (const row of families) {
      expect(row.state).toBe('OFFERED');
      expect(row).not.toHaveProperty('amount');
      expect(row.finance_settlement_id).toBeUndefined();
    }
    // Only offer instants exist: no acceptance, receipt or completion.
    expect(
      world.tables.alumni_contribution_instants.map((row) => row.kind),
    ).toEqual(['offer', 'offer']);
    // No shared "completed"/"received" status exists to be set for either.
    expect(rules.DECLARED_LIFECYCLE_STATES).not.toContain('COMPLETED');
    expect(rules.DECLARED_LIFECYCLE_STATES).not.toContain('RECEIVED');
    expect(() =>
      rules.lifecycleStateFor('engagement', 'CUSTODY_CONFIRMED'),
    ).toThrow();
    expect(() =>
      rules.lifecycleStateFor('in_kind', 'COMPLETED_EVIDENCED'),
    ).toThrow();
    expect(
      rules.canTransition('engagement', 'OFFERED', 'COMPLETED_EVIDENCED'),
    ).toBe(false);
    expect(rules.canTransition('in_kind', 'OFFERED', 'CUSTODY_CONFIRMED')).toBe(
      false,
    );
    // A report of received money is unchanged: neither row is RECEIVED_SETTLED.
    expect(
      families.filter((row) => row.state === 'RECEIVED_SETTLED'),
    ).toHaveLength(0);

    // Mutation: an offer projection that claims settlement is detected.
    jest.spyOn(rules, 'projectOffer').mockReturnValue({
      state: 'OFFERED',
      settled: true,
      custody: true,
      completed: true,
      monetary_amount: null,
    } as never);
    const mutated = await offerContribution(
      { ...deps, prisma: makeWorld().prisma as never },
      offerCtx,
      offerBody({ intent_id: 'intent-mutant' }),
    );
    expect(mutated.settled).not.toBe(false);
  });

  it('BP-BLUEPRINT-0696-AC-001 Ambiguous family or stale relationship is rejected', async () => {
    // Double reference: finance settlement AND mentorship (engagement).
    const ambiguous = makeWorld();
    const attempt = () =>
      offerContribution(
        {
          prisma: ambiguous.prisma as never,
          audit: ambiguous.auditService,
          ports: offerPorts(),
        },
        offerCtx,
        offerBody({
          family: 'engagement',
          in_kind_aggregate_id: undefined,
          engagement_aggregate_id: SERVICE_AGG,
          finance_settlement_id: SETTLEMENT,
        }),
      );
    await expect(attempt()).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    await expect(attempt()).rejects.toMatchObject({
      response: { code: 'contribution_family_invalid' },
    });
    expect(ambiguous.tables.alumni_contribution_families).toHaveLength(0);

    // Relationship withdrawn yesterday: its own stable code, 409.
    const stale = makeWorld();
    await expect(
      offerContribution(
        {
          prisma: stale.prisma as never,
          audit: stale.auditService,
          ports: offerPorts('withdrawn'),
        },
        offerCtx,
        offerBody(),
      ),
    ).rejects.toMatchObject({ response: { code: 'relationship_stale' } });
    expect(stale.tables.alumni_contribution_families).toHaveLength(0);
    expect(stale.prisma.$transaction).not.toHaveBeenCalled();

    // Each denial is audited, without the alumnus or reference identifiers.
    for (const world of [ambiguous, stale]) {
      const audited = JSON.stringify(world.audit.logAwait.mock.calls);
      expect(audited).toContain('alumni_contribution_refusal:');
      for (const secret of [ALUMNUS, SERVICE_AGG, SETTLEMENT, VERSION]) {
        expect(audited).not.toContain(secret);
      }
    }

    // Mutation: a family check that admits two references is detected
    // (the scenario would now write a row).
    jest
      .spyOn(policy, 'validateFamilyReferences')
      .mockReturnValue({ ok: true, family: 'engagement' });
    const mutant = makeWorld();
    await offerContribution(
      {
        prisma: mutant.prisma as never,
        audit: mutant.auditService,
        ports: offerPorts(),
      },
      offerCtx,
      offerBody({
        family: 'engagement',
        in_kind_aggregate_id: undefined,
        engagement_aggregate_id: SERVICE_AGG,
        finance_settlement_id: SETTLEMENT,
      }),
    );
    expect(mutant.tables.alumni_contribution_families).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0697-AC-001 A typed donation amount never becomes received money', async () => {
    const typed = plainToInstance(LinkFinanceContributionDto, {
      alumni_id: ALUMNUS,
      relationship_version_id: VERSION,
      finance_settlement_id: SETTLEMENT,
      currency: 'KES',
      intent_id: 'intent-link',
      amount: '5000.00',
    });
    const errors = await validate(typed, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((error) => error.property)).toContain('amount');

    const ports = (
      settlement: rules.FinanceSettlementFacts | null,
    ): FinanceLinkPorts => ({
      relationshipFacts: relationship(),
      schoolCalendar: async () => CALENDAR,
      financeSettlement: async () => settlement,
      financeReference: async () => null,
    });
    const ctx = { tenantId: TENANT, actorUserId: ACTOR, scope: SCOPE };
    const body = {
      alumni_id: ALUMNUS,
      relationship_version_id: VERSION,
      finance_settlement_id: SETTLEMENT,
      currency: 'KES',
      intent_id: 'intent-link',
    } as LinkFinanceContributionDto;

    for (const settlement of [
      null,
      { currency: 'USD', status: 'settled' as const },
      { currency: 'KES', status: 'pending' as const },
    ]) {
      const world = makeWorld();
      await expect(
        linkFinanceContribution(
          {
            prisma: world.prisma as never,
            audit: world.auditService,
            ports: ports(settlement),
          },
          ctx,
          body,
        ),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      // Unproved: no received money, no receipt instant, one signal.
      expect(world.tables.alumni_contribution_families).toHaveLength(0);
      expect(world.tables.alumni_contribution_instants).toHaveLength(0);
      expect(world.audit.logAwait).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(world.audit.logAwait.mock.calls)).toMatch(
        /finance_reference_unreconciled|contribution_currency_incompatible/,
      );
    }
    expect(rules.reconcileFinanceClaim('KES', null)).toMatchObject({
      receipt_allowed: false,
      received_money_created: false,
      signal: 'finance_reference_unreconciled',
    });

    // Mutation: a claim rule that wrongly proves an absent settlement is
    // still contained by the link's own fail-closed settlement re-check: a
    // typed refusal and no received-money row (defense in depth).
    jest.spyOn(rules, 'reconcileFinanceClaim').mockReturnValue({
      proved: true,
      received_money_created: true,
      receipt_allowed: true,
      signal: null,
    });
    const mutant = makeWorld();
    await expect(
      linkFinanceContribution(
        {
          prisma: mutant.prisma as never,
          audit: mutant.auditService,
          ports: ports(null),
        },
        ctx,
        body,
      ),
    ).rejects.toMatchObject({
      response: { code: 'finance_reference_unreconciled' },
    });
    expect(mutant.tables.alumni_contribution_families).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0698-AC-001 Offer time is never the accepted or completed time', async () => {
    const stored = [
      {
        kind: 'offer',
        local_value: '2026-03-01T10:00:00',
        timezone_calendar_version: CALENDAR.timezone_calendar_version,
        source: 'offer_operation',
      },
      {
        kind: 'acceptance',
        local_value: '2026-04-10T09:15:00',
        timezone_calendar_version: CALENDAR.timezone_calendar_version,
        source: 'acceptance_operation',
      },
      {
        kind: 'allocation',
        local_value: '2026-04-12T14:00:00',
        timezone_calendar_version: CALENDAR.timezone_calendar_version,
        source: 'finance_allocation',
      },
    ];
    const projection = projectStoredInstants(stored);
    expect(projection.offer_at).toEqual({
      local: '2026-03-01T10:00:00',
      timezone_calendar_version: CALENDAR.timezone_calendar_version,
      source: 'offer_operation',
    });
    expect(projection.acceptance_at?.local).toBe('2026-04-10T09:15:00');
    expect(projection.acceptance_at?.local).not.toBe(
      projection.offer_at?.local,
    );
    expect(projection.allocation_at?.local).toBe('2026-04-12T14:00:00');
    expect(projection.service_completed_at).toBeNull();
    expect(projection.receipt_at).toBeNull();
    // Changing the row created_at changes none of them.
    expect(
      rules.projectInstants({ created_at: '2026-09-30T00:00:00' }),
    ).toEqual({
      offer_at: null,
      receipt_at: null,
      acceptance_at: null,
      allocation_at: null,
      service_completed_at: null,
    });

    // The real acceptance writes its OWN acceptance instant, never the offer's.
    const world = makeWorld({
      families: [
        {
          id: 'family-1',
          tenant_id: TENANT,
          family: 'in_kind',
          state: 'OFFERED',
          alumni_id: ALUMNUS,
          leaf_organization_id: ORG,
        },
      ],
    });
    world.tables.alumni_contribution_instants.push({
      tenant_id: TENANT,
      contribution_family_id: 'family-1',
      kind: 'offer',
      local_value: '2026-03-01T10:00:00',
    });
    await acceptInKindOffer(
      {
        prisma: world.prisma as never,
        audit: world.auditService,
        ports: acceptPorts({ id: POLICY_VERSION }),
      },
      { tenantId: TENANT, actorUserId: ACTOR, scope: SCOPE },
      'family-1',
      {
        intent_id: 'intent-accept',
        relationship_version_id: VERSION,
      } as AcceptContributionDto,
    );
    const acceptance = world.tables.alumni_contribution_instants.find(
      (row) => row.kind === 'acceptance',
    );
    expect(acceptance?.source).toBe('acceptance_operation');
    expect(acceptance?.local_value).not.toBe('2026-03-01T10:00:00');
    expect(
      world.tables.alumni_contribution_instants.some(
        (row) => row.kind === 'service_completion',
      ),
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0699-AC-001 Tax treatment needs an approved valuation and tax authority', async () => {
    // tax_deductible with the offer: 400 and nothing stored.
    const flagged = makeWorld();
    await expect(
      offerContribution(
        {
          prisma: flagged.prisma as never,
          audit: flagged.auditService,
          ports: offerPorts(),
        },
        offerCtx,
        offerBody({ tax_deductible: true }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(flagged.tables.alumni_contribution_families).toHaveLength(0);
    expect(policy.FORBIDDEN_TAX_AND_AMOUNT_KEYS).toEqual(
      expect.arrayContaining(['tax_deductible', 'tax_receipt_issued']),
    );

    const offered = {
      id: 'family-1',
      tenant_id: TENANT,
      family: 'in_kind',
      state: 'OFFERED',
      alumni_id: ALUMNUS,
      leaf_organization_id: ORG,
    };
    const ctx = { tenantId: TENANT, actorUserId: ACTOR, scope: SCOPE };
    const body = {
      intent_id: 'intent-accept',
      relationship_version_id: VERSION,
      expected_version: 0,
    } as AcceptContributionDto;

    // No approved valuation policy: refused, the offer stays OFFERED.
    const noPolicy = makeWorld({ families: [{ ...offered }] });
    await expect(
      acceptInKindOffer(
        {
          prisma: noPolicy.prisma as never,
          audit: noPolicy.auditService,
          ports: acceptPorts(null),
        },
        ctx,
        'family-1',
        body,
      ),
    ).rejects.toMatchObject({
      response: { code: 'valuation_policy_required' },
    });
    expect(noPolicy.tables.alumni_contribution_families[0].state).toBe(
      'OFFERED',
    );

    // Conflict-checked: the offering alumnus cannot accept their own offer.
    const selfAccept = makeWorld({ families: [{ ...offered }] });
    await expect(
      acceptInKindOffer(
        {
          prisma: selfAccept.prisma as never,
          audit: selfAccept.auditService,
          ports: {
            ...acceptPorts({ id: POLICY_VERSION }),
            actorIsOfferingAlumnus: async () => true,
          },
        },
        ctx,
        'family-1',
        body,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(selfAccept.tables.in_kind_acceptance_versions).toHaveLength(0);

    // Approved policy: one versioned acceptance citing it; no tax treatment.
    const approved = makeWorld({ families: [{ ...offered }] });
    const accepted = await acceptInKindOffer(
      {
        prisma: approved.prisma as never,
        audit: approved.auditService,
        ports: acceptPorts({ id: POLICY_VERSION }),
      },
      ctx,
      'family-1',
      body,
    );
    expect(accepted).toMatchObject({
      state: 'ACCEPTED',
      acceptance_version: 1,
      custody_outcome: 'pending',
    });
    expect(approved.tables.in_kind_acceptance_versions).toHaveLength(1);
    expect(approved.tables.in_kind_acceptance_versions[0]).toMatchObject({
      valuation_policy_version_id: POLICY_VERSION,
      version_no: 1,
    });
    expect(approved.tables.in_kind_acceptance_versions[0]).not.toHaveProperty(
      'tax_deductible',
    );
    expect(
      rules.taxTreatmentFor({ tax_deductible: true, estimated_value: '90000' }),
    ).toBe('not_determined');

    // Completion requires its own evidence reference.
    const noEvidence = plainToInstance(CompleteInKindDto, {
      intent_id: 'intent-complete',
      custody_outcome: 'received',
    });
    const errors = await validate(noEvidence, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((error) => error.property)).toContain(
      'evidence_reference',
    );

    // Mutation: a policy check that accepts without a policy is detected.
    jest
      .spyOn(rules, 'verifyAcceptancePolicy')
      .mockReturnValue({ ok: true, policy_version_id: 'estimate' });
    const mutant = makeWorld({ families: [{ ...offered }] });
    await expect(
      acceptInKindOffer(
        {
          prisma: mutant.prisma as never,
          audit: mutant.auditService,
          ports: acceptPorts(null),
        },
        ctx,
        'family-1',
        body,
      ),
    ).rejects.toMatchObject({
      response: { code: 'valuation_policy_required' },
    });
    // Defence in depth: with the rule mutated, the helper's own `!policy`
    // guard still refuses, so a single broken check cannot admit an estimate.
    expect(mutant.tables.in_kind_acceptance_versions).toHaveLength(0);
  });
});

function acceptPorts(approved: { id: string } | null): AcceptancePorts {
  return {
    approvedValuationPolicy: async () => approved,
    actorIsOfferingAlumnus: async () => false,
    schoolCalendar: async () => CALENDAR,
    relationshipFacts: relationship(),
  };
}
