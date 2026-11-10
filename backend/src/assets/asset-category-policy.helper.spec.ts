import {
  NotFoundException,
  UnprocessableEntityException,
  ForbiddenException,
} from '@nestjs/common';
import {
  assertCategoryOperable,
  CategoryPolicyRow,
  missingCategoryPolicyFields,
  toCategoryDate,
} from './asset-category-policy.helper';

/**
 * FR-003 (BP-BLUEPRINT-0750-001): a category lacking a required unit, currency,
 * maintenance rule, data class or effective window denies the operation with a
 * typed reason and never falls back to a default.
 */
const COMPLETE: CategoryPolicyRow = {
  asset_class_code: 'ORDINARY_FURNITURE',
  measure_unit: 'each',
  valuation_currency: 'ZAR',
  maintenance_rule: 'annual-inspection',
  data_class: 'business-record',
  effective_from: new Date('2026-01-01T00:00:00Z'),
  effective_to: null,
};
const AS_OF = new Date('2026-11-10T00:00:00Z');

describe('FR-003 BP-BLUEPRINT-0750-001: category policy completeness', () => {
  it('reports no missing field for a complete, in-window category', () => {
    expect(missingCategoryPolicyFields(COMPLETE, AS_OF)).toEqual([]);
  });

  it.each([
    ['measure_unit', { measure_unit: null }],
    ['valuation_currency', { valuation_currency: null }],
    ['maintenance_rule', { maintenance_rule: null }],
    ['data_class', { data_class: null }],
  ])('names %s as missing and never defaults it', (field, patch) => {
    expect(
      missingCategoryPolicyFields({ ...COMPLETE, ...patch }, AS_OF),
    ).toEqual([field]);
  });

  it('treats an unset window and a date outside the window as missing', () => {
    expect(
      missingCategoryPolicyFields({ ...COMPLETE, effective_from: null }, AS_OF),
    ).toEqual(['effective_window']);
    expect(
      missingCategoryPolicyFields(
        { ...COMPLETE, effective_to: new Date('2026-11-01T00:00:00Z') },
        AS_OF,
      ),
    ).toEqual(['effective_window']);
    expect(
      missingCategoryPolicyFields(
        { ...COMPLETE, effective_from: new Date('2027-01-01T00:00:00Z') },
        AS_OF,
      ),
    ).toEqual(['effective_window']);
  });

  it('denies the operation with ASSET.POLICY.INCOMPLETE naming only the gaps', async () => {
    const findFirst = jest.fn().mockResolvedValue({
      ...COMPLETE,
      measure_unit: null,
      valuation_currency: null,
    });
    const client = { asset_categories: { findFirst } };
    const denial = await assertCategoryOperable(
      client,
      'tenant-1',
      'cat-chairs',
      AS_OF,
    ).catch((err: unknown) => err);
    expect(denial).toBeInstanceOf(UnprocessableEntityException);
    expect((denial as UnprocessableEntityException).getResponse()).toEqual(
      expect.objectContaining({
        code: 'ASSET.POLICY.INCOMPLETE',
        missing: ['measure_unit', 'valuation_currency'],
      }),
    );
  });

  it('passes an operation whose category is complete and enabled', async () => {
    const findFirst = jest.fn().mockResolvedValue(COMPLETE);
    await expect(
      assertCategoryOperable(
        { asset_categories: { findFirst } },
        'tenant-1',
        'cat-chairs',
        AS_OF,
      ),
    ).resolves.toBeUndefined();
  });

  it('fails closed on a NULL class even when the policy is complete (FR-001)', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValue({ ...COMPLETE, asset_class_code: null });
    await expect(
      assertCategoryOperable(
        { asset_categories: { findFirst } },
        'tenant-1',
        'cat-legacy',
        AS_OF,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('answers NotFound for a category outside the caller tenant', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const client = { asset_categories: { findFirst } };
    await expect(
      assertCategoryOperable(client, 'tenant-1', 'cat-other', AS_OF),
    ).rejects.toThrow(NotFoundException);
    expect(findFirst.mock.calls[0][0].where).toEqual({
      id: 'cat-other',
      tenant_id: 'tenant-1',
    });
  });

  it('converts date-only strings to Dates and passes null/undefined through', () => {
    expect(toCategoryDate('2026-01-01')).toEqual(
      new Date('2026-01-01T00:00:00Z'),
    );
    expect(toCategoryDate(null)).toBeNull();
    expect(toCategoryDate(undefined)).toBeUndefined();
  });
});
