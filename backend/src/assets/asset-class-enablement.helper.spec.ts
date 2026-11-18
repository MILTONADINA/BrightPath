import { ForbiddenException } from '@nestjs/common';
import {
  ASSET_CLASS_CODES,
  assertAssetClassEnabled,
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

  it('fails closed for a category with no class (NULL), with no automatic mapping', () => {
    expect(isAssetClassEnabled(null)).toBe(false);
    expect(() => assertAssetClassEnabled(null)).toThrow(ForbiddenException);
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
});
