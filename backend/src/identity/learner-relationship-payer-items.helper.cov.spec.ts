import { PayloadTooLargeException } from '@nestjs/common';
import {
  IDENTITY_RELATIONSHIPS_FLAG_ENV,
  LIVE_SET_MAX_ROWS,
} from './learner-relationship-live-set.helper';
import { PURPOSE_PROJECTIONS } from './learner-relationship.rules';
import {
  assertSponsorProjectsNoObligations,
  decimalString,
  evaluatePayerObligationItems,
  resolvePayerObligationItems,
} from './learner-relationship-payer-items.helper';

describe('payer obligation items', () => {
  it('keeps the sponsor projection closed and preserves exact decimals', () => {
    expect(() => assertSponsorProjectsNoObligations()).not.toThrow();
    expect(decimalString(null)).toBeNull();
    expect(decimalString(undefined)).toBeNull();
    expect(decimalString('10.00')).toBe('10.00');
    expect(decimalString({ toString: () => '3.50' })).toBe('3.50');
    expect(decimalString(4)).toBeNull();
  });

  it('refuses an unknown invoice the same way as one outside the payer school', () => {
    const at = new Date('2026-06-01T00:00:00.000Z');
    const view = evaluatePayerObligationItems({
      at,
      tenantOrganizationIds: ['org-1'],
      parties: [{ party_type: 'guardian', party_id: 'g-1' }],
      relationships: [],
      invoices: [],
      enrolments: [],
      requestedInvoiceIds: ['inv-missing'],
    } as never);
    expect(view.items).toEqual([]);
    expect(view.refusals).toEqual([
      { invoice_id: 'inv-missing', reason: 'not_delegated' },
    ]);
  });
});

describe('payer obligation items edge paths', () => {
  const AT = new Date('2026-06-01T00:00:00.000Z');
  const ON = { [IDENTITY_RELATIONSHIPS_FLAG_ENV]: 'on' };
  const parties = [{ party_type: 'guardian' as const, party_id: 'g-1' }];

  it('fails closed when the sponsor purpose is widened', () => {
    const sponsor = PURPOSE_PROJECTIONS.sponsor as unknown as string[];
    sponsor.push('delegated_obligations');
    try {
      expect(() => assertSponsorProjectsNoObligations()).toThrow(
        /FR-024 invariant broken/,
      );
    } finally {
      sponsor.pop();
    }
    expect(() => assertSponsorProjectsNoObligations()).not.toThrow();
  });

  it('fails closed when the payer purpose no longer owns delegated obligations', () => {
    const payer = PURPOSE_PROJECTIONS.payer as unknown as string[];
    const removed = payer.splice(0, payer.length);
    try {
      expect(() => assertSponsorProjectsNoObligations()).toThrow(
        /FR-021 invariant broken/,
      );
    } finally {
      payer.push(...removed);
    }
    expect(() => assertSponsorProjectsNoObligations()).not.toThrow();
  });

  it('ignores a live payer relationship of a school outside the tenant list', () => {
    const view = evaluatePayerObligationItems({
      at: AT,
      tenantOrganizationIds: ['org-1'],
      parties,
      relationships: [
        {
          organization_id: 'org-foreign',
          learner_id: 'l-1',
          party_type: 'guardian',
          party_id: 'g-1',
          purpose: 'payer',
          state: 'active',
          effective_from: new Date('2026-01-01T00:00:00.000Z'),
          effective_to: null,
        },
      ],
      invoices: [],
      enrolments: [],
      requestedInvoiceIds: ['inv-1'],
    } as never);
    expect(view.items).toEqual([]);
    expect(view.refusals).toEqual([
      { invoice_id: 'inv-1', reason: 'not_delegated' },
    ]);
  });

  it('answers null with the flag off and reads nothing', async () => {
    const reader = { learner_relationships: { findMany: jest.fn() } };
    expect(
      await resolvePayerObligationItems(
        reader as never,
        { tenantId: 't', organizationIds: ['o'], parties } as never,
        {},
      ),
    ).toBeNull();
    expect(reader.learner_relationships.findMany).not.toHaveBeenCalled();
  });

  it('denies an explicitly empty item list without a read', async () => {
    const reader = { learner_relationships: { findMany: jest.fn() } };
    const view = await resolvePayerObligationItems(
      reader as never,
      {
        tenantId: 'tenant-1',
        organizationIds: ['org-1'],
        parties,
        invoiceIds: [],
        at: AT,
      } as never,
      ON,
    );
    expect(view).toEqual({ items: [], refusals: [] });
    expect(reader.learner_relationships.findMany).not.toHaveBeenCalled();
  });

  it('refuses every named item when no school is in scope', async () => {
    const reader = { learner_relationships: { findMany: jest.fn() } };
    const view = await resolvePayerObligationItems(
      reader as never,
      {
        tenantId: 'tenant-1',
        organizationIds: [],
        parties,
        invoiceIds: ['inv-1', 'inv-1'],
        at: AT,
      } as never,
      ON,
    );
    expect(view?.refusals).toEqual([
      { invoice_id: 'inv-1', reason: 'not_delegated' },
    ]);
  });

  it('refuses a relationship read that exceeds the row ceiling', async () => {
    const rows = Array.from({ length: LIVE_SET_MAX_ROWS + 1 }, () => ({
      tenant_id: 'tenant-1',
    }));
    const reader = {
      learner_relationships: { findMany: jest.fn().mockResolvedValue(rows) },
    };
    await expect(
      resolvePayerObligationItems(
        reader as never,
        {
          tenantId: 'tenant-1',
          organizationIds: ['org-1'],
          parties,
          at: AT,
        } as never,
        ON,
      ),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(reader.learner_relationships.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          purpose: 'payer',
        }),
      }),
    );
  });
});
