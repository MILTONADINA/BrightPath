import { ConflictException } from '@nestjs/common';
import {
  assertAssetIdentityAvailable,
  withAssetIdentityGuard,
} from './assets-identity.helper';

/**
 * FR-004 (BP-BLUEPRINT-0751-001): identity (asset code, barcode, serial) is
 * unique within one school leaf. A clash is refused with the first asset named
 * and nothing is written; another school of the group is unaffected.
 */
describe('FR-004 BP-BLUEPRINT-0751-001: asset identity is unique within a school leaf', () => {
  const findFirst = jest.fn();
  const client = { assets: { findFirst } };

  afterEach(() => jest.clearAllMocks());

  const conflictBody = async (promise: Promise<unknown>) => {
    try {
      await promise;
    } catch (err) {
      expect(err).toBeInstanceOf(ConflictException);
      return (err as ConflictException).getResponse() as Record<
        string,
        unknown
      >;
    }
    throw new Error('expected a ConflictException');
  };

  it('FR-004 BP-BLUEPRINT-0751-001: a barcode already held in the school is refused and names the first asset', async () => {
    findFirst.mockResolvedValueOnce({ id: 'asset-first' });
    const body = await conflictBody(
      assertAssetIdentityAvailable(client, 'tenant-1', 'school-a', {
        barcode: 'BC-100',
      }),
    );
    expect(body).toEqual(
      expect.objectContaining({
        code: 'ASSET.IDENTITY.CONFLICT',
        existing_asset_id: 'asset-first',
      }),
    );
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          barcode: 'BC-100',
          tenant_id: 'tenant-1',
          organization_id: 'school-a',
        }),
      }),
    );
  });

  it('FR-004 BP-BLUEPRINT-0751-001: the same barcode in another school of the group is allowed', async () => {
    findFirst.mockResolvedValue(null);
    await expect(
      assertAssetIdentityAvailable(client, 'tenant-1', 'school-b', {
        barcode: 'BC-100',
        serial_number: 'SN-9',
      }),
    ).resolves.toBeUndefined();
    // Every probe is leaf-scoped, so school-a's rows are never consulted.
    for (const call of findFirst.mock.calls) {
      expect(call[0].where.organization_id).toBe('school-b');
    }
  });

  it('FR-004 BP-BLUEPRINT-0751-001: an update is not refused by its own current identity', async () => {
    findFirst.mockResolvedValueOnce(null);
    await assertAssetIdentityAvailable(
      client,
      'tenant-1',
      'school-a',
      { serial_number: 'SN-1' },
      'asset-self',
    );
    expect(findFirst.mock.calls[0][0].where.id).toEqual({ not: 'asset-self' });
  });

  it('FR-004 BP-BLUEPRINT-0751-001: a clashing serial on update refuses the write and never calls it', async () => {
    findFirst.mockResolvedValueOnce({ id: 'asset-other' });
    const write = jest.fn();
    await expect(
      withAssetIdentityGuard(
        client,
        'tenant-1',
        'school-a',
        { serial_number: 'SN-2' },
        write,
        'asset-self',
      ),
    ).rejects.toThrow(ConflictException);
    expect(write).not.toHaveBeenCalled();
  });

  it('FR-004 BP-BLUEPRINT-0751-001: a lost unique race re-reads and names the clashing asset', async () => {
    findFirst
      .mockResolvedValueOnce(null) // pre-check: free
      .mockResolvedValueOnce({ id: 'asset-raced' }); // re-read after P2002
    const raced = Object.assign(new Error('unique'), { code: 'P2002' });
    const write = jest.fn().mockRejectedValueOnce(raced);
    const body = await conflictBody(
      withAssetIdentityGuard(
        client,
        'tenant-1',
        'school-a',
        { barcode: 'BC' },
        write,
      ),
    );
    expect(body).toEqual(
      expect.objectContaining({ existing_asset_id: 'asset-raced' }),
    );
  });

  it('FR-004 BP-BLUEPRINT-0751-001: a write failure that is not a clash surfaces unchanged', async () => {
    findFirst.mockResolvedValueOnce(null);
    const boom = new Error('connection reset');
    const write = jest.fn().mockRejectedValueOnce(boom);
    await expect(
      withAssetIdentityGuard(
        client,
        'tenant-1',
        'school-a',
        { barcode: 'BC' },
        write,
      ),
    ).rejects.toBe(boom);
  });
});
