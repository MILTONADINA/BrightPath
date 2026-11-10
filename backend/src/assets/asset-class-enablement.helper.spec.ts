import { ForbiddenException } from '@nestjs/common';
import {
  ASSET_CLASS_CODES,
  assertAssetClassEnabled,
  assertCategoryClassEnabled,
  isAssetClassEnabled,
} from './asset-class-enablement.helper';

/**
 * FR-001 (BP-BLUEPRINT-0749-001): asset classes are enabled one at a time. The
 * enabled class (ordinary furniture) registers; every specialist class is denied
 * with CLASS_NOT_ENABLED and enabling one never enables another.
 */
describe('FR-001 BP-BLUEPRINT-0749-001: asset classes are enabled one at a time', () => {
  it('enables ordinary furniture', () => {
    expect(isAssetClassEnabled('ORDINARY_FURNITURE')).toBe(true);
    expect(() => assertAssetClassEnabled('ORDINARY_FURNITURE')).not.toThrow();
  });

  it.each(['MEDICAL', 'LABORATORY', 'FOOD', 'HAZARDOUS'])(
    'denies the specialist class %s with ASSET.CLASS.NOT_ENABLED',
    (code) => {
      expect(isAssetClassEnabled(code)).toBe(false);
      let denial: unknown;
      try {
        assertAssetClassEnabled(code);
      } catch (err) {
        denial = err;
      }
      expect(denial).toBeInstanceOf(ForbiddenException);
      expect((denial as ForbiddenException).getResponse()).toEqual(
        expect.objectContaining({
          code: 'ASSET.CLASS.NOT_ENABLED',
          asset_class: code,
        }),
      );
    },
  );

  it('denies a code outside the closed vocabulary', () => {
    expect(isAssetClassEnabled('ANYTHING_ELSE')).toBe(false);
    expect(() => assertAssetClassEnabled('ANYTHING_ELSE')).toThrow(
      ForbiddenException,
    );
  });

  it('keeps the closed vocabulary to the five classes the migration declares', () => {
    expect([...ASSET_CLASS_CODES].sort()).toEqual(
      [
        'FOOD',
        'HAZARDOUS',
        'LABORATORY',
        'MEDICAL',
        'ORDINARY_FURNITURE',
      ].sort(),
    );
  });

  describe('assertCategoryClassEnabled (the asset write path)', () => {
    const findFirst = jest.fn();
    const client = { asset_categories: { findFirst } };

    afterEach(() => jest.clearAllMocks());

    it('denies an asset under a specialist-class category', async () => {
      findFirst.mockResolvedValueOnce({ asset_class_code: 'MEDICAL' });
      await expect(
        assertCategoryClassEnabled(client, 'tenant-1', 'cat-med'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows an asset under an enabled-class category', async () => {
      findFirst.mockResolvedValueOnce({
        asset_class_code: 'ORDINARY_FURNITURE',
      });
      await expect(
        assertCategoryClassEnabled(client, 'tenant-1', 'cat-chairs'),
      ).resolves.toBeUndefined();
    });

    it('does not guess a class for a legacy category with no class', async () => {
      findFirst.mockResolvedValueOnce({ asset_class_code: null });
      await expect(
        assertCategoryClassEnabled(client, 'tenant-1', 'cat-legacy'),
      ).resolves.toBeUndefined();
    });

    it('looks the category up inside the caller tenant only', async () => {
      findFirst.mockResolvedValueOnce(null);
      await assertCategoryClassEnabled(client, 'tenant-1', 'cat-other');
      expect(findFirst.mock.calls[0][0].where).toEqual({
        id: 'cat-other',
        tenant_id: 'tenant-1',
      });
    });
  });
});
