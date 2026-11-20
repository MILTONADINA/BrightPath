import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { validate, validateSync } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import {
  CONTRIBUTION_FAMILIES,
  validateFamilyReferences,
  verifyRelationship,
} from '../common/graph-alumni-contribution-model-policy-helper';
import {
  acceptInKindOffer,
  type AcceptancePorts,
  type AcceptContext,
} from './alumni-contribution-acceptance.helper';
import {
  linkFinanceContribution,
  type FinanceLinkContext,
  type FinanceLinkPorts,
} from './alumni-finance-link.helper';
import {
  canTransition,
  lifecycleStateFor,
  projectOffer,
  reconcileFinanceClaim,
  reconcileFinanceReferences,
  taxTreatmentFor,
} from './alumni-contribution-model-rules.helper';
import { projectStoredInstants } from './alumni-contribution-projection.helper';
import {
  AcceptContributionDto,
  CreateContributionOfferDto,
  LinkFinanceContributionDto,
} from './dto/alumni-contribution-model.dto';
import { CompleteInKindDto } from './dto/alumni-contribution-custody.dto';

/**
 * P5 row proof for feature 44 (Alumni Contribution Model).
 *
 * Each `it` title contains the requirement id (BP-BLUEPRINT-0695-001 to
 * BP-BLUEPRINT-0699-001) and asserts the spec behaviour through the real
 * helpers/DTOs. This file complements the existing AC-titled specs by naming
 * the source requirement directly.
 */

const TENANT = 'tenant-proof';
const ORG = 'org-proof';
const ALUMNUS = '11111111-1111-4111-8111-111111111111';
const OTHER_ALUMNUS = '22222222-2222-4222-8222-222222222222';
const VERSION = '33333333-3333-4333-8333-333333333333';
const SETTLEMENT = '44444444-4444-4444-8444-444444444444';
const POLICY = '55555555-5555-4555-8555-555555555555';
const ACTOR = '66666666-6666-4666-8666-666666666666';
const FAMILY = '77777777-7777-4777-8777-777777777777';

const financeCtx: FinanceLinkContext = {
  tenantId: TENANT,
  actorUserId: ACTOR,
  scope: { tenantWide: false, organizationIds: [ORG] },
};

const acceptCtx: AcceptContext = {
  tenantId: TENANT,
  actorUserId: ACTOR,
  scope: { tenantWide: false, organizationIds: [ORG] },
};

// ------------------------------------------------------------------ helpers

function financePorts(
  settlement: ReturnType<typeof settled> | null,
  allocation: { currency: string; allocated_at?: Date } | null = null,
): FinanceLinkPorts {
  return {
    relationshipFacts: async () => ({
      alumnus_id: ALUMNUS,
      status: 'current' as const,
    }),
    schoolCalendar: async () => ({
      timezone: 'Africa/Nairobi',
      timezone_calendar_version: 'tz-2026a',
    }),
    financeSettlement: async () => settlement,
    financeReference: async () => allocation,
  };
}

function settled(currency: string) {
  return {
    currency,
    status: 'settled' as const,
    amount: '5000.00',
    settled_at: new Date('2026-11-03T07:30:00.000Z'),
  };
}

function financeBody(
  overrides: Partial<LinkFinanceContributionDto> = {},
): LinkFinanceContributionDto {
  return {
    alumni_id: ALUMNUS,
    relationship_version_id: VERSION,
    finance_settlement_id: SETTLEMENT,
    currency: 'KES',
    intent_id: 'link-proof',
    ...overrides,
  } as LinkFinanceContributionDto;
}

function financeDeps(
  ports: FinanceLinkPorts,
  linked: Record<string, unknown> | null = null,
) {
  const tx = {
    alumni_contribution_families: {
      create: jest.fn().mockResolvedValue({ id: 'family-proof' }),
    },
    alumni_contribution_instants: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    alumni: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: ALUMNUS, students: { organization_id: ORG } }),
    },
    alumni_contribution_families: {
      findFirst: jest.fn().mockResolvedValue(linked),
    },
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    deps: {
      prisma: prisma as unknown as PrismaService,
      audit: audit as unknown as AuditService,
      ports,
    },
    prisma,
    tx,
    audit,
  };
}

const acceptPorts: AcceptancePorts = {
  approvedValuationPolicy: async () => ({ id: POLICY }),
  actorIsOfferingAlumnus: async () => false,
  schoolCalendar: async () => ({
    timezone: 'Africa/Nairobi',
    timezone_calendar_version: 'tz-2026a',
  }),
  relationshipFacts: async () => ({
    alumnus_id: ALUMNUS,
    status: 'current' as const,
  }),
};

function acceptDeps(
  family: Record<string, unknown> | null = {
    id: FAMILY,
    state: 'OFFERED',
    alumni_id: ALUMNUS,
    leaf_organization_id: ORG,
  },
) {
  const prisma = {
    alumni_contribution_families: {
      findFirst: jest.fn().mockResolvedValue(family),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    in_kind_acceptance_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockResolvedValue({ id: 'accept-proof', version_no: 1 }),
    },
    alumni_contribution_instants: { create: jest.fn().mockResolvedValue({}) },
    alumni_contribution_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 't-proof', version_no: 1 }),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(async (cb: (t: unknown) => unknown) =>
    cb(prisma),
  );
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    deps: {
      prisma: prisma as unknown as PrismaService,
      audit: audit as unknown as AuditService,
      ports: acceptPorts,
    },
    prisma,
    audit,
  };
}

// ------------------------------------------------------------------ proofs

const MIGRATION_PATH = join(
  __dirname,
  '../../../supabase/migrations/20261110090613_alumni_contribution_families.sql',
);

describe('feature-44 row proof', () => {
  it('BP-BLUEPRINT-0695-001 FR-001 keeps three independent lifecycles with no shared completed or received status', () => {
    // Each family has its own state set.
    expect(lifecycleStateFor('finance', 'RECEIVED_SETTLED')).toBe(
      'RECEIVED_SETTLED',
    );
    expect(lifecycleStateFor('in_kind', 'ACCEPTED')).toBe('ACCEPTED');
    expect(lifecycleStateFor('engagement', 'COMPLETED_EVIDENCED')).toBe(
      'COMPLETED_EVIDENCED',
    );

    // No family declares a generic COMPLETED or RECEIVED state.
    for (const family of CONTRIBUTION_FAMILIES) {
      expect(() => lifecycleStateFor(family, 'COMPLETED')).toThrow();
      expect(() => lifecycleStateFor(family, 'RECEIVED')).toThrow();
    }

    // Cross-family transitions are impossible.
    expect(canTransition('finance', 'OFFERED', 'ACCEPTED')).toBe(false);
    expect(canTransition('in_kind', 'OFFERED', 'RECEIVED_SETTLED')).toBe(false);
    expect(canTransition('engagement', 'OFFERED', 'CUSTODY_CONFIRMED')).toBe(
      false,
    );

    // An offer never projects as settlement, custody or completion.
    for (const family of CONTRIBUTION_FAMILIES) {
      expect(projectOffer(family)).toEqual({
        state: 'OFFERED',
        settled: false,
        custody: false,
        completed: false,
        monetary_amount: null,
      });
    }
  });

  it('BP-BLUEPRINT-0695-001 FR-002 legacy rows are mapped to LEGACY_UNVERIFIED and never promoted to settled money', () => {
    // LEGACY_UNVERIFIED is the only terminal state in the finance lifecycle.
    expect(lifecycleStateFor('finance', 'LEGACY_UNVERIFIED')).toBe(
      'LEGACY_UNVERIFIED',
    );
    const financeStates = ['OFFERED', 'RECEIVED_SETTLED', 'ALLOCATED'];
    for (const to of financeStates) {
      expect(canTransition('finance', 'LEGACY_UNVERIFIED', to)).toBe(false);
    }

    // The offer DTO has no amount or status field that could type legacy money.
    const dto = plainToInstance(CreateContributionOfferDto, {
      family: 'in_kind',
      relationship_version_id: VERSION,
      in_kind_aggregate_id: SETTLEMENT,
      intent_id: 'intent-proof',
      description: 'Legacy items',
    });
    expect(validateSync(dto, { whitelist: true })).toEqual([]);
    expect(dto).not.toHaveProperty('amount');
    expect(dto).not.toHaveProperty('status');

    // The migration maps legacy rows to LEGACY_UNVERIFIED, never to received.
    // The canonical backend run mounts only backend/; the repo-level source is
    // absent there, so this runs only where it exists (same precedent as
    // live-cascade-children.helper.spec.ts).
    if (!existsSync(MIGRATION_PATH)) return;
    const sql = readFileSync(MIGRATION_PATH, 'utf8');
    expect(sql).toMatch(
      /^INSERT INTO public\.alumni_contribution_families \(tenant_id, alumni_id, family, state, legacy_contribution_id\)\s*\n\s*SELECT c\.tenant_id, c\.alumni_id, 'LEGACY_UNVERIFIED', 'LEGACY_UNVERIFIED', c\.id\s*\n\s*FROM public\.alumni_contributions c/m,
    );
    expect(sql).toMatch(
      /^ALTER TABLE public\.alumni_contributions\s*\n\s*ALTER COLUMN status SET DEFAULT 'LEGACY_UNVERIFIED';/m,
    );
    expect(sql).toMatch(
      /^UPDATE public\.alumni_contributions\s*\n\s*SET status = 'LEGACY_UNVERIFIED'/m,
    );
    expect(sql).not.toMatch(/SET DEFAULT 'received'/i);
  });

  it('BP-BLUEPRINT-0696-001 FR-003 every record carries exactly one contribution-family reference', () => {
    // Two references are ambiguous and refused.
    expect(
      validateFamilyReferences({
        finance: SETTLEMENT,
        engagement: SETTLEMENT,
      }),
    ).toMatchObject({ ok: false, code: 'contribution_family_invalid' });

    // Zero references are also refused.
    expect(validateFamilyReferences({})).toMatchObject({
      ok: false,
      code: 'contribution_family_invalid',
    });

    // Exactly one reference is accepted and names the family.
    expect(validateFamilyReferences({ in_kind: SETTLEMENT })).toMatchObject({
      ok: true,
      family: 'in_kind',
    });
    expect(validateFamilyReferences({ engagement: SETTLEMENT })).toMatchObject({
      ok: true,
      family: 'engagement',
    });

    // The database enforces the same rule with a named CHECK constraint.
    // The canonical backend run mounts only backend/; the repo-level source is
    // absent there, so this runs only where it exists (same precedent as
    // live-cascade-children.helper.spec.ts).
    if (!existsSync(MIGRATION_PATH)) return;
    const sql = readFileSync(MIGRATION_PATH, 'utf8');
    const check = sql.slice(
      sql.indexOf(
        'CONSTRAINT alumni_contribution_families_one_reference CHECK',
      ),
      sql.indexOf(
        'CREATE INDEX IF NOT EXISTS idx_alumni_contribution_families_tenant',
      ),
    );
    expect(check).toMatch(
      /^CONSTRAINT alumni_contribution_families_one_reference CHECK \(/,
    );
    // Each real family requires its own reference and exactly one non-null reference.
    for (const [family, column] of [
      ['finance', 'finance_settlement_id'],
      ['in_kind', 'in_kind_aggregate_id'],
      ['engagement', 'engagement_aggregate_id'],
    ]) {
      expect(check).toMatch(
        new RegExp(
          `family = '${family}'[\\s\\S]*?AND ${column} IS NOT NULL\\s+AND num_nonnulls\\(finance_settlement_id, in_kind_aggregate_id, engagement_aggregate_id\\) = 1`,
        ),
      );
    }
    // Legacy rows carry zero references.
    expect(check).toMatch(
      /family = 'LEGACY_UNVERIFIED'\s+AND state = 'LEGACY_UNVERIFIED'\s+AND num_nonnulls\(finance_settlement_id, in_kind_aggregate_id, engagement_aggregate_id\) = 0/,
    );
  });

  it('BP-BLUEPRINT-0696-001 FR-004 a stale, withdrawn or other-alumnus relationship version is refused before any write', () => {
    expect(
      verifyRelationship({ alumnus_id: ALUMNUS, status: 'stale' }, ALUMNUS),
    ).toMatchObject({ ok: false, code: 'relationship_stale' });
    expect(
      verifyRelationship({ alumnus_id: ALUMNUS, status: 'withdrawn' }, ALUMNUS),
    ).toMatchObject({ ok: false, code: 'relationship_stale' });
    expect(
      verifyRelationship(
        { alumnus_id: OTHER_ALUMNUS, status: 'current' },
        ALUMNUS,
      ),
    ).toMatchObject({ ok: false, code: 'relationship_stale' });
    expect(verifyRelationship(null, ALUMNUS)).toMatchObject({
      ok: false,
      code: 'relationship_stale',
    });

    // A current relationship for the requested alumnus is accepted.
    expect(
      verifyRelationship({ alumnus_id: ALUMNUS, status: 'current' }, ALUMNUS),
    ).toMatchObject({ ok: true });
  });

  it('BP-BLUEPRINT-0696-001 FR-004 a stale relationship is refused before any write and audited without protected identifiers', async () => {
    const stale: FinanceLinkPorts = {
      ...financePorts(settled('KES')),
      relationshipFacts: async () => ({
        alumnus_id: ALUMNUS,
        status: 'stale' as const,
      }),
    };
    const { deps, prisma, audit } = financeDeps(stale);
    await expect(
      linkFinanceContribution(deps, financeCtx, financeBody()),
    ).rejects.toMatchObject({ response: { code: 'relationship_stale' } });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
    const logged = JSON.stringify(audit.logAwait.mock.calls[0][0]);
    expect(logged).toContain('relationship_stale');
    for (const id of [ALUMNUS, VERSION, SETTLEMENT]) {
      expect(logged).not.toContain(id);
    }
  });

  it('BP-BLUEPRINT-0697-001 FR-005 a monetary contribution is derived from an exact finance settlement, never a typed amount', async () => {
    // The finance-link DTO has no amount property.
    const dto = plainToInstance(LinkFinanceContributionDto, {
      ...financeBody(),
      amount: 5000,
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toContain('amount');

    // A missing settlement leaves the claim unproved: no received money.
    const missing = financeDeps(financePorts(null));
    await expect(
      linkFinanceContribution(missing.deps, financeCtx, financeBody()),
    ).rejects.toMatchObject({
      response: { code: 'finance_reference_unreconciled' },
    });
    expect(missing.prisma.$transaction).not.toHaveBeenCalled();

    // A resolved settlement of the same currency creates RECEIVED_SETTLED.
    const proved = financeDeps(financePorts(settled('KES')));
    const result = await linkFinanceContribution(
      proved.deps,
      financeCtx,
      financeBody(),
    );
    expect(result).toMatchObject({
      family: 'finance',
      state: 'RECEIVED_SETTLED',
    });
    const family =
      proved.tx.alumni_contribution_families.create.mock.calls[0][0].data;
    expect(family).toMatchObject({
      finance_settlement_id: SETTLEMENT,
    });
    expect(family).not.toHaveProperty('amount');
  });

  it('BP-BLUEPRINT-0697-001 FR-006 every finance reference resolves to the same authentic ledger and currency', () => {
    // A compatible allocation is proved.
    expect(
      reconcileFinanceReferences('KES', [
        { currency: 'KES', allocated_at: new Date() },
      ]),
    ).toMatchObject({ proved: true, code: null });

    // A reference that does not resolve leaves the claim unproved.
    expect(reconcileFinanceReferences('KES', [null])).toMatchObject({
      proved: false,
      code: 'finance_reference_unreconciled',
    });

    // A reference in another currency is incompatible.
    expect(
      reconcileFinanceReferences('KES', [{ currency: 'USD' }]),
    ).toMatchObject({
      proved: false,
      code: 'contribution_currency_incompatible',
    });

    // An unsettled settlement never proves the claim, even with matching currency.
    expect(
      reconcileFinanceClaim('KES', {
        currency: 'KES',
        status: 'pending',
        amount: '5000.00',
        settled_at: new Date(),
      }),
    ).toMatchObject({
      proved: false,
      received_money_created: false,
      receipt_allowed: false,
      signal: 'finance_reference_unreconciled',
    });

    // A settled settlement in another currency never proves the claim.
    expect(
      reconcileFinanceClaim('KES', {
        currency: 'USD',
        status: 'settled',
        amount: '5000.00',
        settled_at: new Date(),
      }),
    ).toMatchObject({
      proved: false,
      received_money_created: false,
      receipt_allowed: false,
    });

    // A settled settlement in the claimed currency proves it.
    expect(
      reconcileFinanceClaim('KES', {
        currency: 'KES',
        status: 'settled',
        amount: '5000.00',
        settled_at: new Date(),
      }),
    ).toMatchObject({ proved: true, received_money_created: true });
  });

  it('BP-BLUEPRINT-0697-001 FR-006 a settled settlement in another currency is refused with no write', async () => {
    const mismatch = financeDeps(financePorts(settled('USD')));
    await expect(
      linkFinanceContribution(mismatch.deps, financeCtx, financeBody()),
    ).rejects.toBeDefined();
    expect(mismatch.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0698-001 FR-007 offer, receipt, acceptance, allocation and completion instants are kept distinct', () => {
    const projection = projectStoredInstants([
      {
        kind: 'offer',
        local_value: '2026-03-01T10:00:00',
        timezone_calendar_version: 'Africa/Nairobi@2026a/gregorian',
        source: 'offer_operation',
      },
      {
        kind: 'acceptance',
        local_value: '2026-04-10T09:15:00',
        timezone_calendar_version: 'Africa/Nairobi@2026a/gregorian',
        source: 'acceptance_operation',
      },
      {
        kind: 'allocation',
        local_value: '2026-04-12T14:00:00',
        timezone_calendar_version: 'Africa/Nairobi@2026a/gregorian',
        source: 'finance_allocation',
      },
      {
        kind: 'receipt',
        local_value: '2026-04-11T08:30:00',
        timezone_calendar_version: 'Africa/Nairobi@2026a/gregorian',
        source: 'finance_settlement',
      },
      {
        kind: 'service_completion',
        local_value: '2026-05-02T16:45:00',
        timezone_calendar_version: 'Africa/Nairobi@2026a/gregorian',
        source: 'completion_evidence',
      },
    ]);

    expect(projection.offer_at).toEqual({
      local: '2026-03-01T10:00:00',
      timezone_calendar_version: 'Africa/Nairobi@2026a/gregorian',
      source: 'offer_operation',
    });
    expect(projection.acceptance_at?.local).toBe('2026-04-10T09:15:00');
    expect(projection.acceptance_at?.local).not.toBe(
      projection.offer_at?.local,
    );
    expect(projection.allocation_at?.local).toBe('2026-04-12T14:00:00');
    expect(projection.receipt_at?.local).toBe('2026-04-11T08:30:00');
    expect(projection.service_completed_at?.local).toBe('2026-05-02T16:45:00');
    expect(projection.offer_at?.local).toBe('2026-03-01T10:00:00');
    expect(projection.acceptance_at?.local).toBe('2026-04-10T09:15:00');

    // Changing the row created_at does not manufacture any instant.
    expect(
      projectStoredInstants([
        {
          kind: 'offer',
          local_value: '2026-03-01T10:00:00',
          timezone_calendar_version: 'v',
          source: 'offer_operation',
        },
      ]),
    ).not.toHaveProperty('created_at');
  });

  it('BP-BLUEPRINT-0699-001 FR-008 in-kind acceptance (not custody correction, covered by alumni-contribution-custody.spec.ts) is one versioned record under an approved policy with conflict-checked actor', async () => {
    const { deps, prisma, audit } = acceptDeps();
    const result = await acceptInKindOffer(deps, acceptCtx, FAMILY, {
      intent_id: 'accept-proof',
      relationship_version_id: VERSION,
    } as AcceptContributionDto);

    expect(result).toMatchObject({
      state: 'ACCEPTED',
      acceptance_version: 1,
      settled: false,
      custody: false,
    });

    const accepted =
      prisma.in_kind_acceptance_versions.create.mock.calls[0][0].data;
    expect(accepted).toMatchObject({
      contribution_family_id: FAMILY,
      version_no: 1,
      valuation_policy_version_id: POLICY,
      custody_outcome: 'pending',
      accepted_by_user_id: ACTOR,
    });

    // The family moved OFFERED -> ACCEPTED inside the transaction.
    expect(prisma.alumni_contribution_families.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: FAMILY,
          tenant_id: TENANT,
          leaf_organization_id: ORG,
          state: 'OFFERED',
        },
        data: { state: 'ACCEPTED' },
      }),
    );

    // An acceptance instant was recorded, sourced from the acceptance operation.
    expect(
      prisma.alumni_contribution_instants.create.mock.calls[0][0].data,
    ).toMatchObject({
      kind: 'acceptance',
      source: 'acceptance_operation',
    });

    // Audit is written in the same transaction.
    expect(audit.logAwait.mock.calls[0][1]).toHaveProperty('tx');

    // A conflicted acceptor is refused, audited, and nothing is written.
    const conflicted = acceptDeps();
    conflicted.deps.ports = {
      ...acceptPorts,
      actorIsOfferingAlumnus: async () => true,
    };
    await expect(
      acceptInKindOffer(conflicted.deps, acceptCtx, FAMILY, {
        intent_id: 'accept-conflict',
        relationship_version_id: VERSION,
      } as AcceptContributionDto),
    ).rejects.toMatchObject({
      response: { code: 'acceptance_conflict_of_interest' },
    });
    expect(
      conflicted.prisma.in_kind_acceptance_versions.create,
    ).not.toHaveBeenCalled();
    expect(conflicted.audit.logAwait).toHaveBeenCalledTimes(1);

    // Completion requires its own evidence reference.
    const incomplete = plainToInstance(CompleteInKindDto, {
      intent_id: 'complete-proof',
      relationship_version_id: VERSION,
      custody_outcome: 'received',
    });
    const errors = await validate(incomplete, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toContain('evidence_reference');
  });

  it('BP-BLUEPRINT-0699-001 FR-009 no Boolean asserts tax treatment and an offer or estimate never establishes it', async () => {
    // taxTreatmentFor is always not_determined, regardless of flags or estimates.
    expect(taxTreatmentFor({})).toBe('not_determined');
    expect(taxTreatmentFor({ tax_deductible: true })).toBe('not_determined');
    expect(
      taxTreatmentFor({ estimated_value: '100000', currency: 'KES' }),
    ).toBe('not_determined');

    // The offer DTO rejects tax_deductible.
    const offer = plainToInstance(CreateContributionOfferDto, {
      family: 'in_kind',
      relationship_version_id: VERSION,
      in_kind_aggregate_id: SETTLEMENT,
      intent_id: 'intent-proof',
      description: 'Books',
      tax_deductible: true,
    });
    const offerErrors = await validate(offer, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(offerErrors.map((e) => e.property)).toContain('tax_deductible');

    // The acceptance DTO rejects tax_receipt_issued.
    const accept = plainToInstance(AcceptContributionDto, {
      intent_id: 'accept-proof',
      relationship_version_id: VERSION,
      tax_receipt_issued: true,
    });
    const acceptErrors = await validate(accept, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(acceptErrors.map((e) => e.property)).toContain('tax_receipt_issued');

    // A proved finance family has no receipt flag either.
    const proved = financeDeps(financePorts(settled('KES')));
    await linkFinanceContribution(proved.deps, financeCtx, financeBody());
    const family =
      proved.tx.alumni_contribution_families.create.mock.calls[0][0].data;
    expect(family).not.toHaveProperty('tax_deductible');
    expect(family).not.toHaveProperty('tax_receipt_issued');
  });
});
