import {
  holdsLeafAuthority,
  resolveTransferRoleRows,
  transferLeafSchoolIds,
} from './transfer-access.helper';
import { loadTransfer } from './transfer-decision.helper';
import { withRecordSchema } from '../record-boundary-common.helper';
import { TransfersService } from './transfers.service';

jest.mock('./transfer-access.helper', () => ({
  TRANSFER_OPS: { READ: 'transfer.read' },
  holdsLeafAuthority: jest.fn(),
  resolveTransferRoleRows: jest
    .fn()
    .mockResolvedValue([{ organization_id: 'org-1' }]),
  transferLeafSchoolIds: jest.fn().mockReturnValue(['org-1', 'org-2']),
  assertLeafAuthority: jest.fn(),
  assertSiblingLeafSchools: jest.fn(),
  assertTransferApproved: jest.fn(),
}));
jest.mock('./transfer-decision.helper', () => ({
  decideTransfer: jest.fn(),
  loadTransfer: jest.fn(),
}));
jest.mock('../record-boundary-common.helper', () => ({
  withRecordSchema: jest.fn(async (_m: unknown, fn: () => Promise<unknown>) =>
    fn(),
  ),
  recordNotFound: () => {
    const error = new Error('not found');
    (error as Error & { code: string }).code = 'RESOURCE.NOT_FOUND';
    return error;
  },
  assertSameRecordIntent: jest.fn(),
  recordIntentDigest: jest.fn(),
  writeRecordAudit: jest.fn(),
}));
jest.mock('./transfer-record.helper', () => ({
  INTERNAL_TRANSFERS_MIGRATION: 'm',
  transferSourceView: jest.fn((row) => ({ view: 'source', id: row.id })),
  transferDestinationView: jest.fn((row) => ({
    view: 'destination',
    id: row.id,
  })),
}));

const row = {
  id: 'tr-1',
  organization_id: 'org-1',
  destination_organization_id: 'org-2',
};

describe('TransfersService.read', () => {
  it('returns the destination view and hides a school with no authority', async () => {
    (loadTransfer as jest.Mock).mockResolvedValue(row);
    (holdsLeafAuthority as jest.Mock)
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    const service = new TransfersService({} as never);
    await expect(service.read('tenant-1', 'actor-1', 'tr-1')).resolves.toEqual({
      view: 'destination',
      id: 'tr-1',
    });
    expect(transferLeafSchoolIds).toHaveBeenCalled();
    expect(withRecordSchema).toHaveBeenCalled();

    (holdsLeafAuthority as jest.Mock).mockReturnValue(false);
    await expect(
      service.read('tenant-1', 'actor-1', 'tr-1'),
    ).rejects.toMatchObject({ code: 'RESOURCE.NOT_FOUND' });
    expect(resolveTransferRoleRows).toHaveBeenCalledWith(
      {},
      'tenant-1',
      'actor-1',
    );
  });
});
