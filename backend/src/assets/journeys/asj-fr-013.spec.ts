import {
  duplicateDecision,
  precheckItem,
  revalidateItem,
  type ScanItem,
} from './asj-scan-intents.helper';
import { ACTOR, ASSET, OTHER_ACTOR } from './asj-test-fixtures.spec-helper';

const item: ScanItem = {
  schemaVersion: 1,
  principalId: ACTOR,
  deviceId: 'dev-1',
  deviceSequence: 7,
  assetId: ASSET,
  identityHint: 'BC-1',
  baseVersion: 3,
  quantity: '1',
  unit: 'pc',
  capturedAt: '2026-11-10T08:00:00Z',
};
const asset = {
  id: ASSET,
  custody_version: 3,
  status: 'in_use',
  barcode: 'BC-1',
};

describe('FR-013 typed scan intents are revalidated and answered per item', () => {
  it('APPLIED only records the observation at the current version', () => {
    expect(revalidateItem(item, [asset], true)).toEqual({
      result: 'APPLIED',
      reason: null,
      currentVersion: 3,
    });
  });

  it('STALE_CUSTODY when custody moved after capture', () => {
    expect(
      revalidateItem(item, [{ ...asset, custody_version: 4 }], true),
    ).toMatchObject({
      result: 'STALE_CUSTODY',
      currentVersion: 4,
    });
  });

  it('CONFLICT for unknown, ambiguous, mismatched or disposed identities', () => {
    expect(revalidateItem(item, [], true).result).toBe('CONFLICT');
    expect(
      revalidateItem(item, [asset, { ...asset, id: 'x' }], true).reason,
    ).toBe('AMBIGUOUS_IDENTITY');
    expect(
      revalidateItem({ ...item, assetId: 'other' }, [asset], true).reason,
    ).toBe('IDENTITY_MISMATCH');
    expect(
      revalidateItem(item, [{ ...asset, status: 'disposed' }], true).reason,
    ).toBe('DISPOSED');
  });

  it('DUPLICATE for the same device sequence and digest, CONFLICT for a reused sequence', () => {
    expect(duplicateDecision('a', 'a').result).toBe('DUPLICATE');
    expect(duplicateDecision('a', 'b')).toEqual({
      result: 'CONFLICT',
      reason: 'SEQUENCE_REUSED',
    });
  });

  it('UNSUPPORTED_VERSION per item; a foreign principal is a conflict', () => {
    expect(precheckItem({ ...item, schemaVersion: 9 }, ACTOR)?.result).toBe(
      'UNSUPPORTED_VERSION',
    );
    expect(
      precheckItem({ ...item, principalId: OTHER_ACTOR }, ACTOR)?.reason,
    ).toBe('PRINCIPAL_MISMATCH');
    expect(precheckItem(item, ACTOR)).toBeNull();
  });
});
