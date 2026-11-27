import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { AuditService } from '../audit/audit.service';
import { assertPaymentProvenanceUpdate } from './payment-provenance-guard';
import {
  linkFinanceContribution,
  type FinanceLinkPorts,
} from '../alumni/alumni-finance-link.helper';
import { LinkFinanceContributionDto } from '../alumni/dto/alumni-contribution-model.dto';

describe('assertPaymentProvenanceUpdate', () => {
  it('allows a no-op and a first reference on an unbound manual row', () => {
    expect(() =>
      assertPaymentProvenanceUpdate({
        existingMethod: 'cash',
        existingReference: null,
      }),
    ).not.toThrow();
    expect(() =>
      assertPaymentProvenanceUpdate({
        existingMethod: 'cash',
        existingReference: null,
        requestedReference: 'MANUAL-1',
      }),
    ).not.toThrow();
  });

  it.each([
    ['provider method', { requestedMethod: 'cash' }],
    ['remote reference', { requestedReference: 'pi-other' }],
  ])('rejects changing %s on a provider-bound row', (_label, requested) => {
    expect(() =>
      assertPaymentProvenanceUpdate({
        existingMethod: 'stripe',
        existingReference: 'pi-original',
        ...requested,
      }),
    ).toThrow(ConflictException);
  });

  it('rejects introducing a provider method through a manual correction', () => {
    expect(() =>
      assertPaymentProvenanceUpdate({
        existingMethod: 'cash',
        existingReference: null,
        requestedMethod: 'stripe',
        requestedReference: 'pi-forged',
      }),
    ).toThrow(/immutable/);
  });
});

// ---------------------------------------------------------------------------
// Test Coverage Map: PRODUCT-D3-BPB-ALUMNI-CONTRIBUTION-MODEL,
// BP-BLUEPRINT-0697-001 (US-44.3, FR-005, FR-006). Contract: alumni money is
// only ever an exact finance settlement reference; a typed amount is refused
// by the DTO, an unproved reference writes nothing, and payment provenance
// cannot be re-pointed to manufacture a settlement.
// ---------------------------------------------------------------------------
describe('graph-alumni-contribution-model D3 contract', () => {
  const TENANT = 'tenant-a';
  const ORG = 'org-a';
  const ALUMNUS = '11111111-1111-4111-8111-1111111111d3';
  const VERSION = '22222222-2222-4222-8222-2222222222d3';
  const SETTLEMENT = '77777777-7777-4777-8777-7777777777d3';
  const ALLOCATION = '88888888-8888-4888-8888-8888888888d3';

  function world(ports: FinanceLinkPorts) {
    const tx = {
      alumni_contribution_families: {
        create: jest.fn().mockResolvedValue({ id: 'family-d3' }),
      },
      alumni_contribution_instants: { create: jest.fn() },
    };
    const prisma = {
      alumni: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            id: ALUMNUS,
            students: { organization_id: ORG },
          }),
      },
      alumni_contribution_families: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    return {
      deps: {
        prisma: prisma as never,
        audit: audit as unknown as AuditService,
        ports,
      },
      prisma,
      tx,
      audit,
    };
  }

  const ready: FinanceLinkPorts = {
    relationshipFacts: async () => ({ alumnus_id: ALUMNUS, status: 'current' }),
    schoolCalendar: async () => ({
      timezone: 'Africa/Nairobi',
      timezone_calendar_version: 'tz-2026a',
    }),
    financeSettlement: async () => null,
    financeReference: async () => null,
  };
  const ctx = {
    tenantId: TENANT,
    actorUserId: 'user-d3',
    scope: { tenantWide: false, organizationIds: [ORG] },
  };
  const link = (overrides: Record<string, unknown> = {}) =>
    ({
      alumni_id: ALUMNUS,
      relationship_version_id: VERSION,
      finance_settlement_id: SETTLEMENT,
      currency: 'KES',
      intent_id: 'd3-link',
      ...overrides,
    }) as LinkFinanceContributionDto;

  it('BP-BLUEPRINT-0697-AC-001 A typed donation amount never becomes received money', async () => {
    // 1. The contract has no amount: a typed 5000.00 is refused by the whitelist.
    const typed = plainToInstance(LinkFinanceContributionDto, {
      ...link(),
      amount: '5000.00',
    });
    const errors = await validate(typed, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toContain('amount');

    // 2. No settlement behind the claim: unproved, 422, nothing written, the
    //    finance_reference_unreconciled signal recorded exactly once.
    const unresolved = world(ready);
    await expect(
      linkFinanceContribution(unresolved.deps, ctx, link()),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(unresolved.prisma.$transaction).not.toHaveBeenCalled();
    expect(unresolved.audit.logAwait).toHaveBeenCalledTimes(1);
    const signal = JSON.stringify(unresolved.audit.logAwait.mock.calls[0][0]);
    expect(signal).toContain('finance_reference_unreconciled');
    expect(signal).not.toContain(ALUMNUS);
    expect(signal).not.toContain(SETTLEMENT);

    // 3. A settlement in another currency: unproved, no received money.
    const otherCurrency = world({
      ...ready,
      financeSettlement: async () => ({
        currency: 'USD',
        status: 'settled',
        amount: '5000.00',
        settled_at: new Date('2026-10-01T08:00:00Z'),
      }),
    });
    await expect(
      linkFinanceContribution(otherCurrency.deps, ctx, link()),
    ).rejects.toMatchObject({
      response: { code: 'contribution_currency_incompatible' },
    });
    expect(
      otherCurrency.tx.alumni_contribution_families.create,
    ).not.toHaveBeenCalled();

    // 4. A restricted allocation that does not resolve to the same ledger.
    const unresolvedAllocation = world({
      ...ready,
      // FR-007: a settlement is proved only with its exact ledger amount
      // and settlement instant (read, never stored by alumni).
      financeSettlement: async () => ({
        currency: 'KES',
        status: 'settled',
        amount: '5000.00',
        settled_at: new Date('2026-10-01T08:00:00Z'),
      }),
      financeReference: async () => null,
    });
    await expect(
      linkFinanceContribution(
        unresolvedAllocation.deps,
        ctx,
        link({ restricted_allocation_id: ALLOCATION }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'finance_reference_unreconciled' },
    });
    expect(unresolvedAllocation.prisma.$transaction).not.toHaveBeenCalled();

    // 5. Only an exact, settled, same-currency settlement creates received
    //    money, and the stored record still carries no typed amount.
    const proved = world({
      ...ready,
      // FR-007: a settlement is proved only with its exact ledger amount
      // and settlement instant (read, never stored by alumni).
      financeSettlement: async () => ({
        currency: 'KES',
        status: 'settled',
        amount: '5000.00',
        settled_at: new Date('2026-10-01T08:00:00Z'),
      }),
    });
    await expect(
      linkFinanceContribution(proved.deps, ctx, link()),
    ).resolves.toEqual({
      id: 'family-d3',
      family: 'finance',
      state: 'RECEIVED_SETTLED',
    });
    const row =
      proved.tx.alumni_contribution_families.create.mock.calls[0][0].data;
    expect(row).toMatchObject({ finance_settlement_id: SETTLEMENT });
    expect(row).not.toHaveProperty('amount');

    // 6. Payment provenance cannot be re-pointed to fabricate that settlement:
    //    a provider-bound capture keeps its method and reference.
    expect(() =>
      assertPaymentProvenanceUpdate({
        existingMethod: 'mpesa',
        existingReference: 'MPESA-ORIGINAL',
        requestedReference: SETTLEMENT,
      }),
    ).toThrow(ConflictException);
    expect(() =>
      assertPaymentProvenanceUpdate({
        existingMethod: 'cash',
        existingReference: null,
        requestedMethod: 'bank_transfer',
        requestedReference: 'TYPED-5000',
      }),
    ).toThrow(ConflictException);
  });
});
