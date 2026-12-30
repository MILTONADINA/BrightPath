import { ErrorCode } from '../../common/errors/error-codes';
import {
  SCAN_BATCH_MAX_BYTES,
  SCAN_BATCH_MAX_ITEMS,
  assertScanBatchBounds,
  findForbiddenKeys,
} from './asj-scan-intents.helper';
import { getMetadataStorage } from 'class-validator';
import { AssetJourneyScanItemDto } from './dto/asj-scan.dto';

describe('FR-014 the server contract for the offline queue', () => {
  it('bounds a batch at 100 items and 20 KB with no partial effect (413)', () => {
    expect(SCAN_BATCH_MAX_ITEMS).toBe(100);
    expect(SCAN_BATCH_MAX_BYTES).toBe(20 * 1024);
    expect(() => assertScanBatchBounds({ items: [] }, 101)).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_SCAN_BATCH_TOO_LARGE }),
    );
    expect(() =>
      assertScanBatchBounds({ pad: 'x'.repeat(21 * 1024) }, 1),
    ).toThrow();
  });

  it('refuses secrets, credentials and client-chosen tenant scope anywhere in the payload', () => {
    expect(findForbiddenKeys({ items: [{ access_token: 'x' }] })).toEqual([
      '.items[0].access_token',
    ]);
    expect(() =>
      assertScanBatchBounds({ tenant_id: 't', items: [] }, 0),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_SCAN_PAYLOAD_FORBIDDEN }),
    );
  });

  it('the typed intent DTO carries no credential or tenant field', () => {
    const fields = getMetadataStorage()
      .getTargetValidationMetadatas(AssetJourneyScanItemDto, '', true, false)
      .map((m) => m.propertyName);
    expect(fields).toEqual(
      expect.arrayContaining(['principalId', 'deviceSequence', 'baseVersion']),
    );
    for (const f of fields)
      expect(f).not.toMatch(/tenant|token|secret|password/i);
  });
});
